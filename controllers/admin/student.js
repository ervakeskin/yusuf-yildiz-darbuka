// ADMIN: ÖĞRENCİ KLASÖRLERİ  (/admin/students)
// Her öğrencinin bir klasörü vardır; gelen videolar, gönderilen videolar ve yorumlar tek sayfadadır.
// "Klasör" diskte değildir: homeworks tablosu userId'ye göre süzülür. sender sütunu yönü belirtir:
//   'ogrenci' -> öğrenciden geldi,  'egitmen' -> eğitmen gönderdi
const { User, Role, Homework, Comment } = require('../../models');
const subscription = require('../../helpers/subscription');
const formErrors = require('../../helpers/form-errors');
const { pageConfig, videoInfo, receiveVideo } = require('../../helpers/homework-video');

const panelUrl = req => `/admin/students/${req.params.id}`;

// MIDDLEWARE: adresteki :id'ye ait öğrenciyi bulur -> req.student (routes/admin.js)
exports.findStudent = async (req, res, next) => {
    req.student = await User.findByPk(req.params.id, { include: Role });
    if (!req.student) return res.status(404).render('error/404', { title: 'Öğrenci Bulunamadı' });
    next();
};

// GET /admin/students -> klasör listesi
exports.list = async (req, res) => {
    const users = await User.findAll({
        include: [Role, Homework, { model: Comment, as: 'comments' }],
        order: [['fullname', 'ASC'], [{ model: Comment, as: 'comments' }, 'createdAt', 'ASC']]
    });

    const folders = [];
    let totalBytes = 0;
    for (const u of users) {
        const videos = u.homework;
        videos.forEach(v => { totalBytes += Number(v.size); });

        const isStudent = u.roles.some(r => r.rolename === 'ogrenci');
        if (!isStudent && videos.length === 0) continue;

        const received = videos.filter(v => v.sender === 'ogrenci');
        const lastComment = u.comments.at(-1);
        const dates = [...videos, ...u.comments].map(x => x.createdAt.getTime());
        folders.push({
            id: u.id, fullname: u.fullname, login: u.username || u.email, sub: subscription.status(u),
            received: received.length,
            sent: videos.length - received.length,
            waiting: received.filter(v => v.status !== 'İncelendi').length,
            newComment: !!lastComment && lastComment.authorId === u.id,   // son yorumu öğrenci yazmış
            last: Math.max(0, ...dates)                                    // son hareket zamanı
        });
    }

    // İlgilenilmesi gereken öğrenciler üstte, sonra en son hareket edenler
    const needsCare = f => (f.waiting > 0 || f.newComment ? 1 : 0);
    folders.sort((a, b) => needsCare(b) - needsCare(a) || b.last - a.last);

    res.render('admin/student-list', {
        title: 'Öğrenciler', folders, totalMb: (totalBytes / 1024 / 1024).toFixed(1), config: pageConfig
    });
};

// GET /admin/students/:id -> öğrencinin paneli
exports.panel = async (req, res) => {
    const student = req.student;
    const homeworks = await Homework.findAll({ where: { userId: student.id }, order: [['createdAt', 'DESC']] });
    const videos = homeworks.map(hw => videoInfo(hw, student));
    res.render('admin/student-panel', {
        title: student.fullname, student,
        received: videos.filter(v => v.sender === 'ogrenci'),
        sent: videos.filter(v => v.sender === 'egitmen'),
        comments: await Comment.ofStudent(student.id),
        sub: subscription.status(student), config: pageConfig
    });
};

// "Öğrenciye video gönder" formundaki bilgileri okur
exports.readForm = (req) => {
    const { title = '', note = '' } = req.body || {};
    const length = title.trim().length;
    return {
        error: length < 2 || length > 120 ? 'Başlık 2-120 karakter olmalıdır.' : null,
        info: { userId: req.student.id, sender: 'egitmen', title: title.trim(), note: note.trim() },
        message: 'Video öğrenciye gönderildi. Arka planda otomatik küçültülecek.'
    };
};

// POST /admin/students/:id/video  (video multer ile geldi -> req.file)
exports.post_video = async (req, res) => {
    await receiveVideo(req, res, { ...exports.readForm(req), backUrl: panelUrl(req), doneUrl: panelUrl(req) });
};

// POST /admin/students/:id/comments -> öğrenciye genel yorum
exports.post_comment = async (req, res) => {
    try {
        await Comment.create({ studentId: req.student.id, authorId: req.session.userId, text: req.body.text });
    } catch (err) {
        req.session.message = { text: formErrors(err).join(' '), class: 'danger' };
        return res.redirect(panelUrl(req));
    }
    res.redirect(panelUrl(req) + '#yorumlar');
};

exports.post_comment_delete = async (req, res) => {
    await Comment.destroy({ where: { id: req.params.cid, studentId: req.params.id } });
    res.redirect(panelUrl(req) + '#yorumlar');
};
