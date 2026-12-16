// ÖĞRENCİ ÖDEVLERİ  (/ogrenci/odevler/...)  - routes/student.js (isAuth + isStudent korumalı)
// Akış: Eğitmen admin panelinden ödev açar (controllers/admin/assignment.js) -> ödev öğrencide görünür
//       -> öğrenci ödevdeki HER ŞARKI için video yükler (sayı sınırı yok) -> eğitmen izler, geri bildirim yazar.
// Güvenlik:
// - Öğrenci sadece KENDİ teslimlerini görür/siler: her sorguda where: { userId: req.session.userId }
// - Sadece kendisine GÖRÜNEN ve AÇIK ödeve yükleyebilir (helpers/assignments.js -> canSubmit)
// - Sadece ABONELİĞİ AKTİF öğrenci yükleyebilir (helpers/subscription.js)
// Yükleme iki yoldan biriyle olur (helpers/video-storage.js):
// - Disk (local): form -> multer -> sunucu
// - Bulut (s3): sunucu imzalı adres verir, tarayıcı videoyu DOĞRUDAN buluta yükler (sunucu yorulmaz)
// Yüklenen video arka planda otomatik küçültülür (helpers/video-compress.js).
const { Homework, User, Role, Comment } = require('../models');
const storage = require('../helpers/video-storage');
const subscription = require('../helpers/subscription');
const { visibleAssignments, canSubmit } = require('../helpers/assignments');
const compress = require('../helpers/video-compress');
const directUpload = require('../helpers/direct-upload');

const MB = 1024 * 1024;

// Görünüm için ek bilgiler: gerçek silinme tarihi, kalan gün, boyut (MB)
function decorate(hw, user) {
    const plain = hw.get({ plain: true });
    const expires = subscription.homeworkExpiry(plain, user || plain.user);
    plain.expiresOn = expires;
    plain.daysLeft = Math.max(0, Math.ceil((expires - Date.now()) / subscription.DAY));
    plain.sizeMb = ((plain.size || 0) / MB).toFixed(1);
    return plain;
}

const currentUser = req => User.findByPk(req.session.userId, { include: Role });
const songsOf = a => (a.songList().length ? a.songList() : ['Genel']);   // şarkı yoksa tek teslim
const config = () => ({ ...storage.config, ...subscription.config, directUpload: storage.directUpload });

// Kayıt başlığı: "Ödev başlığı – Şarkı" (modeldeki 120 karakter sınırına göre kısaltılır)
const makeTitle = (a, song) => `${a.title} – ${song}`.slice(0, 120);

// Videoyu depoya koyar, kaydını oluşturur ve sıkıştırma kuyruğuna ekler.
// Eğitmenin öğrenciye gönderdiği videolar da bunu kullanır (controllers/admin/student.js).
// file: multer dosyası; bulut yüklemesinde null (video zaten depoda, bilgileri fields içinde)
async function saveHomework(file, fields) {
    if (file) fields = { ...fields, fileName: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size };
    const hw = Homework.build({ ...fields, expiresAt: new Date(Date.now() + subscription.config.maxDays * subscription.DAY) });
    try {
        await hw.validate();
        if (file) await storage.saveVideo(file);      // geçici klasörden kalıcı depoya
        await hw.save();
    } catch (err) {
        storage.discardTemp(file);
        storage.deleteVideo(fields.fileName);
        throw err;
    }
    compress.enqueue(hw.id);      // arka planda küçültülür, kimse beklemez
    return hw;
}

// GET /ogrenci/odevler -> bana verilen ödevler, şarkılar ve her şarkıya yüklediğim videolar
exports.list = async (req, res, next) => {
    try {
        const user = await currentUser(req);
        const videos = await Homework.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] });
        const mine = videos.filter(h => h.sender === 'ogrenci');
        const comments = await Comment.findAll({
            where: { studentId: user.id }, include: { model: User, as: 'author', attributes: ['id', 'fullname'] }, order: [['createdAt', 'ASC'], ['id', 'ASC']]
        });
        const assignments = (await visibleAssignments(user.id))
            .map(a => {
                const own = mine.filter(h => h.assignmentId === a.id).map(h => decorate(h, user));
                return {
                    ...a.get({ plain: true }),
                    songs: songsOf(a).map(name => ({ name, homeworks: own.filter(h => (h.song || 'Genel') === name) })),
                    submitted: own.length
                };
            })
            .filter(a => a.isOpen || a.submitted);   // kapanan ödev sadece teslimin varsa (arşiv) görünür
        res.render('student/homework-list', {
            title: 'Ödevlerim', assignments, comments, userId: user.id,
            fromTeacher: videos.filter(h => h.sender === 'egitmen').map(h => decorate(h, user)),
            config: config(), sub: subscription.status(user)
        });
    } catch (err) {
        next(err);
    }
};

function renderForm(res, status, data) {
    res.status(status).render('student/homework-form', {
        title: 'Ödev Videosu Yükle', values: {}, errors: [], config: config(), ...data
    });
}

const submission = (user, assignment, song, note) =>
    ({ userId: user.id, assignmentId: assignment.id, title: makeTitle(assignment, song), song, note });
