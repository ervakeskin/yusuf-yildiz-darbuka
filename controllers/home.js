// ZİYARETÇİ SAYFALARI: ana sayfa, eğitmen, online eğitim
const { Slider, Announcement, Review } = require('../models');
const site = require('../helpers/site-info');   // sosyal medya linkleri, popüler videolar (sabit bilgiler)

// ANA SAYFA
// SLIDER VERİSİ BURADAN GİDER: veritabanından aktif slider'lar sırayla çekilir ve res.render ile
// index.ejs'e "sliders" adıyla gönderilir. views/partials/slider.ejs bu diziyi forEach ile döner.
exports.index = async (req, res) => {   // GET /
    // Promise.all: üç sorgu aynı anda başlar, hepsi bitince devam edilir (sırayla beklemekten hızlıdır)
    const [sliders, announcements, reviews] = await Promise.all([
        Slider.findAll({ where: { isActive: true }, order: [['order', 'ASC']] }),
        Announcement.findAll({ where: { isHome: true }, order: [['createdAt', 'DESC']], limit: 3 }),
        Review.findAll({ where: { status: 'Yayında' }, order: [['createdAt', 'DESC']], limit: 3 })
    ]);
    res.render('index', { title: 'Ana Sayfa', sliders, announcements, reviews, site });
};

exports.about = (req, res) => res.render('about', { title: 'Eğitmen: Yusuf Yıldız', site });   // GET /egitmen

exports.education = (req, res) => res.render('education', { title: 'Online Darbuka Eğitimi', site });   // GET /online-egitim
