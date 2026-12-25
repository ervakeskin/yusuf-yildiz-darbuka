// ÖĞRENCİNİN GÖREBİLECEĞİ ÖDEVLER
// Ödevde hiç öğrenci seçilmemişse herkese, seçilmişse sadece o öğrencilere görünür. Kullanan: controllers/homework.js, student.js ve middlewares/can-upload.js
const { Assignment, User } = require('../models');
const { isMenuOpen } = require('./admin-menu');

async function visibleAssignments(userId) {
    if (!await isMenuOpen('/admin/assignments')) return [];   // "Ödev Ver" bölümü kapalı (Yönetim -> Ayarlar)
    const all = await Assignment.findAll({
        include: { model: User, as: 'students', attributes: ['id'] },
        order: [['isOpen', 'DESC'], ['createdAt', 'DESC']]
    });
    return all.filter(a => a.students.length === 0 || a.students.some(s => s.id === userId));
}

// Ödevin şarkıları; şarkı yazılmamışsa tek bir "Genel" teslim alanı olur
function songsOf(assignment) {
    const songs = assignment.songList();
    return songs.length ? songs : ['Genel'];
}

module.exports = { visibleAssignments, songsOf };