const uploaded = song => ({ text: `"${song}" videon yüklendi. Arka planda otomatik küçültülecek.`, class: 'success' });

// Yükleme öncesi ortak kontroller: abonelik + ödev bana açık mı
async function prepare(req) {
    const user = await currentUser(req);
    const sub = subscription.status(user);
    const assignment = await canSubmit(user.id, req.params.aid);
    return { user, sub, assignment, songs: assignment ? songsOf(assignment) : [] };
}

// GET /ogrenci/odevler/:aid/yukle?sarki=Para Bizde
exports.get_upload = async (req, res, next) => {
    try {
        const { sub, assignment, songs } = await prepare(req);
        if (!assignment) return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });
        renderForm(res, 200, { sub, assignment, songs, values: { song: req.query.sarki } });
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/:aid/yukle  (DİSK sürücüsü: video sunucuya multer ile gelir)
// CSRF token multipart formda body henüz okunmadığı için action adresinde ?_csrf= ile gelir.
exports.post_upload = async (req, res, next) => {
    try {
        const { user, sub, assignment, songs } = await prepare(req);
        if (!assignment) return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });
        // Tarayıcı betiği (public/js/video-upload.js) JSON bekler; JavaScript kapalıysa form tekrar çizilir
        const fail = (status, msg, values) => req.xhr ? res.status(status).json({ error: msg })
            : renderForm(res, status, { sub, assignment, songs, values, errors: [msg] });
        // 1) Abonelik kontrolü dosya alınmadan ÖNCE yapılır
        if (!sub.active) return fail(403, 'Aboneliğin aktif olmadığı için video yükleyemezsin.');

        // 2) multer videoyu geçici klasöre yazar -> req.file
        storage.uploadVideo(req, res, async uploadErr => {
            const values = req.body || {};
            const error = storage.uploadError(uploadErr)
                || (!songs.includes(values.song) && 'Lütfen listeden bir şarkı seçin.')
                || (!req.file && 'Lütfen bir video dosyası seçin.');
            if (error) {
                storage.discardTemp(req.file);
                return fail(422, error, values);
            }
            try {
                await saveHomework(req.file, submission(user, assignment, values.song, values.note));
            } catch (err) {
                return next(err);
            }
            req.session.message = uploaded(values.song);
            if (req.xhr) return res.json({ redirect: '/ogrenci/odevler' });
            res.redirect('/ogrenci/odevler');
        });
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/:aid/yukleme-izni  (BULUT sürücüsü, 1. adım)
// Abonelik, ödev ve şarkı kontrol edilir; dosya kontrolü ve imzalı adres helpers/direct-upload.js'te
exports.post_upload_url = async (req, res, next) => {
    try {
        const { sub, assignment, songs } = await prepare(req);
        const { song, note } = req.body;
        const error = !assignment ? 'Ödev bulunamadı ya da kapandı.'
            : !sub.active ? 'Aboneliğin aktif olmadığı için video yükleyemezsin.'
            : !songs.includes(song) ? 'Lütfen listeden bir şarkı seçin.' : null;
        const result = error ? { error } : await directUpload.createPermit(req, `odev:${assignment.id}`, { song, note });
        res.status(result.error ? 422 : 200).json(result);
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/:aid/tamamla  (BULUT sürücüsü, 2. adım: yükleme bitti)
exports.post_upload_done = async (req, res, next) => {
    try {
        const { user, assignment } = await prepare(req);
        const result = assignment ? await directUpload.finishUpload(req, `odev:${assignment.id}`) : { error: 'Ödev bulunamadı ya da kapandı.' };
        if (result.error) return res.status(422).json({ error: result.error });
        await saveHomework(null, { ...submission(user, assignment, result.meta.song, result.meta.note), ...result.file });
        req.session.message = uploaded(result.meta.song);
        res.json({ redirect: '/ogrenci/odevler' });
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/yorum -> genel yorum (eğitmen öğrencinin klasöründe görür)
exports.post_comment = async (req, res, next) => {
    try {
        await Comment.create({ studentId: req.session.userId, authorId: req.session.userId, text: req.body.text });
        res.redirect('/ogrenci/odevler#yorumlar');
    } catch (err) {
        if (err.name !== 'SequelizeValidationError') return next(err);
        req.session.message = { text: err.errors.map(e => e.message).join(' '), class: 'danger' };
        res.redirect('/ogrenci/odevler');
    }
};

// GET /ogrenci/odevler/teslim/:id/video  -> videonun kendisi (sadece sahibi)
exports.video = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
        if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        storage.serveVideo(res, hw, next);
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/teslim/:id/delete (sadece kendi gönderdiği; eğitmenin videosunu silemez)
exports.post_delete = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId, sender: 'ogrenci' } });
        if (hw) {
            await storage.deleteVideo(hw.fileName);
            await hw.destroy();
            req.session.message = { text: 'Video silindi.', class: 'warning' };
        }
        res.redirect('/ogrenci/odevler');
    } catch (err) {
        next(err);
    }
};

exports.decorate = decorate;
exports.saveHomework = saveHomework;
