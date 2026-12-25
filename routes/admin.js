// ADMIN PANELİ ROUTE'LARI  (/admin/...)
// 1) isAuth  -> giriş yapılmamışsa login'e gönderir
// 2) isAdmin -> rolü admin değilse 403 verir
// Bu iki middleware router.use ile eklendiği için aşağıdaki HER route korunur.
const express = require('express');
const router = express.Router();
const isAuth = require('../middlewares/is-auth');
const isAdmin = require('../middlewares/is-admin');
const { upload } = require('../helpers/image-upload');

const dashboard = require('../controllers/admin/dashboard');
const slider = require('../controllers/admin/slider');
const announcement = require('../controllers/admin/announcement');
const gallery = require('../controllers/admin/gallery');
const material = require('../controllers/admin/material');
const user = require('../controllers/admin/user');
const message = require('../controllers/admin/message');
const request = require('../controllers/admin/request');
const homework = require('../controllers/admin/homework');
const lead = require('../controllers/admin/lead');
const assignment = require('../controllers/admin/assignment');
const student = require('../controllers/admin/student');
const review = require('../controllers/admin/review');
const setting = require('../controllers/admin/setting');
const { uploadVideo } = require('../helpers/video');

router.use(isAuth, isAdmin, setting.loadMenu);   // loadMenu: sol menüdeki açık bölümler

router.get('/', dashboard.index);

// Ayarlar: menüde hangi bölümler görünsün
router.get('/settings', setting.get_settings);
router.post('/settings', setting.post_settings);

// Slider (upload.single('image') -> formdaki name="image" dosyasını req.file'a koyar)
router.get('/sliders', slider.list);
router.get('/sliders/create', slider.get_create);
router.post('/sliders/create', upload.single('image'), slider.post_create);
router.get('/sliders/:id', slider.get_edit);
router.post('/sliders/:id', upload.single('image'), slider.post_edit);
router.post('/sliders/:id/delete', slider.post_delete);

// Duyurular
router.get('/announcements', announcement.list);
router.get('/announcements/create', announcement.get_create);
router.post('/announcements/create', upload.single('image'), announcement.post_create);
router.get('/announcements/:id', announcement.get_edit);
router.post('/announcements/:id', upload.single('image'), announcement.post_edit);
router.post('/announcements/:id/delete', announcement.post_delete);

// Galeri (upload.array -> birden fazla dosya, req.files)
router.get('/gallery', gallery.list);
router.post('/gallery/albums', gallery.post_album_create);
router.post('/gallery/albums/:id', gallery.post_album_edit);
router.post('/gallery/albums/:id/delete', gallery.post_album_delete);
router.post('/gallery/albums/:id/images', upload.array('images', 10), gallery.post_images_upload);
router.post('/gallery/images/:id/delete', gallery.post_image_delete);

// Öğrenci materyalleri
router.get('/materials', material.list);
router.get('/materials/create', material.get_create);
router.post('/materials/create', material.post_create);
router.get('/materials/:id', material.get_edit);
router.post('/materials/:id', material.post_edit);
router.post('/materials/:id/delete', material.post_delete);

// Kullanıcılar ve roller
router.get('/users', user.list);
router.get('/users/create', user.get_create);      // öğrenci hesabını eğitmen açar
router.post('/users/create', user.post_create);
router.get('/users/:id', user.get_edit);
router.post('/users/:id', user.post_edit);
router.post('/users/:id/delete', user.post_delete);
router.get('/roles', user.roles);

// İlgilenenler (iletişim formunu dolduranlar ve öğrenciler tek listede)
router.get('/leads', lead.list);

// İletişim mesajları
router.get('/messages', message.list);
router.get('/messages/:id', message.detail);
router.post('/messages/:id/delete', message.post_delete);

// Ders talepleri
router.get('/requests', request.list);
router.post('/requests/:id/status', request.post_status);

// Öğrenci yorumları (referans): yayınla / gizle / sil
router.get('/reviews', review.list);
router.post('/reviews/:id/status', review.post_status);
router.post('/reviews/:id/delete', review.post_delete);

// Öğrenci klasörleri: eğitmenle öğrencinin sohbeti (videolar ve mesajlar)
router.get('/students', student.list);
router.get('/students/:id', student.findStudent, student.panel);
router.post('/students/:id/video', student.findStudent, uploadVideo, student.post_video);
router.post('/students/:id/video-iste', student.findStudent, student.post_ask_video);   // hazır hatırlatma
router.post('/students/:id/comments', student.findStudent, student.post_comment);
router.post('/students/:id/comments/:cid/delete', student.post_comment_delete);

// Ödev verme (şarkı listesi, hedef öğrenciler) ve teslimler
router.get('/assignments', assignment.list);
router.get('/assignments/create', assignment.get_create);
router.post('/assignments/create', assignment.post_create);
router.get('/assignments/:id', assignment.detail);
router.get('/assignments/:id/edit', assignment.get_edit);
router.post('/assignments/:id/edit', assignment.post_edit);
router.post('/assignments/:id/delete', assignment.post_delete);

// Teslim edilen videolar
router.get('/homeworks', (req, res) => res.redirect('/admin/students'));   // eski adres
router.get('/homeworks/:id', homework.findHomework, homework.detail);
router.get('/homeworks/:id/video', homework.findHomework, homework.video);
router.post('/homeworks/:id/delete', homework.findHomework, homework.post_delete);

module.exports = router;
