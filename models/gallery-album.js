// GALERİ ALBÜMÜ MODELİ - resimler albümlere ayrılır (/galeri/:slug). Ekleyen: controllers/admin/gallery.js, gösteren: controllers/gallery.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const { uniqueSlug } = require('../helpers/slugfield');

const GalleryAlbum = sequelize.define('galleryAlbum', {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Albüm adı boş olamaz.' } }
    },
    url: { type: DataTypes.STRING, allowNull: false, unique: true },
    description: { type: DataTypes.STRING(500) }
});

GalleryAlbum.beforeValidate(async (item) => {
    item.url = await uniqueSlug(GalleryAlbum, item.url || item.name, item.id);
});

module.exports = GalleryAlbum;
