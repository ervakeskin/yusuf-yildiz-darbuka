// ROL MODELİ - roles tablosu ("admin", "ogrenci")
// User <-> Role arasında çoka-çok (many-to-many) ilişki vardır: models/index.js. Rolü session'a yazan: controllers/auth.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Role = sequelize.define('role', {
    rolename: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true
    }
}, { timestamps: false });

module.exports = Role;
