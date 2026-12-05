// RESİM GALERİSİ (ziyaretçi tarafı)
const { GalleryAlbum, GalleryImage } = require('../models');

// /galeri -> tüm albümler ve resimleri (EAGER LOADING: include ile tek sorguda)
exports.index = async (req, res, next) => {
    try {
        const albums = await GalleryAlbum.findAll({
            include: { model: GalleryImage },
            order: [['createdAt', 'ASC'], [GalleryImage, 'createdAt', 'ASC']]
        });
        res.render('gallery/index', { title: 'Galeri', albums, activeAlbum: null });
    } catch (err) {
        next(err);
    }
};

// /galeri/:slug -> tek albüm
exports.album = async (req, res, next) => {
    try {
        const albums = await GalleryAlbum.findAll({ order: [['createdAt', 'ASC']] });
        const album = await GalleryAlbum.findOne({
            where: { url: req.params.slug },
            include: { model: GalleryImage }
        });
        if (!album) return res.status(404).render('error/404', { title: 'Albüm Bulunamadı' });
        res.render('gallery/index', {
            title: album.name + ' - Galeri',
            albums: [album],
            allAlbums: albums,
            activeAlbum: album
        });
    } catch (err) {
        next(err);
    }
};
