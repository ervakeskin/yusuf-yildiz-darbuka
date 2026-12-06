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

// Ödev videoları (video kendisi /:id/video adresinden, sahiplik kontrolüyle gelir)
router.get('/odevler', homework.list);
router.get('/odevler/yeni', homework.get_create);
router.post('/odevler/yeni', homework.post_create);
router.get('/odevler/:id/video', homework.video);
router.post('/odevler/:id/delete', homework.post_delete);

module.exports = router;
