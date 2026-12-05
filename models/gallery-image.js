// GALERİ RESMİ MODELİ - her resim bir albüme aittir (albumId)
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const GalleryImage = sequelize.define('galleryImage', {
    image: { type: DataTypes.STRING, allowNull: false },
    caption: { type: DataTypes.STRING }
});

module.exports = GalleryImage;
