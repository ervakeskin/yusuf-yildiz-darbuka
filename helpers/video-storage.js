// ÖDEV VİDEOSU DEPOLAMA
// - Videolar public KLASÖRÜNDE DEĞİL, storage/odevler klasöründe saklanır.
//   Böylece kimse /uploads/... gibi bir adresle doğrudan videoya ulaşamaz;
//   video sadece yetki kontrolü yapan controller üzerinden (res.sendFile) izlenir.
// - Saklama süresi, dosya boyutu ve öğrenci başına limit .env'den okunur.
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const videoDir = path.join(__dirname, '..', 'storage', 'odevler');
fs.mkdirSync(videoDir, { recursive: true });

const config = {
    retentionDays: Number(process.env.ODEV_SAKLAMA_GUN) || 30,   // kaç gün saklanır
    maxMb: Number(process.env.ODEV_MAX_MB) || 200,               // tek video en fazla
    perStudent: Number(process.env.ODEV_OGRENCI_LIMIT) || 5      // öğrenci başına aktif ödev
};

const allowed = ['.mp4', '.webm', '.mov', '.m4v'];

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, videoDir),
    // Dosya adı öğrenciden alınmaz (güvenlik): kullanıcı id + zaman + rastgele sayı
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${req.session.userId}-${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    }
});

function fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext) && file.mimetype.startsWith('video/')) return cb(null, true);
    const err = new Error('Sadece MP4, WEBM, MOV veya M4V video yükleyebilirsiniz.');
    err.code = 'INVALID_VIDEO';
    cb(err);
}

const uploadVideo = multer({
    storage, fileFilter,
    limits: { fileSize: config.maxMb * 1024 * 1024, files: 1 }
}).single('video');

const fullPath = fileName => path.join(videoDir, path.basename(fileName));

function deleteVideo(fileName) {
    if (fileName) fs.unlink(fullPath(fileName), () => {});
}

module.exports = { videoDir, config, uploadVideo, fullPath, deleteVideo };
