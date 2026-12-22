// ADMIN - DUYURU/HABER YÖNETİMİ
// url (slug) alanı boş bırakılırsa models/announcement.js'deki hook başlıktan üretir.
const { Announcement } = require('../../models');
const { deleteImage } = require('../../helpers/image-upload');
const formErrors = require('../../helpers/form-errors');

// Formdan alınacak alanlar
function readForm(body) {
    return {
        title: body.title,
        url: body.url,
        summary: body.summary,
        content: body.content,      // CKEditor'den gelen HTML
        isHome: body.isHome === 'on'
    };
}

exports.list = async (req, res) => {   // GET /admin/announcements
    const announcements = await Announcement.findAll({ order: [['createdAt', 'DESC']] });
    res.render('admin/announcement-list', { title: 'Duyuru Yönetimi', announcements });
};

exports.get_create = (req, res) => {   // GET /admin/announcements/create
    res.render('admin/announcement-form', { title: 'Duyuru Ekle', announcement: { isHome: true }, errors: [] });
};

exports.post_create = async (req, res) => {   // POST /admin/announcements/create
    const announcement = readForm(req.body);
    if (req.file) announcement.image = '/uploads/' + req.file.filename;
    try {
        await Announcement.create(announcement);
    } catch (err) {
        deleteImage(announcement.image);   // kayıt olmadıysa resim de kalmasın
        delete announcement.image;
        return res.status(422).render('admin/announcement-form', { title: 'Duyuru Ekle', announcement, errors: formErrors(err) });
    }
    req.session.message = { text: 'Duyuru eklendi.', class: 'success' };
    res.redirect('/admin/announcements');
};

exports.get_edit = async (req, res) => {   // GET /admin/announcements/:id
    const announcement = await Announcement.findByPk(req.params.id);
    if (!announcement) return res.redirect('/admin/announcements');
    res.render('admin/announcement-form', { title: 'Duyuru Düzenle', announcement, errors: [] });
};

exports.post_edit = async (req, res) => {   // POST /admin/announcements/:id
    const announcement = await Announcement.findByPk(req.params.id);
    if (!announcement) return res.redirect('/admin/announcements');

    const data = readForm(req.body);
    const oldImage = announcement.image;
    if (req.body.removeImage === 'on') data.image = null;          // "resmi kaldır" işaretliyse
    if (req.file) data.image = '/uploads/' + req.file.filename;    // yeni resim seçildiyse
    try {
        await announcement.update(data);
    } catch (err) {
        return res.status(422).render('admin/announcement-form', {
            title: 'Duyuru Düzenle', announcement: { ...readForm(req.body), id: req.params.id }, errors: formErrors(err)
        });
    }
    if (announcement.image !== oldImage) deleteImage(oldImage);
    req.session.message = { text: 'Duyuru güncellendi.', class: 'success' };
    res.redirect('/admin/announcements');
};

exports.post_delete = async (req, res) => {   // POST /admin/announcements/:id/delete
    const announcement = await Announcement.findByPk(req.params.id);
    if (announcement) {
        await announcement.destroy();
        deleteImage(announcement.image);
    }
    req.session.message = { text: 'Duyuru silindi.', class: 'warning' };
    res.redirect('/admin/announcements');
};
