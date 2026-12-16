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
    maxMb: Number(process.env.ODEV_MAX_MB) || 2048                // tek video en fazla (varsayılan 2 GB)
};
const driver = require(`./storage/${config.driver}`);

// 1) multer videoyu önce GEÇİCİ klasöre yazar (storage/tmp)
const tmpDir = path.join(__dirname, '..', 'storage', 'tmp');
fs.mkdirSync(tmpDir, { recursive: true });
// Sıkıştırma çalışma klasörü: buluttan indirilen videolar ve ffmpeg çıktısı (temizlik buraya dokunmaz)
const workDir = path.join(__dirname, '..', 'storage', 'islem');
fs.mkdirSync(workDir, { recursive: true });

const allowed = ['.mp4', '.webm', '.mov', '.m4v', '.3gp', '.mkv'];

// Güvenli dosya adı: kullanıcı id + zaman + rastgele sayı + izinli uzantı (öğrencinin dosya adı kullanılmaz)
function makeName(userId, originalName) {
    const ext = path.extname(originalName || '').toLowerCase();
    return `${userId}-${Date.now()}-${Math.round(Math.random() * 1e6)}${allowed.includes(ext) ? ext : '.mp4'}`;
}
const isAllowed = (originalName, mimeType) =>
    allowed.includes(path.extname(originalName || '').toLowerCase()) && String(mimeType || '').startsWith('video/');

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, tmpDir),
    // Dosya adı öğrenciden alınmaz (güvenlik): kullanıcı id + zaman + rastgele sayı
    filename: (req, file, cb) => cb(null, makeName(req.session.userId, file.originalname))
});

function fileFilter(req, file, cb) {
    if (isAllowed(file.originalname, file.mimetype)) return cb(null, true);
    const err = new Error('Sadece video dosyası yükleyebilirsiniz (MP4, MOV, WEBM, M4V, 3GP, MKV).');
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
    workDir,
    driver,
    makeName,
    isAllowed,
    uploadVideo,
    // Bulut sürücüsünde tarayıcı doğrudan buluta yükler (büyük videolar sunucudan geçmez)
    directUpload: !!driver.directUpload,
    createUploadUrl: (name, mimeType) => driver.createUploadUrl(name, mimeType),
    statVideo: name => driver.stat(name),
    // Sıkıştırma: videoyu işlenebilir bir yola getir / sıkıştırılmış dosyayı depoya koy
    fetchToTemp: name => driver.fetchToTemp(name, workDir),
    putFile: (filePath, name, mimeType) => driver.save(filePath, name, mimeType),
    // 2) Geçici dosyayı kalıcı depoya (disk veya bulut) aktarır
    saveVideo: file => driver.save(file.path, file.filename, file.mimetype),
    // multer hatasını kullanıcıya gösterilecek metne çevirir (hata yoksa null)
    uploadError: err => !err ? null
        : err.code === 'LIMIT_FILE_SIZE' ? `Video en fazla ${config.maxMb} MB olabilir.`
        : err.code === 'INVALID_VIDEO' ? err.message : 'Video yüklenemedi.',
    // Doğrulama hatasında geçici dosyayı atar
    discardTemp: file => file && fs.promises.unlink(file.path).catch(() => {}),
    // Videoyu tarayıcıya gönderir (yetki kontrolü ÇAĞIRAN controller'da yapılmış olmalı)
    serveVideo: (res, hw, next) => driver.serve(res, hw.fileName, hw.mimeType, next),
    deleteVideo: name => name && driver.remove(name).catch(err => console.error('Video silinemedi:', name, err.message)),
    listStored: () => driver.list()
};
