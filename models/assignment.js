// ÖDEV (ÖĞRETMENİN VERDİĞİ) MODELİ
// Eğitmen admin panelinden ödev açar. Bir ödevde İSTEDİĞİ KADAR şarkı olabilir (sınır yok):
// "songs" alanında her satır bir şarkıdır. Ödev açık (isOpen) olduğu sürece öğrencide görünür.
// Hedef öğrenci seçilmezse ödev TÜM öğrencilere, seçilirse sadece onlara görünür
// (ara tablo: assignmentStudents -> models/index.js). Ekleyen: controllers/admin/assignment.js, gösteren: controllers/homework.js -> list
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Assignment = sequelize.define('assignment', {
    title: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { notEmpty: { msg: 'Ödev başlığı boş olamaz.' }, len: { args: [2, 150], msg: 'Başlık 2-150 karakter olmalıdır.' } }
    },
    description: { type: DataTypes.TEXT },
    songs: { type: DataTypes.TEXT },                    // her satır bir şarkı
    dueDate: { type: DataTypes.DATEONLY },              // isteğe bağlı son teslim tarihi
    isOpen: { type: DataTypes.BOOLEAN, defaultValue: true }
});

// "Para Bizde\nÇiftetelli\n" -> ['Para Bizde', 'Çiftetelli']
Assignment.prototype.songList = function () {
    return (this.songs || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
};

module.exports = Assignment;
