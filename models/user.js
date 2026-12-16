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
    // Öğrencinin giriş adı. Hesabı eğitmen açar (controllers/admin/user.js -> post_create).
    // @ işareti yasak: böylece girişte yazılan şeyin kullanıcı adı mı e-posta mı olduğu karışmaz.
    username: {
        type: DataTypes.STRING,
        set(v) { this.setDataValue('username', String(v || '').trim().toLowerCase() || null); },
        unique: { msg: 'Bu kullanıcı adı zaten kullanılıyor.' },
        validate: { is: { args: /^[a-z0-9._-]{3,30}$/, msg: 'Kullanıcı adı 3-30 karakter olmalı; sadece küçük harf (a-z), rakam, nokta, tire ve alt çizgi içerebilir.' } }
    },
    // E-posta isteğe bağlı (öğrenci kullanıcı adıyla da girebilir)
    email: {
        type: DataTypes.STRING,
        set(v) { this.setDataValue('email', String(v || '').trim().toLowerCase() || null); },
        unique: { msg: 'Bu e-posta adresi zaten kayıtlı.' },
        validate: {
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
