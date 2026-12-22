// ÖĞRENCİ PANELİ ROUTE'LARI  (/ogrenci/...)
// router.use ile bu dosyadaki TÜM route'lardan önce isAuth ve isStudent çalışır.
const express = require('express');
const router = express.Router();
const isAuth = require('../middlewares/is-auth');
const isStudent = require('../middlewares/is-student');
const student = require('../controllers/student');
const homework = require('../controllers/homework');
const cloud = require('../controllers/cloud-upload');
const { checkAssignment, checkSubscription } = require('../middlewares/can-upload');
const { uploadVideo } = require('../helpers/video-storage');

router.use(isAuth, isStudent);

router.get('/', student.dashboard);
router.get('/ders-talebi', student.get_request);
router.post('/ders-talebi', student.post_request);
router.get('/profil', student.get_profile);
router.post('/profil', student.post_profile);

// Ödevler: eğitmenin verdiği ödevler ve her şarkı için video teslimi
router.get('/odevler', homework.list);
router.post('/odevler/yorum', homework.post_comment);   // genel yorum

// Video yükleme, soldan sağa sırayla çalışır:
// ödev bana açık mı -> aboneliğim aktif mi -> videoyu al (multer) -> kaydet
router.get('/odevler/:aid/yukle', checkAssignment, homework.get_upload);
router.post('/odevler/:aid/yukle', checkAssignment, checkSubscription, uploadVideo, homework.post_upload);
// Sadece bulut deposu kullanılırsa (STORAGE_DRIVER=s3)
router.post('/odevler/:aid/yukleme-izni', checkAssignment, checkSubscription, cloud.student_permit);
router.post('/odevler/:aid/tamamla', checkAssignment, cloud.student_done);

// Teslim edilen video (sahiplik kontrolüyle) ve silme
router.get('/odevler/teslim/:id/video', homework.video);
router.post('/odevler/teslim/:id/delete', homework.post_delete);

module.exports = router;
