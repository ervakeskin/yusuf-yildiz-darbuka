// ÖĞRENCİ PANELİ ROUTE'LARI  (/ogrenci/...)
// router.use ile bu dosyadaki TÜM route'lardan önce isAuth ve isStudent çalışır.
const express = require('express');
const router = express.Router();
const isAuth = require('../middlewares/is-auth');
const isStudent = require('../middlewares/is-student');
const student = require('../controllers/student');
const homework = require('../controllers/homework');

router.use(isAuth, isStudent);

router.get('/', student.dashboard);
router.get('/ders-talebi', student.get_request);
router.post('/ders-talebi', student.post_request);
router.get('/profil', student.get_profile);
router.post('/profil', student.post_profile);

// Ödevler: eğitmenin verdiği ödevler ve her şarkı için video teslimi
router.get('/odevler', homework.list);
router.get('/odevler/:aid/yukle', homework.get_upload);
router.post('/odevler/:aid/yukle', homework.post_upload);              // disk: multer
router.post('/odevler/:aid/yukleme-izni', homework.post_upload_url);   // bulut: imzalı adres al
router.post('/odevler/:aid/tamamla', homework.post_upload_done);       // bulut: yükleme bitti
router.post('/odevler/yorum', homework.post_comment);                 // genel yorum
// Teslim edilen video (sahiplik kontrolüyle) ve silme
router.get('/odevler/teslim/:id/video', homework.video);
router.post('/odevler/teslim/:id/delete', homework.post_delete);

module.exports = router;
