// DUYURU-HABER MODELİ - ekleyen: controllers/admin/announcement.js, gösteren: controllers/announcement.js ve home.js
// url alanı başlıktan slugify ile otomatik üretilir (beforeValidate hook).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');
const { uniqueSlug } = require('../helpers/slugfield');

const Announcement = sequelize.define('announcement', {
    title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Başlık boş olamaz.' } }
    },
    url: { type: DataTypes.STRING, allowNull: false, unique: true },
    summary: {
        type: DataTypes.STRING(500),
        allowNull: false,
        validate: { notEmpty: { msg: 'Özet boş olamaz.' } }
    },
    content: {                       // CKEditor'den gelen HTML içerik
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: { msg: 'İçerik boş olamaz.' } }
    },
    image: { type: DataTypes.STRING },
    isHome: { type: DataTypes.BOOLEAN, defaultValue: true }   // ana sayfada gösterilsin mi
});

// HOOK: Kayıt doğrulanmadan hemen önce çalışır.
// url boşsa başlıktan, doluysa girilen değerden slug üretir ve benzersiz yapar.
Announcement.beforeValidate(async (item) => {
    item.url = await uniqueSlug(Announcement, item.url || item.title, item.id);
});

module.exports = Announcement;
