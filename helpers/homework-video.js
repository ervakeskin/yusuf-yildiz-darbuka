// ÖDEV VİDEOLARININ ORTAK İŞLERİ
// Öğrencinin (controllers/homework.js) ve eğitmenin (controllers/admin/student.js) gönderdiği
// videolar aynı tabloda durur (homeworks), bu yüzden kaydetme / silme / gösterme kodu ortaktır.
const { Homework } = require('../models');
const storage = require('./video-storage');
const subscription = require('./subscription');
const compress = require('./video-compress');

// Sayfalarda gösterilen sınırlar (en fazla MB, saklama günleri)
const pageConfig = { ...storage.config, ...subscription.config };

// Kaydı sayfada gösterilecek hale getirir: silinme tarihi, kalan gün ve MB olarak boyut eklenir
function videoInfo(hw, student) {
    const expiresOn = subscription.homeworkExpiry(hw, student);
    const daysLeft = Math.ceil((expiresOn - new Date()) / subscription.DAY);
    return {
        ...hw.get({ plain: true }),
        expiresOn,
        daysLeft: Math.max(0, daysLeft),
        sizeMb: ((hw.size || 0) / 1024 / 1024).toFixed(1)
    };
}

// Depoya konmuş videonun kaydını oluşturur ve sıkıştırma sırasına ekler.
// info: kime ait, başlık, not...   file: multer'ın verdiği dosya bilgileri
async function saveHomework(info, file) {
    const hw = await Homework.create({
        ...info,
        fileName: file.filename, originalName: file.originalname, mimeType: file.mimetype, size: file.size,
        expiresAt: subscription.addDays(new Date(), subscription.config.maxDays)
    });
    compress.enqueue(hw.id);
}

// Formla gelen videoyu kabul eder ya da reddeder.
// error: controller'ın form kontrolünden gelen hata, backUrl: hata olursa, doneUrl: başarılıysa gidilecek sayfa
async function receiveVideo(req, res, { info, error, backUrl, doneUrl, message }) {
    const problem = req.uploadError || error || (!req.file && 'Lütfen bir video dosyası seçin.');
    if (problem) {
        storage.discardTemp(req.file);
        return uploadReply(req, res, backUrl, problem);
    }
    await storage.saveVideo(req.file);      // geçici klasörden kalıcı depoya
    await saveHomework(info, req.file);
    req.session.message = { text: message, class: 'success' };
    uploadReply(req, res, doneUrl);
}

// Yükleme formu JavaScript ile gönderilir (public/js/video-upload.js) ve JSON cevap bekler.
// JavaScript kapalıysa normal form gibi yönlendirme yapılır.
function uploadReply(req, res, url, error, status = 422) {
    if (req.xhr) return error ? res.status(status).json({ error }) : res.json({ redirect: url });
    if (error) req.session.message = { text: error, class: 'danger' };
    res.redirect(url);
}

// Şarta uyan videoları hem depodan hem veritabanından siler, kaç tane sildiğini döner
async function deleteHomeworks(where) {
    const list = await Homework.findAll({ where });
    for (const hw of list) {
        await storage.deleteVideo(hw.fileName);
        await hw.destroy();
    }
    return list.length;
}

module.exports = { pageConfig, videoInfo, saveHomework, receiveVideo, uploadReply, deleteHomeworks };
