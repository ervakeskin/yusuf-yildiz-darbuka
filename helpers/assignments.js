// ÖĞRENCİNİN GÖREBİLECEĞİ ÖDEVLER
// Kural: ödev açık (isOpen) VE (hedef öğrenci seçilmemiş -> herkese  YA DA  bu öğrenci seçilmiş).
// Kapanmış ödevler, öğrencinin o ödeve teslimi varsa "arşiv" olarak salt okunur gösterilir.
const { Assignment, User } = require('../models');

async function visibleAssignments(userId) {
    const all = await Assignment.findAll({
        include: { model: User, as: 'students', attributes: ['id'], through: { attributes: [] } },
        order: [['isOpen', 'DESC'], ['createdAt', 'DESC']]
    });
    return all.filter(a => a.students.length === 0 || a.students.some(s => s.id === userId));
}

// Öğrenci bu ödeve video yükleyebilir mi?
async function canSubmit(userId, assignmentId) {
    const list = await visibleAssignments(userId);
    const a = list.find(x => x.id === Number(assignmentId));
    return a && a.isOpen ? a : null;
}

module.exports = { visibleAssignments, canSubmit };
