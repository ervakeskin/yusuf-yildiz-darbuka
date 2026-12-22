// DERS TALEBİ MODELİ - öğrencinin panelden gönderdiği birebir ders başvurusu. Kaydeden: controllers/student.js -> post_request, onaylayan: controllers/admin/request.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const LessonRequest = sequelize.define('lessonRequest', {
    level: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { isIn: { args: [['Başlangıç', 'Orta', 'İleri']], msg: 'Seviye seçin.' } }
    },
    preferredTime: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Uygun gün/saat bilgisini yazın.' } }
    },
    note: { type: DataTypes.TEXT },
    status: {
        type: DataTypes.STRING,
        defaultValue: 'Beklemede',
        validate: { isIn: [['Beklemede', 'Onaylandı', 'Reddedildi']] }
    }
});

module.exports = LessonRequest;
