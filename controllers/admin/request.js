// ADMIN - DERS TALEPLERİ (öğrencinin panelden gönderdiği başvurular: controllers/student.js -> post_request)
const { LessonRequest, User } = require('../../models');

exports.list = async (req, res) => {   // GET /admin/requests
    const requests = await LessonRequest.findAll({ include: User, order: [['createdAt', 'DESC']] });
    res.render('admin/request-list', { title: 'Ders Talepleri', requests });
};

exports.post_status = async (req, res) => {   // POST /admin/requests/:id/status
    const { status } = req.body;
    if (!['Beklemede', 'Onaylandı', 'Reddedildi'].includes(status)) {
        req.session.message = { text: 'Geçersiz durum.', class: 'danger' };
        return res.redirect('/admin/requests');
    }
    await LessonRequest.update({ status }, { where: { id: req.params.id } });
    req.session.message = { text: 'Talep durumu güncellendi.', class: 'success' };
    res.redirect('/admin/requests');
};
