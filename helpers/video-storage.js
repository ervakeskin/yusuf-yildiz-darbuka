// ÖDEV VİDEOSU DEPOLAMA
// Videolar public klasöründe DEĞİL, storage/odevler içinde durur; adresi bilen herkes açamaz.
// Controller'lar sadece buradaki fonksiyonları çağırır. Videonun nerede duracağını .env belirler:
//   STORAGE_DRIVER=local -> sunucunun diski (varsayılan)   helpers/storage/local.js
//   STORAGE_DRIVER=s3    -> bulut deposu (isteğe bağlı)     helpers/storage/s3.js
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const driver = process.env.STORAGE_DRIVER === 's3' ? require('./storage/s3') : require('./storage/local');
const config = {
    maxMb: Number(process.env.ODEV_MAX_MB) || 2048,   // tek video en fazla 2 GB
    directUpload: driver.directUpload                  // true: tarayıcı doğrudan buluta yükler
};

// storage/tmp: yüklenmekte olan videolar, storage/islem: sıkıştırılmakta olan videolar
const tmpDir = path.join(__dirname, '..', 'storage', 'tmp');
const workDir = path.join(__dirname, '..', 'storage', 'islem');
fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(workDir, { recursive: true });

const allowed = ['.mp4', '.webm', '.mov', '.m4v', '.3gp', '.mkv'];
const INVALID_TYPE = 'Sadece video dosyası yükleyebilirsiniz (MP4, MOV, WEBM, M4V, 3GP, MKV).';
const TOO_BIG = `Video en fazla ${config.maxMb} MB olabilir.`;
const extension = name => path.extname(name || '').toLowerCase();

// Uzantı ve dosya türü video mu?
const isVideo = (name, mimeType) => allowed.includes(extension(name)) && String(mimeType).startsWith('video/');
// Öğrencinin verdiği ad kullanılmaz: kullanıcı id + zaman + rastgele sayı
const makeName = (userId, name) => `${userId}-${Date.now()}-${Math.round(Math.random() * 1e6)}${extension(name)}`;

// multer videoyu önce geçici klasöre yazar
const upload = multer({
    storage: multer.diskStorage({
        destination: tmpDir,
        filename: (req, file, cb) => cb(null, makeName(req.session.userId, file.originalname))
    }),
    fileFilter: (req, file, cb) => isVideo(file.originalname, file.mimetype) ? cb(null, true) : cb(new Error(INVALID_TYPE)),
    limits: { fileSize: config.maxMb * 1024 * 1024 }
}).single('video');

// MIDDLEWARE: videoyu alır -> req.file. Hata olursa mesajı req.uploadError'a yazar, kararı controller verir.
function uploadVideo(req, res, next) {
    upload(req, res, err => {
        if (err) req.uploadError = err.code === 'LIMIT_FILE_SIZE' ? TOO_BIG : err.message === INVALID_TYPE ? INVALID_TYPE : 'Video yüklenemedi.';
        next();
    });
}

module.exports = {
    driver, config, tmpDir, workDir, uploadVideo, isVideo, makeName, INVALID_TYPE, TOO_BIG,
    // Geçici dosyayı kalıcı depoya taşır
    saveVideo: file => driver.save(file.path, file.filename, file.mimetype),
    // Videoyu tarayıcıya gönderir. Yetki kontrolü ÖNCE controller'da yapılmış olmalı!
    serveVideo: (res, hw, next) => driver.serve(res, hw.fileName, hw.mimeType, next),
    deleteVideo: name => driver.remove(name).catch(err => console.error('Video silinemedi:', name, err.message)),
    // Kabul edilmeyen videonun geçici dosyasını siler
    discardTemp: file => file && fs.unlink(file.path, () => {})
};
