// DUYURU-HABER MODÜLÜ (ziyaretçi tarafı)
const { Op } = require('sequelize');
const { Announcement } = require('../models');

const PAGE_SIZE = 6;   // bir sayfada kaç duyuru

// /duyurular?page=2 -> sayfalı liste
// 2. sayfa için: ilk 6 kaydı atla (offset), sonraki 6 kaydı al (limit)
exports.list = async (req, res) => {   // GET /duyurular
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const { rows, count } = await Announcement.findAndCountAll({
        order: [['createdAt', 'DESC']], limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE
    });
    res.render('announcements/list', {
        title: 'Duyurular & Haberler', announcements: rows,
        currentPage: page, totalPages: Math.ceil(count / PAGE_SIZE) || 1
    });
};

// /duyurular/:slug -> detay. Kayıt id ile değil, url (SLUG) sütunuyla bulunur.
exports.detail = async (req, res) => {
    const announcement = await Announcement.findOne({ where: { url: req.params.slug } });
    if (!announcement) return res.status(404).render('error/404', { title: 'Duyuru Bulunamadı' });

    const others = await Announcement.findAll({
        where: { id: { [Op.ne]: announcement.id } },   // ne: eşit değil (bu duyuru hariç)
        order: [['createdAt', 'DESC']], limit: 3
    });
    res.render('announcements/detail', { title: announcement.title, announcement, others });
};
