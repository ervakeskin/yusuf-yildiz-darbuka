// ÖDEV VİDEOSU DEPOLAMA – tek giriş noktası
// Controller'lar videonun NEREDE durduğunu bilmez; sadece bu dosyadaki fonksiyonları çağırır.
// Depolama yeri .env'deki STORAGE_DRIVER ile seçilir:
//   local -> sunucu diski (storage/odevler)            helpers/storage/local.js
//   s3    -> Cloudflare R2 / Amazon S3 / B2 (bulut)      helpers/storage/s3.js
// Böylece yayında onlarca öğrenci olduğunda kod değişmeden buluta geçilir.
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const config = {
    driver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
    maxMb: Number(process.env.ODEV_MAX_MB) || 200,               // tek video en fazla
    perStudent: Number(process.env.ODEV_OGRENCI_LIMIT) || 5      // öğrenci başına aktif ödev
};
const driver = require(`./storage/${config.driver}`);

// 1) multer videoyu önce GEÇİCİ klasöre yazar (storage/tmp)
const tmpDir = path.join(__dirname, '..', 'storage', 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });

const allowed = ['.mp4', '.webm', '.mov', '.m4v'];

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, tmpDir),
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

module.exports = {
    config,
    tmpDir,
    uploadVideo,
    // 2) Geçici dosyayı kalıcı depoya (disk veya bulut) aktarır
    saveVideo: file => driver.save(file.path, file.filename, file.mimetype),
    // Doğrulama hatasında geçici dosyayı atar
    discardTemp: file => file && fs.promises.unlink(file.path).catch(() => {}),
    // Videoyu tarayıcıya gönderir (yetki kontrolü ÇAĞIRAN controller'da yapılmış olmalı)
    serveVideo: (res, hw, next) => driver.serve(res, hw.fileName, hw.mimeType, next),
    deleteVideo: name => name && driver.remove(name).catch(err => console.error('Video silinemedi:', name, err.message)),
    listStored: () => driver.list()
};
