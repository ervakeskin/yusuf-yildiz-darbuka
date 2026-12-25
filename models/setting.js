// AYAR MODELİ - her ayar bir satır: { key: 'hiddenMenus', value: '/admin/assignments' }
// Okuyan ve yazan: helpers/admin-menu.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Setting = sequelize.define('setting', {
    key: { type: DataTypes.STRING, allowNull: false, unique: true },
    value: { type: DataTypes.TEXT }
}, { timestamps: false });

module.exports = Setting;
