// ADMIN ANA SAYFA (istatistikler)
const { Op } = require('sequelize');
const today = () => new Date().toISOString().slice(0, 10);
const {
    User, Announcement, GalleryImage, ContactMessage, LessonRequest, Visit, Slider, Homework, Review
} = require('../../models');

exports.index = async (req, res, next) => {
    try {
        // Son 7 günün ziyaretçi sayıları (grafik için)
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
            days.push(d);
        }
        const visits = await Visit.findAll({ where: { date: { [Op.in]: days } } });
        const chart = days.map(d => {
            const v = visits.find(x => x.date === d);
            return { date: d.slice(5), count: v ? v.count : 0 };
        });

        res.render('admin/dashboard', {
            title: 'Yönetim Paneli',
            stats: {
                users: await User.count(),
                announcements: await Announcement.count(),
                images: await GalleryImage.count(),
                sliders: await Slider.count(),
                unreadMessages: await ContactMessage.count({ where: { isRead: false } }),
                pendingRequests: await LessonRequest.count({ where: { status: 'Beklemede' } }),
                pendingHomeworks: await Homework.count({ where: { status: 'İnceleme bekliyor', sender: 'ogrenci' } }),
                pendingReviews: await Review.count({ where: { status: 'Bekliyor' } }),
                activeSubscribers: await User.count({ where: { subscriptionEnd: { [Op.gte]: today() } } })
            },
            chart
        });
    } catch (err) {
        next(err);
    }
};
