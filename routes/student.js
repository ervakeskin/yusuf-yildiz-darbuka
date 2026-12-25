// ÖĞRENCİ PANELİ ROUTE'LARI  (/ogrenci/...)
// router.use ile bu dosyadaki TÜM route'lardan önce isAuth ve isStudent çalışır.
const express = require('express');
const router = express.Router();
const isAuth = require('../middlewares/is-auth');
const isStudent = require('../middlewares/is-student');
const student = require('../controllers/student');
const homework = require('../controllers/homework');
const { checkAssignment, checkSubscription } = require('../middlewares/can-upload');
const { uploadVideo } = require('../helpers/video');

router.use(isAuth, isStudent);

router.get('/', student.dashboard);
router.get('/ders-talebi', student.get_request);
router.post('/ders-talebi', student.post_request);
router.get('/profil', student.get_profile);
router.post('/profil', student.post_profile);

// Eğitmenle sohbet: mesaj ve video. Aboneliği biten öğrenci video gönderemez ama yazabilir.
router.get('/sohbet', homework.chat);
router.post('/sohbet/mesaj', homework.post_message);
router.post('/sohbet/video', checkSubscription, uploadVideo, homework.post_video);

// Ödevler: eğitmenin verdiği ödevler ve her şarkı için video teslimi
router.get('/odevler', homework.list);

// Video yükleme, soldan sağa sırayla çalışır:
// ödev bana açık mı -> aboneliğim aktif mi -> videoyu al (multer) -> kaydet
router.get('/odevler/:aid/yukle', checkAssignment, homework.get_upload);
router.post('/odevler/:aid/yukle', checkAssignment, checkSubscription, uploadVideo, homework.post_upload);

// Sohbetteki ya da ödevdeki video (sahiplik kontrolüyle) ve silme
router.get('/odevler/teslim/:id/video', homework.video);
router.post('/odevler/teslim/:id/delete', homework.post_delete);

module.exports = router;
