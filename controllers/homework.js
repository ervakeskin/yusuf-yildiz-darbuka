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
const { Homework, User, Role } = require('../models');
const storage = require('../helpers/video-storage');
const subscription = require('../helpers/subscription');
const { visibleAssignments, canSubmit } = require('../helpers/assignments');
const compress = require('../helpers/video-compress');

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

// Yeni teslim kaydını oluşturur ve sıkıştırma kuyruğuna ekler
async function createHomework({ user, assignment, song, note, fileName, originalName, mimeType, size }) {
    const hw = await Homework.create({
        title: makeTitle(assignment, song), song, note, fileName, originalName, mimeType, size,
        expiresAt: new Date(Date.now() + subscription.config.maxDays * subscription.DAY),
        userId: user.id, assignmentId: assignment.id
    });
    compress.enqueue(hw.id);      // arka planda küçültülür, öğrenci beklemez
    return hw;
}

// GET /ogrenci/odevler -> bana verilen ödevler, şarkılar ve her şarkıya yüklediğim videolar
exports.list = async (req, res, next) => {
    try {
        const user = await currentUser(req);
        const mine = await Homework.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] });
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
        res.render('student/homework-list', { title: 'Ödevlerim', assignments, config: config(), sub: subscription.status(user) });
    } catch (err) {
        next(err);
    }
};

function renderForm(res, status, data) {
    res.status(status).render('student/homework-form', {
        title: 'Ödev Videosu Yükle', values: {}, errors: [], config: config(), ...data
    });
}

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
        // 1) Abonelik kontrolü dosya alınmadan ÖNCE yapılır
        if (!sub.active) {
            return renderForm(res, 403, { sub, assignment, songs, errors: ['Aboneliğin aktif olmadığı için video yükleyemezsin.'] });
        }

        // 2) multer videoyu geçici klasöre yazar -> req.file
        storage.uploadVideo(req, res, async uploadErr => {
            const values = req.body || {};
            const fail = msg => {
                storage.discardTemp(req.file);
                renderForm(res, 422, { sub, assignment, songs, values, errors: [msg] });
            };
            if (uploadErr) {
                return fail(uploadErr.code === 'LIMIT_FILE_SIZE' ? `Video en fazla ${storage.config.maxMb} MB olabilir.`
                    : uploadErr.code === 'INVALID_VIDEO' ? uploadErr.message : 'Video yüklenemedi.');
            }
            if (!songs.includes(values.song)) return fail('Lütfen listeden bir şarkı seçin.');
            if (!req.file) return fail('Lütfen bir video dosyası seçin.');

            try {
                await storage.saveVideo(req.file);          // geçici klasörden kalıcı depoya
                await createHomework({
                    user, assignment, song: values.song, note: values.note,
                    fileName: req.file.filename, originalName: req.file.originalname,
                    mimeType: req.file.mimetype, size: req.file.size
                });
            } catch (err) {
                storage.discardTemp(req.file);
                storage.deleteVideo(req.file.filename);
                return next(err);
            }
            req.session.message = { text: `"${values.song}" videon yüklendi. Arka planda otomatik küçültülecek.`, class: 'success' };
            res.redirect('/ogrenci/odevler');
        });
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/:aid/yukleme-izni  (BULUT sürücüsü, 1. adım)
// Tarayıcı dosya bilgisini gönderir; sunucu kontrol edip 2 saat geçerli İMZALI yükleme adresi verir.
// Hangi dosya adının kime verildiği session'da tutulur (başkası "tamamla" diyemez).
exports.post_upload_url = async (req, res, next) => {
    try {
        const { user, sub, assignment, songs } = await prepare(req);
        const { song, note, originalName, mimeType } = req.body;
        const size = Number(req.body.size);
        let error = null;
        if (!storage.directUpload) error = 'Doğrudan yükleme kapalı.';
        else if (!assignment) error = 'Ödev bulunamadı ya da kapandı.';
        else if (!sub.active) error = 'Aboneliğin aktif olmadığı için video yükleyemezsin.';
        else if (!songs.includes(song)) error = 'Lütfen listeden bir şarkı seçin.';
        else if (!storage.isAllowed(originalName, mimeType)) error = 'Sadece video dosyası yükleyebilirsiniz (MP4, MOV, WEBM, M4V, 3GP, MKV).';
        else if (!size || size > storage.config.maxMb * MB) error = `Video en fazla ${storage.config.maxMb} MB olabilir.`;
        if (error) return res.status(422).json({ error });

        const name = storage.makeName(user.id, originalName);
        const url = await storage.createUploadUrl(name, mimeType);
        // Yarım bırakılmış (2 saatten eski) izinler session'dan atılır
        const fresh = Object.entries(req.session.pendingUploads || {}).filter(([, p]) => Date.now() - p.at < 2 * 60 * 60 * 1000);
        req.session.pendingUploads = { ...Object.fromEntries(fresh),
            [name]: { aid: assignment.id, song, note, originalName, mimeType, size, at: Date.now() } };
        res.json({ url, name });
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/:aid/tamamla  (BULUT sürücüsü, 2. adım: yükleme bitti)
// Dosyanın gerçekten bulutta olduğu ve boyutu kontrol edilir, sonra kayıt oluşturulur.
exports.post_upload_done = async (req, res, next) => {
    try {
        const pending = (req.session.pendingUploads || {})[req.body.name];
        if (!pending || pending.aid !== Number(req.params.aid)) return res.status(422).json({ error: 'Yükleme bulunamadı.' });
        const { user, assignment } = await prepare(req);
        const stored = await storage.statVideo(req.body.name);
        if (!assignment || !stored || stored.size > storage.config.maxMb * MB) {
            await storage.deleteVideo(req.body.name);
            return res.status(422).json({ error: 'Video doğrulanamadı, tekrar yükleyin.' });
        }
        delete req.session.pendingUploads[req.body.name];
        await createHomework({ user, assignment, song: pending.song, note: pending.note, fileName: req.body.name,
            originalName: pending.originalName, mimeType: pending.mimeType, size: stored.size });
        req.session.message = { text: `"${pending.song}" videon yüklendi. Arka planda otomatik küçültülecek.`, class: 'success' };
        res.json({ redirect: '/ogrenci/odevler' });
    } catch (err) {
        next(err);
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

// POST /ogrenci/odevler/teslim/:id/delete
exports.post_delete = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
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
