// ADMIN: ÖDEV VERME  (/admin/assignments)
// Eğitmen ödev açar: başlık, açıklama, İSTEDİĞİ KADAR şarkı (her satır bir şarkı), son tarih,
// hedef öğrenciler (hiçbiri seçilmezse TÜM öğrenciler). Ödev açık olduğu sürece öğrencide görünür
// ve öğrenci her şarkı için video yükleyebilir (controllers/homework.js).
const { Assignment, Homework, User, Role } = require('../../models');
const storage = require('../../helpers/video-storage');
const { decorate } = require('../homework');

// Seçilebilecek öğrenciler (rolü "ogrenci" olanlar)
const allStudents = () => User.findAll({
    include: { model: Role, where: { rolename: 'ogrenci' }, attributes: [] },
    attributes: ['id', 'fullname', 'username', 'email'], order: [['fullname', 'ASC']]
});

// Formdan gelen değerleri modele uygun hale getirir
function readForm(body) {
    let ids = body.students || [];
    if (!Array.isArray(ids)) ids = [ids];          // tek checkbox seçilince string gelir
    return {
        data: {
            title: (body.title || '').trim(),
            description: (body.description || '').trim(),
            songs: (body.songs || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).join('\n'),
            dueDate: body.dueDate || null,
            isOpen: body.isOpen === 'on'
        },
        studentIds: ids.map(Number).filter(Boolean)
    };
}

async function renderForm(res, status, assignment, studentIds, errors = []) {
    res.status(status).render('admin/assignment-form', {
        title: assignment.id ? 'Ödevi Düzenle' : 'Yeni Ödev Ver',
        assignment, studentIds, errors, students: await allStudents()
    });
}

// GET /admin/assignments
exports.list = async (req, res, next) => {
    try {
        const assignments = await Assignment.findAll({
            include: [
                { model: User, as: 'students', attributes: ['id', 'fullname'], through: { attributes: [] } },
                { model: Homework, as: 'homeworks', attributes: ['id', 'status', 'userId'] }
            ],
            order: [['isOpen', 'DESC'], ['createdAt', 'DESC']]
        });
        res.render('admin/assignment-list', { title: 'Ödev Ver', assignments });
    } catch (err) {
        next(err);
    }
};

exports.get_create = (req, res, next) =>
    renderForm(res, 200, { isOpen: true }, []).catch(next);

exports.post_create = async (req, res, next) => {
    const { data, studentIds } = readForm(req.body);
    try {
        const a = await Assignment.create(data);
        await a.setStudents(studentIds);              // ara tablo: assignmentStudents
        req.session.message = { text: `"${a.title}" ödevi ${studentIds.length ? studentIds.length + ' öğrenciye' : 'tüm öğrencilere'} verildi.`, class: 'success' };
        res.redirect(`/admin/assignments/${a.id}`);
    } catch (err) {
        if (err.name === 'SequelizeValidationError') return renderForm(res, 422, data, studentIds, err.errors.map(e => e.message)).catch(next);
        next(err);
    }
};

exports.get_edit = async (req, res, next) => {
    try {
        const a = await Assignment.findByPk(req.params.id, { include: { model: User, as: 'students', attributes: ['id'] } });
        if (!a) return res.redirect('/admin/assignments');
        await renderForm(res, 200, a.get({ plain: true }), a.students.map(s => s.id));
    } catch (err) {
        next(err);
    }
};

exports.post_edit = async (req, res, next) => {
    const { data, studentIds } = readForm(req.body);
    try {
        const a = await Assignment.findByPk(req.params.id);
        if (!a) return res.redirect('/admin/assignments');
        await a.update(data);
        await a.setStudents(studentIds);
        req.session.message = { text: 'Ödev güncellendi.', class: 'success' };
        res.redirect(`/admin/assignments/${a.id}`);
    } catch (err) {
        if (err.name === 'SequelizeValidationError') return renderForm(res, 422, { ...data, id: req.params.id }, studentIds, err.errors.map(e => e.message)).catch(next);
        next(err);
    }
};

// GET /admin/assignments/:id -> teslimler öğrenci ve şarkıya göre
exports.detail = async (req, res, next) => {
    try {
        const a = await Assignment.findByPk(req.params.id, {
            include: [
                { model: User, as: 'students', attributes: ['id', 'fullname'], through: { attributes: [] } },
                { model: Homework, as: 'homeworks', include: { model: User, attributes: ['id', 'fullname', 'username', 'email', 'subscriptionEnd'], include: Role } }
            ],
            order: [[{ model: Homework, as: 'homeworks' }, 'createdAt', 'DESC']]
        });
        if (!a) return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });

        // { öğrenciId: { user, bySong: { şarkı: [teslimler] } } }
        const byStudent = {};
        for (const hw of a.homeworks) {
            const d = decorate(hw);
            const key = d.userId;
            byStudent[key] = byStudent[key] || { user: d.user, bySong: {} };
            const song = d.song || 'Genel';
            (byStudent[key].bySong[song] = byStudent[key].bySong[song] || []).push(d);
        }
        res.render('admin/assignment-detail', {
            title: a.title, assignment: a, songs: a.songList(), groups: Object.values(byStudent)
        });
    } catch (err) {
        next(err);
    }
};

// Ödev silinince teslimleri (CASCADE) ve videoları da silinir
exports.post_delete = async (req, res, next) => {
    try {
        const a = await Assignment.findByPk(req.params.id, { include: { model: Homework, as: 'homeworks' } });
        if (a) {
            for (const hw of a.homeworks) await storage.deleteVideo(hw.fileName);
            await Homework.destroy({ where: { assignmentId: a.id } });
            await a.destroy();
            req.session.message = { text: 'Ödev ve tüm teslim videoları silindi.', class: 'warning' };
        }
        res.redirect('/admin/assignments');
    } catch (err) {
        next(err);
    }
};
