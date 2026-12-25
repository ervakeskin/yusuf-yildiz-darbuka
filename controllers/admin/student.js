// ADMIN: ÖĞRENCİ KLASÖRLERİ  (/admin/students)
// Her öğrencinin bir klasörü vardır; içinde videolar ve mesajlar tek bir sohbet olarak görünür.
// "Klasör" diskte değildir: homeworks tablosu userId'ye göre süzülür. sender sütunu yönü belirtir:
//   'ogrenci' -> öğrenciden geldi,  'egitmen' -> eğitmen gönderdi
const { User, Role, Homework, Comment } = require('../../models');
const subscription = require('../../helpers/subscription');
const formErrors = require('../../helpers/form-errors');
const { config, saveHomework, uploadOk, uploadFail } = require('../../helpers/video');
const compressVideos = require('../../helpers/video-compress');
const { chatOf, markAnswered } = require('../../helpers/chat');
const whatsappLink = require('../../helpers/whatsapp');

const panelUrl = req => `/admin/students/${req.params.id}`;

// "Video iste" butonunun ve WhatsApp'ın hazır mesajı
const reminderText = student => `Merhaba ${student.fullname}, yeni çalışma videonu bekliyorum.`;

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

        // Son hareket: en yeni video ya da mesaj (hiç yoksa undefined)
        const last = [...videos, ...user.comments].sort((a, b) => b.createdAt - a.createdAt)[0];
        // Son yazan öğrenciyse cevap bekliyordur ("İncelendi": eğitmen o videoya zaten cevap vermiş)
        const fromStudent = !!last && (last.sender === 'ogrenci' || last.authorId === user.id);

        folders.push({
            id: user.id, fullname: user.fullname, login: user.username || user.email,
            sub: subscription.status(user),
            received: received.length, sent: videos.length - received.length,
            last: last ? last.createdAt.getTime() : 0,
            waiting: fromStudent && last.status !== 'İncelendi'
        });
    }

    // En son hareket edenler üstte; cevap bekleyen öğrenciler en başta
    folders.sort((a, b) => b.last - a.last);
    const urgent = folders.filter(f => f.waiting);
    const others = folders.filter(f => !f.waiting);

    res.render('admin/student-list', {
        title: 'Öğrenciler', folders: [...urgent, ...others], totalMb: (totalBytes / 1024 / 1024).toFixed(1), config
    });
};

// GET /admin/students/:id -> öğrenciyle sohbet
exports.panel = async (req, res) => {
    const student = req.student;
    const link = `${req.protocol}://${req.get('host')}/ogrenci/sohbet`;
    res.render('admin/student-panel', {
        title: student.fullname, student, items: await chatOf(student),
        whatsapp: whatsappLink(student.phone, `${reminderText(student)}\nBuradan gönderebilirsin: ${link}`),
        sub: subscription.status(student), config
    });
};

// POST /admin/students/:id/video -> öğrenciye video gönder (video multer ile geldi -> req.file)
exports.post_video = async (req, res) => {
    const note = ((req.body || {}).note || '').trim();

    let error = req.uploadError;
    if (!error && !req.file) error = 'Lütfen bir video dosyası seçin.';
    if (error) return uploadFail(req, res, panelUrl(req), error);

    await saveHomework({ userId: req.student.id, sender: 'egitmen', title: 'Video', note }, req.file);
    await markAnswered(req.student.id);
    compressVideos();   // arka planda küçült (await yok, eğitmen beklemez)

    req.session.message = { text: 'Video gönderildi.', class: 'success' };
    uploadOk(req, res, panelUrl(req));
};

// POST /admin/students/:id/comments -> öğrenciye mesaj
exports.post_comment = async (req, res) => {
    try {
        await Comment.create({ studentId: req.student.id, authorId: req.session.userId, text: req.body.text });
        await markAnswered(req.student.id);
    } catch (err) {
        req.session.message = { text: formErrors(err).join(' '), class: 'danger' };
    }
    res.redirect(panelUrl(req));
};

// POST /admin/students/:id/video-iste -> hazır hatırlatma mesajını sohbete yazar
exports.post_ask_video = async (req, res) => {
    await Comment.create({ studentId: req.student.id, authorId: req.session.userId, text: reminderText(req.student) });
    await markAnswered(req.student.id);
    req.session.message = { text: 'Hatırlatma sohbete yazıldı.', class: 'success' };
    res.redirect(panelUrl(req));
};

exports.post_comment_delete = async (req, res) => {   // POST /admin/students/:id/comments/:cid/delete
    await Comment.destroy({ where: { id: req.params.cid, studentId: req.params.id } });
    res.redirect(panelUrl(req));
};
