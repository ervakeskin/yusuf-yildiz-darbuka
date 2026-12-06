// TÜM MODELLER VE İLİŞKİLER
// app.js sadece bu dosyayı require eder; tablolar sequelize.sync() ile oluşturulur.
const sequelize = require('../config/db');
const User = require('./user');
const Role = require('./role');
const Slider = require('./slider');
const Announcement = require('./announcement');
const GalleryAlbum = require('./gallery-album');
const GalleryImage = require('./gallery-image');
const LessonMaterial = require('./lesson-material');
const LessonRequest = require('./lesson-request');
const ContactMessage = require('./contact-message');
const Visit = require('./visit');
const Homework = require('./homework');

// Kullanıcı <-> Rol: çoka-çok. Ara tablo "userRoles" otomatik oluşur (userId, roleId).
// Böylece user.getRoles(), user.addRole(), role.getUsers() gibi metotlar gelir.
Role.belongsToMany(User, { through: 'userRoles' });
User.belongsToMany(Role, { through: 'userRoles' });

// Albüm 1 - N Resim. Albüm silinince resim kayıtları da silinir (CASCADE).
GalleryAlbum.hasMany(GalleryImage, { foreignKey: 'albumId', onDelete: 'CASCADE' });
GalleryImage.belongsTo(GalleryAlbum, { foreignKey: 'albumId' });

// Kullanıcı 1 - N Ders Talebi
User.hasMany(LessonRequest, { foreignKey: 'userId', onDelete: 'CASCADE' });
LessonRequest.belongsTo(User, { foreignKey: 'userId' });

// Kullanıcı 1 - N Ödev videosu
User.hasMany(Homework, { foreignKey: 'userId', onDelete: 'CASCADE' });
Homework.belongsTo(User, { foreignKey: 'userId' });

module.exports = {
    sequelize, User, Role, Slider, Announcement, GalleryAlbum, GalleryImage,
    LessonMaterial, LessonRequest, ContactMessage, Visit, Homework
};
