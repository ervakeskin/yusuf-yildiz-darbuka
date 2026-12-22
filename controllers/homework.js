// ÖĞRENCİ ÖDEVLERİ  (/ogrenci/odevler/...)
// Akış: eğitmen ödev açar (controllers/admin/assignment.js) -> ödev öğrencide görünür
//       -> öğrenci her şarkı için video yükler -> eğitmen izler, geri bildirim yazar.
// Güvenlik: öğrencinin kimliği formdan değil SESSION'dan alınır (req.session.userId),
//           bu yüzden herkes sadece kendi videolarını görür ve siler.
const { Homework, User, Role, Comment } = require('../models');
const subscription = require('../helpers/subscription');
const formErrors = require('../helpers/form-errors');
const { visibleAssignments, songsOf } = require('../helpers/assignments');
const { config, videoInfo, saveHomework, uploadOk, uploadFail, sendVideo, deleteHomeworks } = require('../helpers/video');
const compressVideos = require('../helpers/video-compress');

// GET /ogrenci/odevler -> ödevlerim, her şarkıya yüklediğim videolar, eğitmenin videoları, yorumlar
exports.list = async (req, res) => {
    const user = await User.findByPk(req.session.userId, { include: Role });
    const homeworks = await Homework.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] });
    const videos = homeworks.map(hw => videoInfo(hw, user));
    const myVideos = videos.filter(v => v.sender === 'ogrenci');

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
        title: 'Ödevlerim', userId: user.id, assignments,
        fromTeacher: videos.filter(v => v.sender === 'egitmen'),
        comments: await Comment.ofStudent(user.id),
        sub: subscription.status(user), config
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

// POST /ogrenci/odevler/yorum -> eğitmene genel yorum
exports.post_comment = async (req, res) => {
    const userId = req.session.userId;
    try {
        await Comment.create({ studentId: userId, authorId: userId, text: req.body.text });
    } catch (err) {
        req.session.message = { text: formErrors(err).join(' '), class: 'danger' };
        return res.redirect('/ogrenci/odevler');
    }
    res.redirect('/ogrenci/odevler#yorumlar');
};

// GET /ogrenci/odevler/teslim/:id/video -> videoyu oynatır (sadece kendi klasöründeki)
exports.video = async (req, res) => {
    const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
    if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
    sendVideo(res, hw);
};

// POST /ogrenci/odevler/teslim/:id/delete -> sadece KENDİ gönderdiği videoyu silebilir
exports.post_delete = async (req, res) => {
    const deleted = await deleteHomeworks({ id: req.params.id, userId: req.session.userId, sender: 'ogrenci' });
    if (deleted) req.session.message = { text: 'Video silindi.', class: 'warning' };
    res.redirect('/ogrenci/odevler');
};
