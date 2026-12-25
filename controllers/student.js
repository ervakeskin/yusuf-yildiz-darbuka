// ÖĞRENCİ PANELİ  (/ogrenci/...)  - giriş ve rol kontrolünü routes/student.js yapar
const bcrypt = require('bcrypt');
const { LessonMaterial, LessonRequest, User, Role } = require('../models');
const subscription = require('../helpers/subscription');
const formErrors = require('../helpers/form-errors');
const { visibleAssignments } = require('../helpers/assignments');
const { isMenuOpen } = require('../helpers/admin-menu');
const { chatOf } = require('../helpers/chat');

// YouTube linkindeki 11 karakterlik video kodunu bulur, sayfada oynatılabilen linke çevirir
function toEmbed(url) {
    const match = (url || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

// GET /ogrenci -> ders materyalleri, taleplerim, abonelik durumum
exports.dashboard = async (req, res) => {
    const userId = req.session.userId;   // id adresten değil SESSION'dan -> herkes sadece kendi verisini görür
    const user = await User.findByPk(userId, { include: Role });
    const sub = subscription.status(user);

    // Aboneliği bitmiş öğrenciye videolar hiç gönderilmez, sadece başlıklar gider
    const rows = await LessonMaterial.findAll({ order: [['createdAt', 'ASC']] });
    const materials = rows.map(m => sub.active
        ? { ...m.get({ plain: true }), embed: toEmbed(m.youtubeUrl) }
        : { title: m.title, level: m.level, locked: true });

    const requests = await LessonRequest.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });
    const assignments = await visibleAssignments(userId);
    const lastItem = (await chatOf(user)).pop();   // sohbetteki son video ya da mesaj
    res.render('student/dashboard', {
        title: 'Öğrenci Paneli', materials, requests, sub,
        teacherWrote: !!lastItem && !lastItem.fromStudent, showAssignments: await isMenuOpen('/admin/assignments'),
        openAssignments: assignments.filter(a => a.isOpen).length, config: subscription.config
    });
};

// /ogrenci/ders-talebi
exports.get_request = (req, res) => {
    res.render('student/request', { title: 'Ders Talebi', values: {}, errors: [] });
};

exports.post_request = async (req, res) => {   // POST /ogrenci/ders-talebi
    const { level, preferredTime, note } = req.body;
    try {
        await LessonRequest.create({ level, preferredTime, note, userId: req.session.userId });
    } catch (err) {
        return res.status(422).render('student/request', { title: 'Ders Talebi', values: req.body, errors: formErrors(err) });
    }
    req.session.message = { text: 'Ders talebiniz alındı. Onaylandığında panelinizde göreceksiniz.', class: 'success' };
    res.redirect('/ogrenci');
};

// /ogrenci/profil
exports.get_profile = async (req, res) => {
    const user = await User.findByPk(req.session.userId);
    res.render('student/profile', { title: 'Profilim', user, errors: [] });
};

exports.post_profile = async (req, res) => {   // POST /ogrenci/profil
    const { fullname, currentPassword, newPassword } = req.body;
    const user = await User.findByPk(req.session.userId);
    const showErrors = errors => res.status(422).render('student/profile', { title: 'Profilim', user, errors });

    user.fullname = fullname;
    // Şifre değiştirmek için önce mevcut şifre doğrulanır
    if (newPassword) {
        const correct = await bcrypt.compare(currentPassword || '', user.password);
        if (!correct) return showErrors(['Mevcut şifre yanlış.']);
        if (newPassword.length < 6) return showErrors(['Yeni şifre en az 6 karakter olmalıdır.']);
        user.password = await bcrypt.hash(newPassword, 10);
    }
    try {
        await user.save();
    } catch (err) {
        return showErrors(formErrors(err));
    }
    req.session.fullname = user.fullname;
    req.session.message = { text: 'Profiliniz güncellendi.', class: 'success' };
    res.redirect('/ogrenci/profil');
};
