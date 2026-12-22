// ADMIN - GALERİ YÖNETİMİ (albüm ekle/düzenle/sil, albüme çoklu resim yükle, resim sil)
const { GalleryAlbum, GalleryImage } = require('../../models');
const { deleteImage } = require('../../helpers/image-upload');
const formErrors = require('../../helpers/form-errors');

exports.list = async (req, res) => {   // GET /admin/gallery
    const albums = await GalleryAlbum.findAll({
        include: GalleryImage,
        order: [['createdAt', 'ASC'], [GalleryImage, 'createdAt', 'ASC']]
    });
    res.render('admin/gallery', { title: 'Galeri Yönetimi', albums, errors: [] });
};

exports.post_album_create = async (req, res) => {   // POST /admin/gallery/albums
    try {
        await GalleryAlbum.create({ name: req.body.name, description: req.body.description });
        req.session.message = { text: 'Albüm oluşturuldu.', class: 'success' };
    } catch (err) {
        req.session.message = { text: formErrors(err).join(' '), class: 'danger' };
    }
    res.redirect('/admin/gallery');
};

exports.post_album_edit = async (req, res) => {   // POST /admin/gallery/albums/:id
    const album = await GalleryAlbum.findByPk(req.params.id);
    // url boşsa models/gallery-album.js'deki hook isimden yeniden üretir
    if (album) await album.update({ name: req.body.name, description: req.body.description, url: req.body.url });
    req.session.message = { text: 'Albüm güncellendi.', class: 'success' };
    res.redirect('/admin/gallery');
};

exports.post_album_delete = async (req, res) => {   // POST /admin/gallery/albums/:id/delete
    const images = await GalleryImage.findAll({ where: { albumId: req.params.id } });
    await GalleryAlbum.destroy({ where: { id: req.params.id } });   // resim kayıtları da silinir (CASCADE)
    images.forEach(i => deleteImage(i.image));                      // dosyaları diskten sil
    req.session.message = { text: 'Albüm ve resimleri silindi.', class: 'warning' };
    res.redirect('/admin/gallery');
};

// routes/admin.js'deki upload.array('images', 10) dosyaları req.files dizisine koyar
exports.post_images_upload = async (req, res) => {   // POST /admin/gallery/albums/:id/images
    const files = req.files || [];
    const album = await GalleryAlbum.findByPk(req.params.id);
    if (!album || files.length === 0) {
        files.forEach(f => deleteImage('/uploads/' + f.filename));
        req.session.message = { text: 'En az bir resim seçmelisiniz.', class: 'danger' };
        return res.redirect('/admin/gallery');
    }
    for (const f of files) {
        await GalleryImage.create({
            image: '/uploads/' + f.filename, caption: req.body.caption || album.name, albumId: album.id
        });
    }
    req.session.message = { text: `${files.length} resim yüklendi.`, class: 'success' };
    res.redirect('/admin/gallery');
};

exports.post_image_delete = async (req, res) => {   // POST /admin/gallery/images/:id/delete
    const image = await GalleryImage.findByPk(req.params.id);
    if (image) {
        await image.destroy();
        deleteImage(image.image);
    }
    req.session.message = { text: 'Resim silindi.', class: 'warning' };
    res.redirect('/admin/gallery');
};
