// GENEL YORUM MODELİ
// Belirli bir videoya bağlı olmayan, eğitmen ile öğrenci arasındaki yazışma.
// studentId: hangi öğrencinin klasörü, authorId: yazan kişi (öğrencinin kendisi ya da eğitmen). Yazan: controllers/homework.js ve controllers/admin/student.js -> post_comment
const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const Comment = sequelize.define('comment', {
    text: {
        type: DataTypes.TEXT,
        allowNull: false,
        set(v) { this.setDataValue('text', String(v || '').trim()); },
        validate: {
            notEmpty: { msg: 'Yorum boş olamaz.' },
            len: { args: [1, 2000], msg: 'Yorum en fazla 2000 karakter olabilir.' }
        }
    }
});

// Bir öğrencinin klasöründeki yorumlar, eskiden yeniye, yazanın adıyla
Comment.ofStudent = studentId => Comment.findAll({
    where: { studentId },
    include: { association: 'author', attributes: ['id', 'fullname'] },   // ilişki: models/index.js
    order: [['createdAt', 'ASC'], ['id', 'ASC']]
});

module.exports = Comment;
