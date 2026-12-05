// ZİYARETÇİ SAYACI MODELİ - her gün için bir satır: { date: '2026-12-23', count: 57 }
// Toplam ziyaretçi = tüm satırların count toplamı (middlewares/visitor-counter.js)
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Visit = sequelize.define('visit', {
    date: { type: DataTypes.DATEONLY, allowNull: false, unique: true },
    count: { type: DataTypes.INTEGER, defaultValue: 0 }
}, { timestamps: false });

module.exports = Visit;
