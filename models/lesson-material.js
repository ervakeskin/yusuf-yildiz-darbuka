// DERS MATERYALİ MODELİ - sadece giriş yapmış öğrencilerin gördüğü içerikler. Ekleyen: controllers/admin/material.js, gösteren: controllers/student.js -> dashboard
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const LessonMaterial = sequelize.define('lessonMaterial', {
    title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Başlık boş olamaz.' } }
    },
    description: { type: DataTypes.TEXT },
    level: {
        type: DataTypes.STRING,
        defaultValue: 'Başlangıç',
        validate: { isIn: { args: [['Başlangıç', 'Orta', 'İleri']], msg: 'Geçersiz seviye.' } }
    },
    youtubeUrl: {
        type: DataTypes.STRING,
        validate: { isUrl: { msg: 'Geçerli bir video linki girin.' } }
    }
});

module.exports = LessonMaterial;
