// ÖĞRENCİ ÖDEV VİDEOLARI  (/ogrenci/odevler/...)  - routes/student.js (isAuth + isStudent korumalı)
// - Öğrenci sadece KENDİ ödevlerini görür/siler: her sorguda where: { userId: req.session.userId }
// - Yeni ödev sadece ABONELİĞİ AKTİF öğrenci yükleyebilir (helpers/subscription.js)
// - Videonun nerede durduğu (disk / bulut) helpers/video-storage.js'nin işi
const { Homework, User, Role } = require('../models');
const storage = require('../helpers/video-storage');
const subscription = require('../helpers/subscription');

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
const activeCount = userId => Homework.count({ where: { userId } });

// GET /ogrenci/odevler
exports.list = async (req, res, next) => {
    try {
        const user = await currentUser(req);
        const homeworks = await Homework.findAll({ where: { userId: user.id }, order: [['createdAt', 'DESC']] });
        res.render('student/homework-list', {
            title: 'Ödevlerim',
            homeworks: homeworks.map(h => decorate(h, user)),
            config: { ...storage.config, ...subscription.config },
            sub: subscription.status(user)
        });
    } catch (err) {
        next(err);
    }
};

function renderForm(res, status, data) {
    res.status(status).render('student/homework-form', {
        title: 'Ödev Videosu Yükle', values: {}, errors: [],
        config: { ...storage.config, ...subscription.config }, ...data
    });
}

// GET /ogrenci/odevler/yeni
exports.get_create = async (req, res, next) => {
    try {
        const user = await currentUser(req);
        renderForm(res, 200, { used: await activeCount(user.id), sub: subscription.status(user) });
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/yeni
// CSRF token multipart formda body henüz okunmadığı için action adresinde ?_csrf= ile gelir.
exports.post_create = async (req, res, next) => {
    try {
        const user = await currentUser(req);
        const sub = subscription.status(user);
        const used = await activeCount(user.id);

        // 1) Abonelik ve kota kontrolü dosya alınmadan ÖNCE yapılır
        if (!sub.active) {
            return renderForm(res, 403, { used, sub, errors: ['Aboneliğin aktif olmadığı için yeni ödev yükleyemezsin.'] });
        }
        if (used >= storage.config.perStudent) {
            return renderForm(res, 422, { used, sub, errors: [`En fazla ${storage.config.perStudent} aktif ödevin olabilir. Yeni yüklemek için eskilerden birini sil.`] });
        }

        // 2) multer videoyu geçici klasöre yazar -> req.file
        storage.uploadVideo(req, res, async uploadErr => {
            const values = req.body || {};
            const fail = (msg, status = 422) => {
                storage.discardTemp(req.file);
                renderForm(res, status, { values, used, sub, errors: Array.isArray(msg) ? msg : [msg] });
            };
            if (uploadErr) {
                return fail(uploadErr.code === 'LIMIT_FILE_SIZE' ? `Video en fazla ${storage.config.maxMb} MB olabilir.`
                    : uploadErr.code === 'INVALID_VIDEO' ? uploadErr.message : 'Video yüklenemedi.');
            }
            if (!req.file) return fail('Lütfen bir video dosyası seçin.');

            // 3) Önce kayıt doğrulanır (boş başlık vb.), sonra video kalıcı depoya aktarılır
            const hw = Homework.build({
                title: values.title,
                note: values.note,
                fileName: req.file.filename,
                originalName: req.file.originalname,
                mimeType: req.file.mimetype,
                size: req.file.size,
                expiresAt: new Date(Date.now() + subscription.config.maxDays * subscription.DAY),
                userId: user.id
            });
            try {
                await hw.validate();
            } catch (err) {
                return fail(err.errors ? err.errors.map(e => e.message) : 'Geçersiz bilgi.');
            }
            try {
                await storage.saveVideo(req.file);   // disk: taşı, bulut: yükle
                await hw.save();
            } catch (err) {
                storage.discardTemp(req.file);
                storage.deleteVideo(req.file.filename);
                return next(err);
            }
            const until = decorate(hw, user).expiresOn.toLocaleDateString('tr-TR');
            req.session.message = { text: `Ödev videon yüklendi. ${until} tarihine kadar saklanacak.`, class: 'success' };
            res.redirect('/ogrenci/odevler');
        });
    } catch (err) {
        next(err);
    }
};

// GET /ogrenci/odevler/:id/video  -> videonun kendisi (sadece sahibi)
exports.video = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
        if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        storage.serveVideo(res, hw, next);
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/:id/delete
exports.post_delete = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
        if (hw) {
            await storage.deleteVideo(hw.fileName);
            await hw.destroy();
            req.session.message = { text: 'Ödev silindi.', class: 'warning' };
        }
        res.redirect('/ogrenci/odevler');
    } catch (err) {
        next(err);
    }
};

exports.decorate = decorate;
