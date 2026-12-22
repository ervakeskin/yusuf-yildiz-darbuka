// VİDEO YÜKLEME YETKİSİ: öğrenci bu ödeve video yükleyebilir mi?
// routes/student.js içinde yükleme adreslerinden ÖNCE çalışır. Sayfada butonu gizlemek güvenlik
// değildir; adresi elle yazan öğrenci burada durdurulur.
const { User, Role } = require('../models');
const subscription = require('../helpers/subscription');
const { visibleAssignments, songsOf } = require('../helpers/assignments');
const { uploadReply } = require('../helpers/homework-video');

// 1) Ödev bu öğrenciye verilmiş ve hâlâ açık mı?
exports.checkAssignment = async (req, res, next) => {
    const assignments = await visibleAssignments(req.session.userId);
    const assignment = assignments.find(a => a.id === Number(req.params.aid));
    if (!assignment || !assignment.isOpen) {
        if (req.xhr) return res.status(404).json({ error: 'Ödev bulunamadı ya da kapandı.' });
        return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });
    }
    // Sonraki fonksiyonlar kullansın diye isteğe eklenir
    req.assignment = assignment;
    req.songs = songsOf(assignment);
    next();
};

// 2) Aboneliği aktif mi? (video sunucuya alınmadan ÖNCE bakılır)
exports.checkSubscription = async (req, res, next) => {
    const user = await User.findByPk(req.session.userId, { include: Role });
    if (!subscription.status(user).active) {
        return uploadReply(req, res, '/ogrenci/odevler', 'Aboneliğin aktif olmadığı için video yükleyemezsin.', 403);
    }
    next();
};
