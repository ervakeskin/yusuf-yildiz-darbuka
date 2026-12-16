// BULUTA DOĞRUDAN YÜKLEME (S3/R2) – öğrenci ve eğitmen yüklemelerinin ortak iki adımı
// 1) izinVer: dosya kontrol edilir, 2 saat geçerli İMZALI yükleme adresi verilir.
//    Hangi dosya adının kime, ne için (scope) verildiği session'da tutulur.
// 2) tamamla: dosyanın gerçekten bulutta olduğu ve boyutu doğrulanır.
// scope örnekleri: "odev:5" (5 numaralı ödeve teslim), "ogrenci:3" (3 numaralı öğrenciye video)
const storage = require('./video-storage');

const MB = 1024 * 1024;
const VALID_MS = 2 * 60 * 60 * 1000;

async function createPermit(req, scope, meta) {
    const { originalName, mimeType } = req.body;
    const size = Number(req.body.size);
    if (!storage.directUpload) return { error: 'Doğrudan yükleme kapalı.' };
    if (!storage.isAllowed(originalName, mimeType)) return { error: 'Sadece video dosyası yükleyebilirsiniz (MP4, MOV, WEBM, M4V, 3GP, MKV).' };
    if (!size || size > storage.config.maxMb * MB) return { error: `Video en fazla ${storage.config.maxMb} MB olabilir.` };

    const name = storage.makeName(req.session.userId, originalName);
    const url = await storage.createUploadUrl(name, mimeType);
    // Yarım bırakılmış (2 saatten eski) izinler session'dan atılır
    const fresh = Object.entries(req.session.pendingUploads || {}).filter(([, p]) => Date.now() - p.at < VALID_MS);
    req.session.pendingUploads = { ...Object.fromEntries(fresh), [name]: { scope, meta, originalName, mimeType, at: Date.now() } };
    return { url, name };
}

async function finishUpload(req, scope) {
    const name = req.body.name;
    const pending = Object.hasOwn(req.session.pendingUploads || {}, name) && req.session.pendingUploads[name];
    if (!pending || pending.scope !== scope) return { error: 'Yükleme bulunamadı.' };
    const stored = await storage.statVideo(name);
    if (!stored || stored.size > storage.config.maxMb * MB) {
        await storage.deleteVideo(name);
        return { error: 'Video doğrulanamadı, tekrar yükleyin.' };
    }
    delete req.session.pendingUploads[name];
    return { meta: pending.meta, file: { fileName: name, originalName: pending.originalName, mimeType: pending.mimeType, size: stored.size } };
}

module.exports = { createPermit, finishUpload };
