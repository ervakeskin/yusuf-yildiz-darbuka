// ADMIN - DUYURU/HABER YÖNETİMİ
// url (slug) alanı boş bırakılırsa models/announcement.js'deki hook başlıktan üretir.
const { Announcement } = require('../../models');
const { deleteImage } = require('../../helpers/image-upload');

const form = (body) => ({
    title: body.title,
    url: body.url,
    summary: body.summary,
    content: body.content,      // CKEditor'den gelen HTML
    isHome: body.isHome === 'on'
});

exports.list = async (req, res, next) => {
    try {
        const announcements = await Announcement.findAll({ order: [['createdAt', 'DESC']] });
        res.render('admin/announcement-list', { title: 'Duyuru Yönetimi', announcements });
    } catch (err) { next(err); }
};

exports.get_create = (req, res) => {
    res.render('admin/announcement-form', { title: 'Duyuru Ekle', announcement: { isHome: true }, errors: [] });
};

exports.post_create = async (req, res, next) => {
    const data = form(req.body);
    try {
        if (req.file) data.image = '/uploads/' + req.file.filename;
        await Announcement.create(data);
        req.session.message = { text: 'Duyuru eklendi.', class: 'success' };
        res.redirect('/admin/announcements');
    } catch (err) {
        if (req.file) deleteImage('/uploads/' + req.file.filename);
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('admin/announcement-form', { title: 'Duyuru Ekle', announcement: data, errors: err.errors.map(e => e.message) });
        }
        next(err);
    }
};

exports.get_edit = async (req, res, next) => {
    try {
        const announcement = await Announcement.findByPk(req.params.id);
        if (!announcement) return res.redirect('/admin/announcements');
        res.render('admin/announcement-form', { title: 'Duyuru Düzenle', announcement, errors: [] });
    } catch (err) { next(err); }
};

exports.post_edit = async (req, res, next) => {
    try {
        const announcement = await Announcement.findByPk(req.params.id);
        if (!announcement) return res.redirect('/admin/announcements');
        const oldImage = announcement.image;
        announcement.set(form(req.body));
        if (req.file) announcement.image = '/uploads/' + req.file.filename;
        if (req.body.removeImage === 'on' && !req.file) announcement.image = null;
        await announcement.save();
        if (announcement.image !== oldImage) deleteImage(oldImage);
        req.session.message = { text: 'Duyuru güncellendi.', class: 'success' };
        res.redirect('/admin/announcements');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            const announcement = { ...form(req.body), id: req.params.id };
            return res.status(422).render('admin/announcement-form', { title: 'Duyuru Düzenle', announcement, errors: err.errors.map(e => e.message) });
        }
        next(err);
    }
};

exports.post_delete = async (req, res, next) => {
    try {
        const announcement = await Announcement.findByPk(req.params.id);
        if (announcement) {
            await announcement.destroy();
            deleteImage(announcement.image);
        }
        req.session.message = { text: 'Duyuru silindi.', class: 'warning' };
        res.redirect('/admin/announcements');
    } catch (err) { next(err); }
};
