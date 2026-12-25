// ÖĞRENCİNİN SOHBETİ VE ÖDEVLERİ  (/ogrenci/sohbet, /ogrenci/odevler)
// Sohbet: öğrenci ile eğitmen birbirine video ve mesaj gönderir.
// Ödevler: eğitmen "Ödev Ver" bölümünü açarsa kullanılır (Yönetim -> Ayarlar), her şarkı için video yüklenir.
// Güvenlik: öğrencinin kimliği formdan değil SESSION'dan alınır (req.session.userId),
//           bu yüzden herkes sadece kendi videolarını görür ve siler.
const { Homework, User, Role, Comment } = require('../models');
const subscription = require('../helpers/subscription');
const formErrors = require('../helpers/form-errors');
const { visibleAssignments, songsOf } = require('../helpers/assignments');
const { config, videoInfo, saveHomework, uploadOk, uploadFail, sendVideo, deleteHomeworks } = require('../helpers/video');
const compressVideos = require('../helpers/video-compress');
const { chatOf } = require('../helpers/chat');
const { isMenuOpen } = require('../helpers/admin-menu');

// ---------------- SOHBET ----------------
exports.chat = async (req, res) => {   // GET /ogrenci/sohbet
    const user = await User.findByPk(req.session.userId, { include: Role });
    res.render('student/chat', {
        title: 'Eğitmenimle Sohbet', items: await chatOf(user), sub: subscription.status(user), config
    });
};

exports.post_message = async (req, res) => {   // POST /ogrenci/sohbet/mesaj
    const userId = req.session.userId;
    try {
        await Comment.create({ studentId: userId, authorId: userId, text: req.body.text });
    } catch (err) {
        req.session.message = { text: formErrors(err).join(' '), class: 'danger' };
    }
    res.redirect('/ogrenci/sohbet');
};

// POST /ogrenci/sohbet/video  (abonelik kontrolünden geçti, video multer ile geldi -> req.file)
exports.post_video = async (req, res) => {
    const note = ((req.body || {}).note || '').trim();

    let error = req.uploadError;
    if (!error && !req.file) error = 'Lütfen bir video dosyası seçin.';
    if (error) return uploadFail(req, res, '/ogrenci/sohbet', error);

    await saveHomework({ userId: req.session.userId, sender: 'ogrenci', title: 'Video', note }, req.file);
    compressVideos();   // arka planda küçült (await yok, öğrenci beklemez)

    req.session.message = { text: 'Videon gönderildi.', class: 'success' };
    uploadOk(req, res, '/ogrenci/sohbet');
};

// ---------------- ÖDEVLER ----------------

// GET /ogrenci/odevler -> ödevlerim ve her şarkıya yüklediğim videolar
exports.list = async (req, res) => {
    if (!await isMenuOpen('/admin/assignments')) return res.redirect('/ogrenci/sohbet');   // bölüm kapalı
    const user = await User.findByPk(req.session.userId, { include: Role });
    const homeworks = await Homework.findAll({ where: { userId: user.id, sender: 'ogrenci' }, order: [['createdAt', 'DESC']] });
    const myVideos = homeworks.map(hw => videoInfo(hw, user));

    const assignments = [];
    for (const a of await visibleAssignments(user.id)) {
        const own = myVideos.filter(v => v.assignmentId === a.id);
        if (!a.isOpen && own.length === 0) continue;   // kapanan ödev sadece video yüklediysem görünür
        assignments.push({
            ...a.get({ plain: true }),
            songs: songsOf(a).map(name => ({ name, homeworks: own.filter(v => v.song === name) })),
            submitted: own.length
        });
    }

    res.render('student/homework-list', {
        title: 'Ödevlerim', assignments, sub: subscription.status(user), config
    });
};

// GET /ogrenci/odevler/:aid/yukle?sarki=...  (önce middlewares/can-upload.js çalışır -> req.assignment)
exports.get_upload = async (req, res) => {
    const user = await User.findByPk(req.session.userId, { include: Role });
    res.render('student/homework-form', {
        title: 'Ödev Videosu Yükle', assignment: req.assignment, songs: req.songs,
        values: { song: req.query.sarki }, sub: subscription.status(user), config
    });
};

// POST /ogrenci/odevler/:aid/yukle  (video multer ile geldi -> req.file)
exports.post_upload = async (req, res) => {
    const { song, note } = req.body || {};

    // 1) Form doğru mu?
    let error = req.uploadError;
    if (!error && !req.songs.includes(song)) error = 'Lütfen listeden bir şarkı seçin.';
    if (!error && !req.file) error = 'Lütfen bir video dosyası seçin.';
    if (error) return uploadFail(req, res, `/ogrenci/odevler/${req.assignment.id}/yukle`, error);

    // 2) Kaydı oluştur
    const title = `${req.assignment.title} – ${song}`.slice(0, 120);
    await saveHomework({ userId: req.session.userId, assignmentId: req.assignment.id, title, song, note }, req.file);

    // 3) Arka planda küçült (await YOK: öğrenci beklemez)
    compressVideos();

    req.session.message = { text: `"${song}" videon yüklendi. Arka planda otomatik küçültülecek.`, class: 'success' };
    uploadOk(req, res, '/ogrenci/odevler');
};

// GET /ogrenci/odevler/teslim/:id/video -> videoyu oynatır (sohbetteki ve ödevlerdeki, sadece kendisininki)
exports.video = async (req, res) => {
    const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
    if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
    sendVideo(res, hw);
};

// POST /ogrenci/odevler/teslim/:id/delete -> sadece KENDİ gönderdiği videoyu silebilir
exports.post_delete = async (req, res) => {
    const deleted = await deleteHomeworks({ id: req.params.id, userId: req.session.userId, sender: 'ogrenci' });
    if (deleted) req.session.message = { text: 'Video silindi.', class: 'warning' };
    res.redirect(req.body.page === 'odevler' ? '/ogrenci/odevler' : '/ogrenci/sohbet');   // hangi sayfadan silindiyse
};
