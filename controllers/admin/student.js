// ADMIN: ÖĞRENCİ KLASÖRLERİ  (/admin/students)
// Her öğrencinin bir klasörü vardır. Klasöre girince TEK PANELDE:
//  - eğitmenin öğrenciye gönderdiği videolar   (homeworks.sender = 'egitmen')
//  - öğrencinin eğitmene gönderdiği videolar   (homeworks.sender = 'ogrenci') ve geri bildirimler
//  - genel yorumlar                            (comments tablosu)
const { User, Role, Homework, Assignment, Comment } = require('../../models');
const storage = require('../../helpers/video-storage');
const subscription = require('../../helpers/subscription');
const directUpload = require('../../helpers/direct-upload');
const { decorate, saveHomework } = require('../homework');

const panelUrl = id => `/admin/students/${id}`;
const isStudent = u => u.roles.some(r => r.rolename === 'ogrenci');
const config = () => ({ ...storage.config, ...subscription.config, directUpload: storage.directUpload });

// Formdan gelen başlık/açıklama. Hata varsa error döner.
function readVideoForm(body) {
    const title = String(body.title || '').trim();
    const note = String(body.note || '').trim();
    return { title, note, error: title.length < 2 || title.length > 120 ? 'Başlık 2-120 karakter olmalıdır.' : null };
}

// GET /admin/students -> klasör listesi (incelenmeyi bekleyeni olan öğrenci en üstte)
exports.list = async (req, res, next) => {
    try {
        const users = await User.findAll({
            include: [Role, { model: Homework, attributes: ['id', 'sender', 'status', 'size', 'createdAt'] },
                { model: Comment, as: 'comments', attributes: ['id', 'authorId', 'createdAt'] }],
            order: [['fullname', 'ASC']]
        });
        const folders = users
            .filter(u => isStudent(u) || u.homework.length)
            .map(u => {
                const own = u.homework.filter(h => h.sender === 'ogrenci');
                const lastComment = u.comments.reduce((a, c) => (!a || c.createdAt > a.createdAt ? c : a), null);
                return {
                    id: u.id, fullname: u.fullname, login: u.username || u.email, sub: subscription.status(u),
                    received: own.length, sent: u.homework.length - own.length,
                    waiting: own.filter(h => h.status !== 'İncelendi').length,
                    newComment: !!lastComment && lastComment.authorId === u.id,   // son sözü öğrenci söylemiş
                    last: Math.max(0, ...u.homework.map(h => +h.createdAt), ...u.comments.map(c => +c.createdAt))
                };
            })
            .sort((a, b) => (b.waiting > 0 || b.newComment) - (a.waiting > 0 || a.newComment) || b.last - a.last);
        const totalMb = (users.reduce((t, u) => t + u.homework.reduce((s, h) => s + Number(h.size || 0), 0), 0) / 1048576).toFixed(1);
        res.render('admin/student-list', { title: 'Öğrenciler', folders, totalMb, config: config() });
    } catch (err) { next(err); }
};

// GET /admin/students/:id -> öğrencinin paneli
exports.panel = async (req, res, next) => {
    try {
        const student = await User.findByPk(req.params.id, { include: Role });
        if (!student) return res.status(404).render('error/404', { title: 'Öğrenci Bulunamadı' });
        const videos = (await Homework.findAll({
            where: { userId: student.id }, include: { model: Assignment, attributes: ['id', 'title'] }, order: [['createdAt', 'DESC']]
        })).map(h => decorate(h, student));
        const comments = await Comment.findAll({
            where: { studentId: student.id }, include: { model: User, as: 'author', attributes: ['id', 'fullname'] }, order: [['createdAt', 'ASC'], ['id', 'ASC']]
        });
        res.render('admin/student-panel', {
            title: student.fullname, student, sub: subscription.status(student), comments, config: config(),
            received: videos.filter(v => v.sender === 'ogrenci'), sent: videos.filter(v => v.sender === 'egitmen')
        });
    } catch (err) { next(err); }
};

// ---------------- Öğrenciye video gönderme ----------------
// POST /admin/students/:id/video (DİSK: multer). CSRF token adreste (?_csrf=) gelir.
exports.post_video = async (req, res, next) => {
    try {
        const student = await User.findByPk(req.params.id);
        if (!student) return res.status(404).json({ error: 'Öğrenci bulunamadı.' });
        storage.uploadVideo(req, res, async uploadErr => {
            try {
                const form = readVideoForm(req.body || {});
                const error = storage.uploadError(uploadErr) || form.error || (!req.file && 'Lütfen bir video dosyası seçin.');
                if (error) {
                    storage.discardTemp(req.file);
                    return reply(req, res, student.id, { error });
                }
                await saveHomework(req.file, { userId: student.id, sender: 'egitmen', title: form.title, note: form.note });
                reply(req, res, student.id, {});
            } catch (err) { next(err); }
        });
    } catch (err) { next(err); }
};

// Tarayıcı betiği (XHR) JSON bekler; JavaScript kapalıysa normal yönlendirme yapılır
function reply(req, res, studentId, { error }) {
    if (!error) req.session.message = { text: 'Video öğrenciye gönderildi. Arka planda otomatik küçültülecek.', class: 'success' };
    if (req.xhr) return error ? res.status(422).json({ error }) : res.json({ redirect: panelUrl(studentId) });
    if (error) req.session.message = { text: error, class: 'danger' };
    res.redirect(panelUrl(studentId));
}

// BULUT: 1) imzalı adres  2) yükleme bitti (helpers/direct-upload.js)
exports.post_video_permit = async (req, res, next) => {
    try {
        const student = await User.findByPk(req.params.id);
        const { title, note, error } = readVideoForm(req.body);
        const result = !student ? { error: 'Öğrenci bulunamadı.' } : error ? { error }
            : await directUpload.createPermit(req, `ogrenci:${student.id}`, { title, note });
        res.status(result.error ? 422 : 200).json(result);
    } catch (err) { next(err); }
};

exports.post_video_done = async (req, res, next) => {
    try {
        const student = await User.findByPk(req.params.id);
        const result = student ? await directUpload.finishUpload(req, `ogrenci:${student.id}`) : { error: 'Öğrenci bulunamadı.' };
        if (result.error) return res.status(422).json({ error: result.error });
        await saveHomework(null, { userId: student.id, sender: 'egitmen', ...result.meta, ...result.file });
        req.session.message = { text: 'Video öğrenciye gönderildi. Arka planda otomatik küçültülecek.', class: 'success' };
        res.json({ redirect: panelUrl(student.id) });
    } catch (err) { next(err); }
};

// ---------------- Genel yorumlar ----------------
exports.post_comment = async (req, res, next) => {
    try {
        const student = await User.findByPk(req.params.id);
        if (!student) return res.redirect('/admin/students');
        await Comment.create({ studentId: student.id, authorId: req.session.userId, text: req.body.text });
        res.redirect(panelUrl(student.id) + '#yorumlar');
    } catch (err) {
        if (err.name !== 'SequelizeValidationError') return next(err);
        req.session.message = { text: err.errors.map(e => e.message).join(' '), class: 'danger' };
        res.redirect(panelUrl(req.params.id));
    }
};

exports.post_comment_delete = async (req, res, next) => {
    try {
        await Comment.destroy({ where: { id: req.params.cid, studentId: req.params.id } });
        res.redirect(panelUrl(req.params.id) + '#yorumlar');
    } catch (err) { next(err); }
};
