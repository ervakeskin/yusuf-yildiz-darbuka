// KULLANICI MODELİ - users tablosu
// Şifre burada DÜZ METİN olarak değil bcrypt hash'i olarak saklanır (controllers/auth.js).
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define('user', {
    fullname: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: {
            notEmpty: { msg: 'Ad soyad boş bırakılamaz.' },
            len: { args: [3, 60], msg: 'Ad soyad 3-60 karakter olmalıdır.' }
        }
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        set(v) { this.setDataValue('email', String(v || '').trim().toLowerCase()); },
        unique: { msg: 'Bu e-posta adresi zaten kayıtlı.' },
        validate: {
            notEmpty: { msg: 'E-posta boş bırakılamaz.' },
            isEmail: { msg: 'Geçerli bir e-posta adresi girin.' }
        }
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    // ABONELİK: admin panelinden girilir (controllers/admin/user.js).
    // subscriptionEnd bugün veya sonrasıysa abonelik aktiftir (helpers/subscription.js).
    subscriptionStart: { type: DataTypes.DATEONLY },
    subscriptionEnd: { type: DataTypes.DATEONLY },
    phone: { type: DataTypes.STRING }
});

module.exports = User;
