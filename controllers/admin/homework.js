// ADMIN: TEK VİDEO İŞLEMLERİ  (/admin/homeworks/:id/...)
// Videolar öğrenci klasöründe listelenir (controllers/admin/student.js); burada izleme,
// geri bildirim ve silme işlemleri vardır.
const { Homework } = require('../../models');
const storage = require('../../helpers/video-storage');

const videoUrl = hw => `/admin/students/${hw.userId}#video-${hw.id}`;

// GET /admin/homeworks/:id -> videonun öğrenci klasöründeki yeri
exports.detail = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        res.redirect(videoUrl(hw));
    } catch (err) { next(err); }
};

// Admin her videoyu izleyebilir (userId filtresi yok)
exports.video = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        storage.serveVideo(res, hw, next);
    } catch (err) { next(err); }
};

// Geri bildirim kaydedilince durum "İncelendi" olur, öğrenci panelinde görünür
exports.post_feedback = async (req, res, next) => {
    try {
        const hw = await Homework.findOne({ where: { id: req.params.id, sender: 'ogrenci' } });
        if (!hw) return res.redirect('/admin/students');
        hw.feedback = (req.body.feedback || '').trim();
        hw.status = hw.feedback ? 'İncelendi' : 'İnceleme bekliyor';
        hw.reviewedAt = hw.feedback ? new Date() : null;
        await hw.save();
        req.session.message = { text: 'Geri bildirim kaydedildi.', class: 'success' };
        res.redirect(videoUrl(hw));
    } catch (err) { next(err); }
};

exports.post_delete = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (!hw) return res.redirect('/admin/students');
        await storage.deleteVideo(hw.fileName);
        await hw.destroy();
        req.session.message = { text: 'Video silindi.', class: 'warning' };
        res.redirect(`/admin/students/${hw.userId}`);
    } catch (err) { next(err); }
};
