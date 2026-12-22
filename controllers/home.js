// ZİYARETÇİ SAYFALARI: ana sayfa, eğitmen, online eğitim
const { Slider, Announcement, Review } = require('../models');
const site = require('../helpers/site-info');   // sosyal medya linkleri, popüler videolar (sabit bilgiler)

// ANA SAYFA
// SLIDER VERİSİ BURADAN GİDER: veritabanından aktif slider'lar sırayla çekilir ve res.render ile
// index.ejs'e "sliders" adıyla gönderilir. views/partials/slider.ejs bu diziyi forEach ile döner.
exports.index = async (req, res) => {
    const sliders = await Slider.findAll({ where: { isActive: true }, order: [['order', 'ASC']] });
    const announcements = await Announcement.findAll({ where: { isHome: true }, order: [['createdAt', 'DESC']], limit: 3 });
    const reviews = await Review.findAll({ where: { status: 'Yayında' }, order: [['createdAt', 'DESC']], limit: 3 });
    res.render('index', { title: 'Ana Sayfa', sliders, announcements, reviews, site });
};

exports.about = (req, res) => res.render('about', { title: 'Eğitmen: Yusuf Yıldız', site });

exports.education = (req, res) => res.render('education', { title: 'Online Darbuka Eğitimi', site });
