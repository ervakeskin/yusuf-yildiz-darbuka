// ÖDEV VİDEOSU MODELİ
// Öğrencinin yüklediği çalışma videosu. Dosyanın KENDİSİ veritabanında değil, diskte
// storage/odevler klasöründe durur; burada sadece dosya adı ve bilgileri tutulur.
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Homework = sequelize.define('homework', {
    title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Ödev başlığı boş olamaz.' }, len: { args: [2, 120], msg: 'Başlık 2-120 karakter olmalıdır.' } }
    },
    note: { type: DataTypes.TEXT },                         // öğrencinin notu
    fileName: { type: DataTypes.STRING, allowNull: false },  // diskteki dosya adı (rastgele)
    originalName: { type: DataTypes.STRING },                // öğrencinin bilgisayarındaki adı
    mimeType: { type: DataTypes.STRING },
    size: { type: DataTypes.INTEGER },                       // byte
    status: {
        type: DataTypes.STRING,
        defaultValue: 'İnceleme bekliyor',
        validate: { isIn: [['İnceleme bekliyor', 'İncelendi']] }
    },
    feedback: { type: DataTypes.TEXT },                     // eğitmenin geri bildirimi
    reviewedAt: { type: DataTypes.DATE },
    expiresAt: { type: DataTypes.DATE, allowNull: false }   // bu tarihten sonra otomatik silinir
}, { tableName: 'homeworks' });

module.exports = Homework;
