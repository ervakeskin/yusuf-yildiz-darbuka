// ADMIN: ÖDEV VERME  (/admin/assignments)
// Eğitmen başlık, açıklama, istediği kadar şarkı (her satır bir şarkı) ve hedef öğrencileri girer.
// Hiç öğrenci seçilmezse ödev TÜM öğrencilere görünür.
const { Assignment, Homework, User, Role } = require('../../models');
const formErrors = require('../../helpers/form-errors');
const { videoInfo, deleteHomeworks } = require('../../helpers/video');
const { songsOf } = require('../../helpers/assignments');
const subscription = require('../../helpers/subscription');
const whatsappLink = require('../../helpers/whatsapp');

// Formdan gelen ödev bilgileri
function readForm(body) {
    return {
        title: (body.title || '').trim(),
        description: (body.description || '').trim(),
        songs: (body.songs || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).join('\n'),   // boş satırları at
        dueDate: body.dueDate || null,
        isOpen: body.isOpen === 'on'
    };
}

// Seçilen öğrencilerin id'leri. Tek kutu seçilince metin, çok seçilince dizi gelir; concat ikisini de diziye çevirir
function selectedStudents(body) {
    return [].concat(body.students || []).map(Number).filter(Boolean);
}

function allStudents() {
    return User.findAll({
        include: { model: Role, where: { rolename: 'ogrenci' } }, order: [['fullname', 'ASC']]
    });
}

// WhatsApp'ta yazılı gelecek hatırlatma mesajı
function reminderText(student, assignment, songs, link) {
    let text = `Merhaba ${student.fullname}, "${assignment.title}" ödevin seni bekliyor.\nYüklenecek: ${songs.join(', ')}`;
    if (assignment.dueDate) text += `\nSon tarih: ${new Date(assignment.dueDate).toLocaleDateString('tr-TR')}`;
    return text + `\nVideonu buradan yükleyebilirsin: ${link}`;
}

// Ekleme ve düzenleme aynı formu kullanır
async function renderForm(res, assignment, studentIds, errors = []) {
    const students = await allStudents();
    res.status(errors.length ? 422 : 200).render('admin/assignment-form', {
        title: assignment.id ? 'Ödevi Düzenle' : 'Yeni Ödev Ver', assignment, studentIds, errors, students
    });
}

exports.list = async (req, res) => {   // GET /admin/assignments
    const assignments = await Assignment.findAll({
        include: [{ model: User, as: 'students' }, { model: Homework, as: 'homeworks' }],
        order: [['isOpen', 'DESC'], ['createdAt', 'DESC']]
    });
    res.render('admin/assignment-list', { title: 'Ödev Ver', assignments });
};

exports.get_create = (req, res) => renderForm(res, { isOpen: true }, []);   // GET /admin/assignments/create

exports.post_create = async (req, res) => {   // POST /admin/assignments/create
    const data = readForm(req.body);
    const studentIds = selectedStudents(req.body);
    let assignment;
    try {
        assignment = await Assignment.create(data);
    } catch (err) {
        return renderForm(res, data, studentIds, formErrors(err));
    }
    await assignment.setStudents(studentIds);   // ara tabloya yazar: assignmentStudents
    const target = studentIds.length ? `${studentIds.length} öğrenciye` : 'tüm öğrencilere';
    req.session.message = { text: `"${assignment.title}" ödevi ${target} verildi.`, class: 'success' };
    res.redirect(`/admin/assignments/${assignment.id}`);
};

exports.get_edit = async (req, res) => {   // GET /admin/assignments/:id/edit
    const assignment = await Assignment.findByPk(req.params.id, { include: { model: User, as: 'students' } });
    if (!assignment) return res.redirect('/admin/assignments');
    await renderForm(res, assignment, assignment.students.map(s => s.id));
};

exports.post_edit = async (req, res) => {   // POST /admin/assignments/:id/edit
    const data = readForm(req.body);
    const studentIds = selectedStudents(req.body);
    const assignment = await Assignment.findByPk(req.params.id);
    if (!assignment) return res.redirect('/admin/assignments');
    try {
        await assignment.update(data);
    } catch (err) {
        return renderForm(res, { ...data, id: assignment.id }, studentIds, formErrors(err));
    }
    await assignment.setStudents(studentIds);
    req.session.message = { text: 'Ödev güncellendi.', class: 'success' };
    res.redirect(`/admin/assignments/${assignment.id}`);
};

// GET /admin/assignments/:id -> teslimler öğrenciye, sonra şarkıya göre gruplanır
exports.detail = async (req, res) => {
    const assignment = await Assignment.findByPk(req.params.id, {
        include: [
            { model: User, as: 'students', include: Role },
            { model: Homework, as: 'homeworks', include: { model: User, include: Role } }
        ],
        order: [[{ model: Homework, as: 'homeworks' }, 'createdAt', 'DESC']]
    });
    if (!assignment) return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });

    // groups = { öğrenciId: { user, bySong: { 'Şarkı adı': [videolar] } } }
    const groups = {};
    for (const hw of assignment.homeworks) {
        if (!groups[hw.userId]) groups[hw.userId] = { user: hw.user, bySong: {} };
        const bySong = groups[hw.userId].bySong;
        if (!bySong[hw.song]) bySong[hw.song] = [];
        bySong[hw.song].push(videoInfo(hw, hw.user));
    }

    // YÜKLEMEYENLER: ödevin verildiği her öğrencinin eksik şarkıları bulunur
    const students = assignment.students.length ? assignment.students : await allStudents();
    const link = `${req.protocol}://${req.get('host')}/ogrenci/odevler`;
    const missing = [];
    for (const student of students) {
        const uploaded = groups[student.id] ? groups[student.id].bySong : {};
        const missingSongs = songsOf(assignment).filter(song => !uploaded[song]);
        if (!missingSongs.length) continue;   // hepsini yüklemiş
        missing.push({
            student, songs: missingSongs,
            canUpload: subscription.status(student).active,   // aboneliği bitmiş öğrenci yükleyemez
            whatsapp: whatsappLink(student.phone, reminderText(student, assignment, missingSongs, link))
        });
    }
    res.render('admin/assignment-detail', {
        title: assignment.title, assignment, songs: assignment.songList(), groups: Object.values(groups), missing
    });
};

// Ödev silinince teslim edilen videolar da silinir
exports.post_delete = async (req, res) => {   // POST /admin/assignments/:id/delete
    await deleteHomeworks({ assignmentId: req.params.id });
    const deleted = await Assignment.destroy({ where: { id: req.params.id } });
    if (deleted) req.session.message = { text: 'Ödev ve tüm teslim videoları silindi.', class: 'warning' };
    res.redirect('/admin/assignments');
};
