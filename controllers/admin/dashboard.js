// ADMIN ANA SAYFA (istatistikler)
const { Op } = require('sequelize');
const {
    User, Announcement, GalleryImage, ContactMessage, LessonRequest, Visit, Slider, Homework, Review
} = require('../../models');

const ONE_DAY = 24 * 60 * 60 * 1000;
const dayText = daysAgo => new Date(Date.now() - daysAgo * ONE_DAY).toISOString().slice(0, 10);   // '2026-12-23'

exports.index = async (req, res) => {   // GET /admin
    // Grafik: son 7 günün ziyaretçi sayısı (o gün kayıt yoksa 0)
    const chart = [];
    for (let i = 6; i >= 0; i--) {
        const visit = await Visit.findOne({ where: { date: dayText(i) } });
        chart.push({ date: dayText(i).slice(5), count: visit ? visit.count : 0 });
    }

    res.render('admin/dashboard', {
        title: 'Yönetim Paneli', chart,
        stats: {
            users: await User.count(),
            announcements: await Announcement.count(),
            images: await GalleryImage.count(),
            sliders: await Slider.count(),
            unreadMessages: await ContactMessage.count({ where: { isRead: false } }),
            pendingRequests: await LessonRequest.count({ where: { status: 'Beklemede' } }),
            pendingHomeworks: await Homework.count({ where: { status: 'İnceleme bekliyor', sender: 'ogrenci' } }),
            pendingReviews: await Review.count({ where: { status: 'Bekliyor' } }),
            activeSubscribers: await User.count({ where: { subscriptionEnd: { [Op.gte]: dayText(0) } } })   // gte: bugün veya sonrası
        }
    });
};
