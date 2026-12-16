// ZİYARETÇİ ROUTE'LARI (herkese açık)
// Route sadece "hangi adres hangi controller fonksiyonuna gider" bilgisini tutar.
const express = require('express');
const router = express.Router();

const home = require('../controllers/home');
const announcement = require('../controllers/announcement');
const gallery = require('../controllers/gallery');
const contact = require('../controllers/contact');
const review = require('../controllers/review');
const sitemap = require('../controllers/sitemap');

router.get('/', home.index);
router.get('/egitmen', home.about);
router.get('/hakkinda', (req, res) => res.redirect(301, '/egitmen')); // eski adres -> kalıcı yönlendirme
router.get('/online-egitim', home.education);

router.get('/duyurular', announcement.list);
router.get('/duyurular/:slug', announcement.detail);   // slug ile detay

router.get('/galeri', gallery.index);
router.get('/galeri/:slug', gallery.album);

router.get('/iletisim', contact.get_contact);
router.post('/iletisim', contact.post_contact);
router.post('/iletisim/unut', contact.post_forget);

// Öğrenci yorumları: liste ve öğrencilere gönderilen form linki
router.get('/yorumlar', review.list);
router.get('/yorum-yaz', review.get_create);
router.post('/yorum-yaz', review.post_create);

router.get('/sitemap.xml', sitemap.xml);
router.get('/site-haritasi', sitemap.html);

module.exports = router;
