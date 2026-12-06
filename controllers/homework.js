// ÖĞRENCİ ÖDEV VİDEOLARI  (/ogrenci/odevler/...)  - routes/student.js (isAuth + isStudent korumalı)
// Öğrenci sadece KENDİ ödevlerini görür/siler: her sorguda where: { userId: req.session.userId }
const { Homework } = require('../models');
const { config, uploadVideo, fullPath, deleteVideo } = require('../helpers/video-storage');

const MB = 1024 * 1024;
const DAY = 24 * 60 * 60 * 1000;

// Görünüm için ek bilgiler: kalan gün ve boyut (MB)
function decorate(hw) {
    const plain = hw.get({ plain: true });
    plain.daysLeft = Math.max(0, Math.ceil((new Date(plain.expiresAt) - Date.now()) / DAY));
    plain.sizeMb = ((plain.size || 0) / MB).toFixed(1);
    return plain;
}

const activeCount = userId => Homework.count({ where: { userId } });

// GET /ogrenci/odevler
exports.list = async (req, res, next) => {
    try {
        const homeworks = await Homework.findAll({
            where: { userId: req.session.userId },
            order: [['createdAt', 'DESC']]
        });
        res.render('student/homework-list', {
            title: 'Ödevlerim', homeworks: homeworks.map(decorate), config
        });
    } catch (err) {
        next(err);
    }
};

function renderForm(res, status, values, errors, used) {
    res.status(status).render('student/homework-form', {
        title: 'Ödev Videosu Yükle', values, errors, config, used
    });
}

// GET /ogrenci/odevler/yeni
exports.get_create = async (req, res, next) => {
    try {
        renderForm(res, 200, {}, [], await activeCount(req.session.userId));
    } catch (err) {
        next(err);
    }
};

// POST /ogrenci/odevler/yeni
// CSRF token multipart formda body henüz okunmadığı için action adresinde ?_csrf= ile gelir.
exports.post_create = async (req, res, next) => {
    try {
        const used = await activeCount(req.session.userId);
        // 1) Kota kontrolü dosya diske yazılmadan ÖNCE yapılır
        if (used >= config.perStudent) {
            return renderForm(res, 422, {}, [`En fazla ${config.perStudent} aktif ödeviniz olabilir. Yeni yüklemek için eskilerden birini silin.`], used);
        }

        // 2) multer videoyu storage/odevler klasörüne yazar -> req.file
        uploadVideo(req, res, async uploadErr => {
            const values = req.body || {};
            if (uploadErr) {
                if (req.file) deleteVideo(req.file.filename);
                const msg = uploadErr.code === 'LIMIT_FILE_SIZE'
                    ? `Video en fazla ${config.maxMb} MB olabilir.`
                    : uploadErr.code === 'INVALID_VIDEO' ? uploadErr.message : 'Video yüklenemedi.';
                return renderForm(res, 422, values, [msg], used);
            }
            if (!req.file) return renderForm(res, 422, values, ['Lütfen bir video dosyası seçin.'], used);

            try {
                // 3) Kayıt: saklama süresi bugünden itibaren config.retentionDays gün
                await Homework.create({
                    title: values.title,
                    note: values.note,
                    fileName: req.file.filename,
                    originalName: req.file.originalname,
                    mimeType: req.file.mimetype,
                    size: req.file.size,
                    expiresAt: new Date(Date.now() + config.retentionDays * DAY),
                    userId: req.session.userId
                });
                req.session.message = { text: `Ödev videon yüklendi. ${config.retentionDays} gün boyunca saklanacak.`, class: 'success' };
                res.redirect('/ogrenci/odevler');
            } catch (err) {
                deleteVideo(req.file.filename); // kayıt oluşmadıysa dosya diskte kalmasın
                if (err.name === 'SequelizeValidationError') {
                    return renderForm(res, 422, values, err.errors.map(e => e.message), used);
                }
                next(err);
            }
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
        exports.sendVideo(res, hw, next);
    } catch (err) {
        next(err);
    }
};

// Öğrenci ve admin controller'ı ortak kullanır.
// res.sendFile "Range" isteklerini destekler -> video ileri/geri sarılabilir, tamamı inmeden oynar.
exports.sendVideo = (res, hw, next) => {
    res.sendFile(fullPath(hw.fileName), {
        headers: { 'Content-Type': hw.mimeType || 'video/mp4', 'Cache-Control': 'private, no-store' }
    }, err => {
        if (err && !res.headersSent) {
            if (err.code === 'ENOENT') return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
            next(err);
        }
    });
};

// POST /ogrenci/odevler/:id/delete
exports.post_delete = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, userId: req.session.userId } });
        if (hw) {
            deleteVideo(hw.fileName);
            await hw.destroy();
            req.session.message = { text: 'Ödev silindi.', class: 'warning' };
        }
        res.redirect('/ogrenci/odevler');
    } catch (err) {
        next(err);
    }
};

exports.decorate = decorate;
