// ADMIN - İLETİŞİM MESAJLARI
const { ContactMessage, User } = require('../../models');

// GET /admin/messages            -> bütün mesajlar
// GET /admin/messages?email=...  -> tek kişinin mesajları (İlgilenenler sayfasından gelinir)
exports.list = async (req, res) => {
    const email = req.query.email ? String(req.query.email).toLowerCase() : null;
    const messages = await ContactMessage.findAll({ where: email ? { email } : {}, order: [['createdAt', 'DESC']] });
    res.render('admin/message-list', { title: 'İletişim Mesajları', messages, filterEmail: email });
};

exports.detail = async (req, res) => {   // GET /admin/messages/:id
    const msg = await ContactMessage.findByPk(req.params.id);
    if (!msg) return res.redirect('/admin/messages');
    await msg.update({ isRead: true });   // açılınca okundu sayılır

    // Aynı e-postayla gelen diğer mesajlar ve varsa öğrenci hesabı
    const all = await ContactMessage.findAll({ where: { email: msg.email }, order: [['createdAt', 'DESC']] });
    const history = all.filter(m => m.id !== msg.id);
    const user = await User.findOne({ where: { email: msg.email } });
    res.render('admin/message-detail', { title: 'Mesaj', msg, history, user });
};

exports.post_delete = async (req, res) => {   // POST /admin/messages/:id/delete
    await ContactMessage.destroy({ where: { id: req.params.id } });
    req.session.message = { text: 'Mesaj silindi.', class: 'warning' };
    res.redirect('/admin/messages');
};
