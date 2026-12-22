// ADMIN: TEK VİDEO İŞLEMLERİ  (/admin/homeworks/:id/...) -> izleme, geri bildirim, silme
// Admin bütün videoları görebilir, bu yüzden burada userId şartı yoktur.
const { Homework } = require('../../models');
const { sendVideo, deleteHomeworks } = require('../../helpers/video');

// MIDDLEWARE: adresteki :id'ye ait videoyu bulur -> req.homework (routes/admin.js)
exports.findHomework = async (req, res, next) => {
    req.homework = await Homework.findByPk(req.params.id);
    if (!req.homework) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
    next();
};

// Videonun öğrenci klasöründeki yerine götürür
exports.detail = (req, res) => {   // GET /admin/homeworks/:id
    res.redirect(`/admin/students/${req.homework.userId}#video-${req.homework.id}`);
};

exports.video = (req, res) => sendVideo(res, req.homework);   // GET /admin/homeworks/:id/video

// Geri bildirim yazılınca durum "İncelendi" olur ve öğrenci panelinde görünür
exports.post_feedback = async (req, res) => {   // POST /admin/homeworks/:id/feedback
    const hw = req.homework;
    const feedback = (req.body.feedback || '').trim();
    if (hw.sender === 'ogrenci') {
        await hw.update({
            feedback,
            status: feedback ? 'İncelendi' : 'İnceleme bekliyor',
            reviewedAt: feedback ? new Date() : null
        });
        req.session.message = { text: 'Geri bildirim kaydedildi.', class: 'success' };
    }
    res.redirect(`/admin/students/${hw.userId}#video-${hw.id}`);
};

exports.post_delete = async (req, res) => {   // POST /admin/homeworks/:id/delete
    await deleteHomeworks({ id: req.homework.id });
    req.session.message = { text: 'Video silindi.', class: 'warning' };
    res.redirect(`/admin/students/${req.homework.userId}`);
};
