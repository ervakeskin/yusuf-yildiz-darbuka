// BULUTA DOĞRUDAN YÜKLEME (isteğe bağlı, sadece .env'de STORAGE_DRIVER=s3 ise kullanılır)
// Büyük video bizim sunucudan geçmesin diye tarayıcı dosyayı doğrudan buluta gönderir:
//   1) permit : sunucu kontrol eder, 2 saat geçerli İMZALI yükleme adresi verir
//   2) tarayıcı videoyu o adrese yükler (public/js/video-upload.js)
//   3) done   : sunucu videonun gerçekten bulutta olduğunu doğrular ve kaydeder
// Verilen izinler session'da tutulur; kimse başkasının videosunu kendi adına kaydedemez.
const storage = require('../helpers/video-storage');
const { saveHomework } = require('../helpers/homework-video');
const homework = require('./homework');
const student = require('./admin/student');

const tooBig = size => size > storage.config.maxMb * 1024 * 1024;

async function permit(req, res, { info, error, message }) {
    const { originalName, mimeType } = req.body;
    const size = Number(req.body.size);
    const problem = (!storage.config.directUpload && 'Doğrudan yükleme kapalı.') || error
        || (!storage.isVideo(originalName, mimeType) && storage.INVALID_TYPE)
        || ((!size || tooBig(size)) && storage.TOO_BIG);
    if (problem) return res.status(422).json({ error: problem });

    const name = storage.makeName(req.session.userId, originalName);
    const url = await storage.driver.createUploadUrl(name, mimeType);
    req.session.pendingUploads = { ...req.session.pendingUploads, [name]: { info, message, originalName, mimeType } };
    res.json({ url, name });
}

// belongsHere: izin bu ödev / bu öğrenci için mi verilmişti?
async function done(req, res, belongsHere, doneUrl) {
    const { name } = req.body;
    const pending = (req.session.pendingUploads || {})[name];
    if (!pending || !pending.info || !belongsHere(pending.info)) return res.status(422).json({ error: 'Yükleme bulunamadı.' });

    const stored = await storage.driver.stat(name);   // tarayıcının sözüne değil buluta bakılır
    if (!stored || tooBig(stored.size)) {
        await storage.deleteVideo(name);
        return res.status(422).json({ error: 'Video doğrulanamadı, tekrar yükleyin.' });
    }
    delete req.session.pendingUploads[name];
    await saveHomework(pending.info, { filename: name, originalname: pending.originalName, mimetype: pending.mimeType, size: stored.size });
    req.session.message = { text: pending.message, class: 'success' };
    res.json({ redirect: doneUrl });
}

// Öğrencinin ödev videosu (routes/student.js)
exports.student_permit = (req, res) => permit(req, res, homework.readForm(req));
exports.student_done = (req, res) => done(req, res, info => info.assignmentId === req.assignment.id, '/ogrenci/odevler');

// Eğitmenin öğrenciye gönderdiği video (routes/admin.js)
exports.teacher_permit = (req, res) => permit(req, res, student.readForm(req));
exports.teacher_done = (req, res) => done(req, res, info => info.sender === 'egitmen' && info.userId === req.student.id, `/admin/students/${req.student.id}`);
