// SLIDER MODELİ - ana sayfadaki kayan görseller (admin panelinden yönetilir). Ekleyen: controllers/admin/slider.js, gösteren: controllers/home.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Slider = sequelize.define('slider', {
    title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Slider başlığı boş olamaz.' } }
    },
    subtitle: { type: DataTypes.STRING },
    image: { type: DataTypes.STRING, allowNull: false },
    buttonText: { type: DataTypes.STRING },
    link: { type: DataTypes.STRING },
    order: { type: DataTypes.INTEGER, defaultValue: 0 },      // sıralama
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true } // pasifse ana sayfada görünmez
});

module.exports = Slider;
