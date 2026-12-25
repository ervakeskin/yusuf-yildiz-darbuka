// SOHBET: eğitmen ile bir öğrenci arasındaki videolar ve mesajlar, tek listede
// Videolar homeworks, mesajlar comments tablosundadır; ikisi tarihe göre birleştirilir.
// Kullanan: controllers/admin/student.js (eğitmen) ve controllers/homework.js (öğrenci)
const { Homework, Comment } = require('../models');
const { videoInfo } = require('./video');

// student: Role ile birlikte alınmış kullanıcı (silinme tarihi hesabı için gerekir)
async function chatOf(student) {
    const videos = await Homework.findAll({ where: { userId: student.id } });
    const comments = await Comment.ofStudent(student.id);
    const items = [
        ...videos.map(v => ({ fromStudent: v.sender === 'ogrenci', date: v.createdAt, video: videoInfo(v, student) })),
        ...comments.map(c => ({ fromStudent: c.authorId === student.id, date: c.createdAt, comment: c }))
    ];
    return items.sort((a, b) => a.date - b.date);   // eskiden yeniye
}

// Eğitmen cevap yazınca öğrencinin bekleyen videoları "İncelendi" olur
function markAnswered(studentId) {
    return Homework.update(
        { status: 'İncelendi', reviewedAt: new Date() },
        { where: { userId: studentId, sender: 'ogrenci', status: 'İnceleme bekliyor' } }
    );
}

module.exports = { chatOf, markAnswered };
