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
const Assignment = require('./assignment');
const Comment = require('./comment');
const Review = require('./review');
const Setting = require('./setting');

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

// Ödev 1 - N Teslim (video). Ödev silinince teslim kayıtları da silinir (videoları controller siler).
// 'homework' kelimesi İngilizcede sayılamaz (Sequelize çoğul yapmaz), bu yüzden takma ad açıkça verildi
Assignment.hasMany(Homework, { as: 'homeworks', foreignKey: 'assignmentId', onDelete: 'CASCADE' });
Homework.belongsTo(Assignment, { foreignKey: 'assignmentId' });

// Ödev <-> Hedef öğrenciler: çoka-çok. Kimse seçilmezse ödev herkese görünür.
Assignment.belongsToMany(User, { through: 'assignmentStudents', as: 'students' });
User.belongsToMany(Assignment, { through: 'assignmentStudents', as: 'assignments' });

// Öğrenci 1 - N Sohbet mesajı. Yazan kişi ayrıca tutulur.
User.hasMany(Comment, { as: 'comments', foreignKey: 'studentId', onDelete: 'CASCADE' });
Comment.belongsTo(User, { as: 'student', foreignKey: 'studentId' });
Comment.belongsTo(User, { as: 'author', foreignKey: 'authorId', onDelete: 'CASCADE' });

module.exports = {
    sequelize, User, Role, Slider, Announcement, GalleryAlbum, GalleryImage,
    LessonMaterial, LessonRequest, ContactMessage, Visit, Homework, Assignment, Comment, Review, Setting
};
