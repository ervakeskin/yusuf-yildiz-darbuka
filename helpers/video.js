// ÖDEV VİDEOLARI: yükleme, izletme, silme
// Öğrencinin (controllers/homework.js) ve eğitmenin (controllers/admin/student.js) gönderdiği videolar
// aynı tabloda (homeworks) durur, bu yüzden ortak işler buradadır.
// Video dosyaları public içinde DEĞİL, storage/odevler klasöründedir; adresi bilen herkes açamaz.
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const { Homework } = require('../models');
const subscription = require('./subscription');

const videoDir = path.join(__dirname, '..', 'storage', 'odevler');
fs.mkdirSync(videoDir, { recursive: true });   // klasör yoksa oluştur

const maxMb = Number(process.env.ODEV_MAX_MB) || 2048;   // tek video en fazla 2 GB
const allowed = ['.mp4', '.webm', '.mov', '.m4v', '.3gp', '.mkv'];

// Sayfalarda yazan sınırlar: en fazla MB, saklama günleri
const config = { maxMb, maxDays: subscription.config.maxDays, graceDays: subscription.config.graceDays };

// Dosya adı -> bilgisayardaki tam yolu
function videoPath(fileName) {
    return path.join(videoDir, path.basename(fileName));
}

// ---------------- YÜKLEME (multer) ----------------
const upload = multer({
    storage: multer.diskStorage({
        destination: videoDir,
        // Öğrencinin verdiği ad kullanılmaz: kullanıcı id - zaman - rastgele sayı
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            cb(null, `${req.session.userId}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
        }
    }),
    // Uzantısı ve türü video olmayan dosya alınmaz
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const isVideo = allowed.includes(ext) && file.mimetype.startsWith('video/');
        if (!isVideo) req.uploadError = 'Sadece video dosyası yükleyebilirsiniz (MP4, MOV, WEBM, M4V, 3GP, MKV).';
        cb(null, isVideo);
    },
    limits: { fileSize: maxMb * 1024 * 1024 }
}).single('video');

// MIDDLEWARE: videoyu alır -> req.file. Hata mesajını req.uploadError'a yazar, kararı controller verir.
function uploadVideo(req, res, next) {
    upload(req, res, (err) => {
        if (err) req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? `Video en fazla ${maxMb} MB olabilir.` : 'Video yüklenemedi.';
        next();
    });
}

// Yüklenen videonun kaydını oluşturur. info: kime ait, başlık, not...  file: multer'ın verdiği req.file
async function saveHomework(info, file) {
    await Homework.create({
        ...info,
        fileName: file.filename,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        expiresAt: subscription.addDays(new Date(), config.maxDays)
    });
}

// Yükleme formunu JavaScript gönderir (public/js/video-upload.js) ve JSON cevap bekler.
// JavaScript kapalıysa normal form gibi yönlendirme yapılır.
function uploadOk(req, res, url) {
    if (req.xhr) return res.json({ redirect: url });
    res.redirect(url);
}
function uploadFail(req, res, url, error, status = 422) {
    if (req.file) deleteVideo(req.file.filename);   // kabul edilmeyen dosya diskte kalmasın
    if (req.xhr) return res.status(status).json({ error });
    req.session.message = { text: error, class: 'danger' };
    res.redirect(url);
}

// ---------------- İZLETME ----------------
// Yetki kontrolü ÖNCE controller'da yapılmış olmalı!
// res.sendFile videoyu parça parça gönderir, böylece video ileri sarılabilir.
function sendVideo(res, hw) {
    const headers = { 'Content-Type': hw.mimeType, 'Cache-Control': 'private, no-store' };
    res.sendFile(videoPath(hw.fileName), { headers }, (err) => {
        if (err && !res.headersSent) res.status(404).render('error/404', { title: 'Video Bulunamadı' });
    });
}

// Kaydı sayfada gösterilecek hale getirir: silinme tarihi, kalan gün ve MB olarak boyut eklenir
function videoInfo(hw, student) {
    const expiresOn = subscription.homeworkExpiry(hw, student);
    const daysLeft = Math.ceil((expiresOn - new Date()) / subscription.DAY);
    return {
        ...hw.get({ plain: true }),   // veritabanı kaydındaki bütün alanlar
        expiresOn,
        daysLeft: Math.max(0, daysLeft),
        sizeMb: ((hw.size || 0) / 1024 / 1024).toFixed(1)
    };
}

// ---------------- SİLME ----------------
function deleteVideo(fileName) {
    return fs.promises.rm(videoPath(fileName), { force: true })   // force: dosya zaten yoksa hata verme
        .catch(err => console.error('Video silinemedi:', fileName, err.message));
}

// Şarta uyan videoları hem diskten hem veritabanından siler, kaç tane sildiğini döner
async function deleteHomeworks(where) {
    const homeworks = await Homework.findAll({ where });
    for (const hw of homeworks) {
        await deleteVideo(hw.fileName);
        await hw.destroy();
    }
    return homeworks.length;
}

module.exports = {
    config, videoDir, videoPath, uploadVideo, saveHomework, uploadOk, uploadFail,
    sendVideo, videoInfo, deleteVideo, deleteHomeworks
};
