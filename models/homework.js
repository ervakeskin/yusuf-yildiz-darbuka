// ÖDEV TESLİMİ (VİDEO) MODELİ
// Öğrencinin bir ödeve (Assignment) yüklediği video. Bir ödevin her şarkısı için ayrı video
// yüklenebilir (song alanı). Videonun KENDİSİ veritabanında değil, storage/odevler klasöründe durur;
// burada sadece dosya adı ve bilgileri tutulur. Kaydı oluşturan: helpers/video.js -> saveHomework
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Homework = sequelize.define('homework', {
    title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Ödev başlığı boş olamaz.' }, len: { args: [2, 120], msg: 'Başlık 2-120 karakter olmalıdır.' } }
    },
    // Videoyu kim gönderdi: öğrenci (ödev teslimi) ya da eğitmen (öğrenciye özel video).
    // İki durumda da userId = videonun ait olduğu ÖĞRENCİ klasörü.
    sender: { type: DataTypes.STRING, allowNull: false, defaultValue: 'ogrenci', validate: { isIn: [['ogrenci', 'egitmen']] } },
    song: { type: DataTypes.STRING },                       // ödevdeki hangi şarkı
    note: { type: DataTypes.TEXT },                         // öğrencinin notu
    fileName: { type: DataTypes.STRING, allowNull: false },  // diskteki dosya adı (rastgele)
    originalName: { type: DataTypes.STRING },                // öğrencinin bilgisayarındaki adı
    mimeType: { type: DataTypes.STRING },
    size: { type: DataTypes.BIGINT },                       // byte (2 GB üstü için BIGINT)
    originalSize: { type: DataTypes.BIGINT },               // sıkıştırmadan önceki boyut
    // Otomatik sıkıştırma durumu (helpers/video-compress.js): İşleniyor -> Hazır
    videoStatus: { type: DataTypes.STRING, defaultValue: 'İşleniyor' },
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
