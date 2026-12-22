// ADMIN: ÖĞRENCİ KLASÖRLERİ  (/admin/students)
// Her öğrencinin bir klasörü vardır; gelen videolar, gönderilen videolar ve yorumlar tek sayfadadır.
// "Klasör" diskte değildir: homeworks tablosu userId'ye göre süzülür. sender sütunu yönü belirtir:
//   'ogrenci' -> öğrenciden geldi,  'egitmen' -> eğitmen gönderdi
const { User, Role, Homework, Comment } = require('../../models');
const subscription = require('../../helpers/subscription');
const formErrors = require('../../helpers/form-errors');
const { config, videoInfo, saveHomework, uploadOk, uploadFail } = require('../../helpers/video');
const compressVideos = require('../../helpers/video-compress');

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
    for (const user of users) {
        const videos = user.homework;
        for (const v of videos) totalBytes += Number(v.size);

        const isStudent = user.roles.some(r => r.rolename === 'ogrenci');
        if (!isStudent && videos.length === 0) continue;   // videosu olmayan yönetici listede görünmez

        const received = videos.filter(v => v.sender === 'ogrenci');
        const waiting = received.filter(v => v.status !== 'İncelendi');
        const lastComment = user.comments[user.comments.length - 1];
        const newComment = !!lastComment && lastComment.authorId === user.id;   // son yorumu öğrenci yazmış

        // Son hareket: en yeni videonun ya da yorumun zamanı (hiç yoksa 0)
        let last = 0;
        for (const item of [...videos, ...user.comments]) last = Math.max(last, item.createdAt.getTime());

        folders.push({
            id: user.id, fullname: user.fullname, login: user.username || user.email,
            sub: subscription.status(user),
            received: received.length, sent: videos.length - received.length,
            waiting: waiting.length, newComment, last,
            needsCare: waiting.length > 0 || newComment
        });
    }

    // En son hareket edenler üstte; ilgilenilmesi gereken öğrenciler en başta
    folders.sort((a, b) => b.last - a.last);
    const urgent = folders.filter(f => f.needsCare);
    const others = folders.filter(f => !f.needsCare);

    res.render('admin/student-list', {
        title: 'Öğrenciler', folders: [...urgent, ...others], totalMb: (totalBytes / 1024 / 1024).toFixed(1), config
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
        sub: subscription.status(student), config
    });
};

// POST /admin/students/:id/video -> öğrenciye video gönder (video multer ile geldi -> req.file)
exports.post_video = async (req, res) => {
    const body = req.body || {};
    const title = (body.title || '').trim();
    const note = (body.note || '').trim();

    let error = req.uploadError;
    if (!error && (title.length < 2 || title.length > 120)) error = 'Başlık 2-120 karakter olmalıdır.';
    if (!error && !req.file) error = 'Lütfen bir video dosyası seçin.';
    if (error) return uploadFail(req, res, panelUrl(req), error);

    await saveHomework({ userId: req.student.id, sender: 'egitmen', title, note }, req.file);
    compressVideos();   // arka planda küçült (await yok, eğitmen beklemez)

    req.session.message = { text: 'Video öğrenciye gönderildi. Arka planda otomatik küçültülecek.', class: 'success' };
    uploadOk(req, res, panelUrl(req));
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

exports.post_comment_delete = async (req, res) => {   // POST /admin/students/:id/comments/:cid/delete
    await Comment.destroy({ where: { id: req.params.cid, studentId: req.params.id } });
    res.redirect(panelUrl(req) + '#yorumlar');
};
