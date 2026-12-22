// REFERANS YORUMU MODELİ
// Öğrencilerin /yorum-yaz linkinden bıraktığı, sitede herkese görünen yorumlar.
// (models/comment.js ile karışmasın: o, eğitmen ile öğrenci arasındaki ÖZEL yazışmadır.)
// Her yorum 'Bekliyor' olarak kaydedilir; yönetici 'Yayında' yapmadan sitede görünmez. Kaydeden: controllers/review.js, onaylayan: controllers/admin/review.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Review = sequelize.define('review', {
    name: {
        type: DataTypes.STRING,
        allowNull: false,
        set(v) { this.setDataValue('name', String(v || '').trim()); },
        validate: { len: { args: [2, 60], msg: 'Adını yaz (2-60 karakter).' } }
    },
    rating: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
            notNull: { msg: 'Yıldız seçerek puan ver.' },
            isIn: { args: [[1, 2, 3, 4, 5]], msg: 'Puan 1 ile 5 arasında olmalıdır.' }
        }
    },
    text: {
        type: DataTypes.TEXT,
        allowNull: false,
        set(v) { this.setDataValue('text', String(v || '').trim()); },
        validate: { len: { args: [10, 600], msg: 'Yorum 10-600 karakter olmalıdır.' } }
    },
    status: {
        type: DataTypes.STRING,
        allowNull: false,
        defaultValue: 'Bekliyor',
        validate: { isIn: [['Bekliyor', 'Yayında', 'Gizli']] }
    }
});

module.exports = Review;
