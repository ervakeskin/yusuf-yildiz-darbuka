// ZİYARETÇİ SAYFALARI: ana sayfa, hakkında, online eğitim
const { Slider, Announcement, Review } = require('../models');

// Sosyal medya istatistikleri ve popüler videolar (sabit tanıtım içeriği)
const site = require('../helpers/site-info');

// ANA SAYFA
// SLIDER VERİSİ BURADAN GİDER: veritabanından aktif slider'lar sıralı çekilir ve
// res.render ile index.ejs'e "sliders" adıyla gönderilir. index.ejs içindeki
// partials/slider.ejs bu diziyi forEach ile dönerek Bootstrap carousel'i oluşturur.
exports.index = async (req, res, next) => {
    try {
        const sliders = await Slider.findAll({
            where: { isActive: true },
            order: [['order', 'ASC']]
        });
        const announcements = await Announcement.findAll({
            where: { isHome: true },
            order: [['createdAt', 'DESC']],
            limit: 3
        });
        // Yöneticinin yayına aldığı son 3 öğrenci yorumu
        const reviews = await Review.findAll({ where: { status: 'Yayında' }, order: [['createdAt', 'DESC']], limit: 3 });
        res.render('index', { title: 'Ana Sayfa', sliders, announcements, reviews, site });
    } catch (err) {
        next(err);
    }
};

exports.about = (req, res) => {
    res.render('about', { title: 'Eğitmen: Yusuf Yıldız', site });
};

exports.education = (req, res) => {
    res.render('education', { title: 'Online Darbuka Eğitimi', site });
};
