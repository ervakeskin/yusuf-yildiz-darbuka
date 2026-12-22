// İLETİŞİM MESAJI MODELİ - ziyaretçinin iletişim formundan gönderdiği mesajlar. Kaydeden: controllers/contact.js, okuyan: controllers/admin/message.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const ContactMessage = sequelize.define('contactMessage', {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Adınızı yazın.' } }
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        set(v) { this.setDataValue('email', String(v || '').trim().toLowerCase()); },
        validate: { isEmail: { msg: 'Geçerli bir e-posta adresi girin.' } }
    },
    phone: { type: DataTypes.STRING },
    message: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { len: { args: [10, 2000], msg: 'Mesaj 10-2000 karakter olmalıdır.' } }
    },
    isRead: { type: DataTypes.BOOLEAN, defaultValue: false }
});

module.exports = ContactMessage;
