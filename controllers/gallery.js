// RESİM GALERİSİ (ziyaretçi tarafı)
const { GalleryAlbum, GalleryImage } = require('../models');

// /galeri -> tüm albümler, resimleriyle birlikte (include = ilişkili tabloyu da getir)
exports.index = async (req, res) => {
    const albums = await GalleryAlbum.findAll({
        include: GalleryImage,
        order: [['createdAt', 'ASC'], [GalleryImage, 'createdAt', 'ASC']]
    });
    res.render('gallery/index', { title: 'Galeri', albums, activeAlbum: null });
};

// /galeri/:slug -> tek albüm
exports.album = async (req, res) => {
    const album = await GalleryAlbum.findOne({ where: { url: req.params.slug }, include: GalleryImage });
    if (!album) return res.status(404).render('error/404', { title: 'Albüm Bulunamadı' });

    const allAlbums = await GalleryAlbum.findAll({ order: [['createdAt', 'ASC']] });   // üstteki albüm butonları
    res.render('gallery/index', { title: album.name + ' - Galeri', albums: [album], allAlbums, activeAlbum: album });
};
