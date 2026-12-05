// ADMIN - GALERİ YÖNETİMİ (albüm ekle/sil, albüme çoklu resim yükle, resim sil)
const { GalleryAlbum, GalleryImage } = require('../../models');
const { deleteImage } = require('../../helpers/image-upload');

exports.list = async (req, res, next) => {
    try {
        const albums = await GalleryAlbum.findAll({
            include: GalleryImage,
            order: [['createdAt', 'ASC'], [GalleryImage, 'createdAt', 'ASC']]
        });
        res.render('admin/gallery', { title: 'Galeri Yönetimi', albums, errors: [] });
    } catch (err) { next(err); }
};

exports.post_album_create = async (req, res, next) => {
    try {
        await GalleryAlbum.create({ name: req.body.name, description: req.body.description });
        req.session.message = { text: 'Albüm oluşturuldu.', class: 'success' };
        res.redirect('/admin/gallery');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            req.session.message = { text: err.errors.map(e => e.message).join(' '), class: 'danger' };
            return res.redirect('/admin/gallery');
        }
        next(err);
    }
};

exports.post_album_edit = async (req, res, next) => {
    try {
        const album = await GalleryAlbum.findByPk(req.params.id);
        if (album) {
            album.name = req.body.name;
            album.description = req.body.description;
            album.url = req.body.url; // boşsa hook isimden yeniden üretir
            await album.save();
        }
        req.session.message = { text: 'Albüm güncellendi.', class: 'success' };
        res.redirect('/admin/gallery');
    } catch (err) { next(err); }
};

exports.post_album_delete = async (req, res, next) => {
    try {
        const album = await GalleryAlbum.findByPk(req.params.id, { include: GalleryImage });
        if (album) {
            const images = album.galleryImages.map(i => i.image);
            await GalleryImage.destroy({ where: { albumId: album.id } });
            await album.destroy();
            images.forEach(deleteImage);
        }
        req.session.message = { text: 'Albüm ve resimleri silindi.', class: 'warning' };
        res.redirect('/admin/gallery');
    } catch (err) { next(err); }
};

// upload.array('images', 10) ile gelen dosyalar req.files dizisindedir
exports.post_images_upload = async (req, res, next) => {
    try {
        const album = await GalleryAlbum.findByPk(req.params.id);
        if (!album || !req.files || req.files.length === 0) {
            (req.files || []).forEach(f => deleteImage('/uploads/' + f.filename));
            req.session.message = { text: 'En az bir resim seçmelisiniz.', class: 'danger' };
            return res.redirect('/admin/gallery');
        }
        await GalleryImage.bulkCreate(req.files.map(f => ({
            image: '/uploads/' + f.filename,
            caption: req.body.caption || album.name,
            albumId: album.id
        })));
        req.session.message = { text: `${req.files.length} resim yüklendi.`, class: 'success' };
        res.redirect('/admin/gallery');
    } catch (err) { next(err); }
};

exports.post_image_delete = async (req, res, next) => {
    try {
        const image = await GalleryImage.findByPk(req.params.id);
        if (image) {
            await image.destroy();
            deleteImage(image.image);
        }
        req.session.message = { text: 'Resim silindi.', class: 'warning' };
        res.redirect('/admin/gallery');
    } catch (err) { next(err); }
};
