// ADMIN - İLETİŞİM MESAJLARI ve DERS TALEPLERİ
const { ContactMessage, LessonRequest, User } = require('../../models');

exports.messages = async (req, res, next) => {
    try {
        // ?email=... ile tek kişinin mesajları (İlgilenenler sayfasından gelinir)
        const email = typeof req.query.email === 'string' ? req.query.email.toLowerCase() : null;
        const messages = await ContactMessage.findAll({ where: email ? { email } : {}, order: [['createdAt', 'DESC']] });
        res.render('admin/message-list', { title: 'İletişim Mesajları', messages, filterEmail: email });
    } catch (err) { next(err); }
};

exports.message_detail = async (req, res, next) => {
    try {
        const message = await ContactMessage.findByPk(req.params.id);
        if (!message) return res.redirect('/admin/messages');
        if (!message.isRead) { message.isRead = true; await message.save(); } // okundu işaretle
        // Aynı kişi daha önce yazmış mı, kayıtlı mı? (ilgilenen geçmişi)
        const history = await ContactMessage.findAll({ where: { email: message.email }, order: [['createdAt', 'DESC']] });
        const user = await User.findOne({ where: { email: message.email } });
        res.render('admin/message-detail', { title: 'Mesaj', msg: message, history: history.filter(h => h.id !== message.id), user });
    } catch (err) { next(err); }
};

exports.message_delete = async (req, res, next) => {
    try {
        await ContactMessage.destroy({ where: { id: req.params.id } });
        req.session.message = { text: 'Mesaj silindi.', class: 'warning' };
        res.redirect('/admin/messages');
    } catch (err) { next(err); }
};

exports.requests = async (req, res, next) => {
    try {
        const requests = await LessonRequest.findAll({ include: User, order: [['createdAt', 'DESC']] });
        res.render('admin/request-list', { title: 'Ders Talepleri', requests });
    } catch (err) { next(err); }
};

exports.request_status = async (req, res, next) => {
    try {
        const allowed = ['Beklemede', 'Onaylandı', 'Reddedildi'];
        if (!allowed.includes(req.body.status)) {
            req.session.message = { text: 'Geçersiz durum.', class: 'danger' };
            return res.redirect('/admin/requests');
        }
        const r = await LessonRequest.findByPk(req.params.id);
        if (r) { r.status = req.body.status; await r.save(); }
        req.session.message = { text: 'Talep durumu güncellendi.', class: 'success' };
        res.redirect('/admin/requests');
    } catch (err) { next(err); }
};
