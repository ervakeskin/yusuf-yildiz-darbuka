// DUYURU-HABER MODÜLÜ (ziyaretçi tarafı)
const { Announcement } = require('../models');

const PAGE_SIZE = 6;

// /duyurular?page=2  -> sayfalı liste
exports.list = async (req, res, next) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const { rows, count } = await Announcement.findAndCountAll({
            order: [['createdAt', 'DESC']],
            limit: PAGE_SIZE,
            offset: (page - 1) * PAGE_SIZE
        });
        res.render('announcements/list', {
            title: 'Duyurular & Haberler',
            announcements: rows,
            currentPage: page,
            totalPages: Math.max(Math.ceil(count / PAGE_SIZE), 1)
        });
    } catch (err) {
        next(err);
    }
};

// /duyurular/:slug  -> SLUG ile detay. id yerine url sütununda arama yapılır.
exports.detail = async (req, res, next) => {
    try {
        const announcement = await Announcement.findOne({ where: { url: req.params.slug } });
        if (!announcement) {
            return res.status(404).render('error/404', { title: 'Duyuru Bulunamadı' });
        }
        const others = await Announcement.findAll({
            order: [['createdAt', 'DESC']],
            limit: 4
        });
        res.render('announcements/detail', {
            title: announcement.title,
            announcement,
            others: others.filter(a => a.id !== announcement.id).slice(0, 3)
        });
    } catch (err) {
        next(err);
    }
};
