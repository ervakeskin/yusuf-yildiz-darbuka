// ADMIN - İLETİŞİM MESAJLARI ve DERS TALEPLERİ
const { ContactMessage, LessonRequest, User } = require('../../models');

// GET /admin/messages            -> bütün mesajlar
// GET /admin/messages?email=...  -> tek kişinin mesajları (İlgilenenler sayfasından gelinir)
exports.messages = async (req, res) => {
    const email = req.query.email ? String(req.query.email).toLowerCase() : null;
    const messages = await ContactMessage.findAll({ where: email ? { email } : {}, order: [['createdAt', 'DESC']] });
    res.render('admin/message-list', { title: 'İletişim Mesajları', messages, filterEmail: email });
};

exports.message_detail = async (req, res) => {
    const msg = await ContactMessage.findByPk(req.params.id);
    if (!msg) return res.redirect('/admin/messages');
    await msg.update({ isRead: true });   // açılınca okundu sayılır

    // Aynı e-postayla gelen diğer mesajlar ve varsa öğrenci hesabı
    const all = await ContactMessage.findAll({ where: { email: msg.email }, order: [['createdAt', 'DESC']] });
    const history = all.filter(m => m.id !== msg.id);
    const user = await User.findOne({ where: { email: msg.email } });
    res.render('admin/message-detail', { title: 'Mesaj', msg, history, user });
};

exports.message_delete = async (req, res) => {
    await ContactMessage.destroy({ where: { id: req.params.id } });
    req.session.message = { text: 'Mesaj silindi.', class: 'warning' };
    res.redirect('/admin/messages');
};

exports.requests = async (req, res) => {
    const requests = await LessonRequest.findAll({ include: User, order: [['createdAt', 'DESC']] });
    res.render('admin/request-list', { title: 'Ders Talepleri', requests });
};

exports.request_status = async (req, res) => {
    const { status } = req.body;
    if (!['Beklemede', 'Onaylandı', 'Reddedildi'].includes(status)) {
        req.session.message = { text: 'Geçersiz durum.', class: 'danger' };
        return res.redirect('/admin/requests');
    }
    await LessonRequest.update({ status }, { where: { id: req.params.id } });
    req.session.message = { text: 'Talep durumu güncellendi.', class: 'success' };
    res.redirect('/admin/requests');
};
