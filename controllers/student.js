// ÖĞRENCİ PANELİ (sadece giriş yapmış "ogrenci"/"admin" rolündekiler - routes/student.js)
const bcrypt = require('bcrypt');
const { LessonMaterial, LessonRequest, User, Role } = require('../models');
const subscription = require('../helpers/subscription');
const { visibleAssignments } = require('../helpers/assignments');

// YouTube linkini embed (iframe) linkine çevirir; kanal linkiyse null döner
function toEmbed(url) {
    if (!url) return null;
    const m = url.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
    return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

// /ogrenci -> üyelere özel ders materyalleri
exports.dashboard = async (req, res, next) => {
    try {
        const user = await User.findByPk(req.session.userId, { include: Role });
        const sub = subscription.status(user);
        // Materyaller sadece aboneliği aktif öğrenciye gönderilir (pasifse sadece başlıklar)
        const materials = await LessonMaterial.findAll({ order: [['createdAt', 'ASC']] });
        // Giriş yapan kullanıcının id'si session'dan alınır -> sadece KENDİ talepleri gelir
        const requests = await LessonRequest.findAll({
            where: { userId: req.session.userId },
            order: [['createdAt', 'DESC']]
        });
        // Bana verilmiş açık ödev sayısı (helpers/assignments.js)
        const openAssignments = (await visibleAssignments(user.id)).filter(a => a.isOpen).length;
        res.render('student/dashboard', {
            title: 'Öğrenci Paneli',
            materials: materials.map(m => {
                const p = m.get({ plain: true });
                return sub.active ? { ...p, embed: toEmbed(p.youtubeUrl) } : { title: p.title, level: p.level, locked: true };
            }),
            requests, sub, openAssignments, config: subscription.config
        });
    } catch (err) {
        next(err);
    }
};

// /ogrenci/ders-talebi
exports.get_request = (req, res) => {
    res.render('student/request', { title: 'Ders Talebi', values: {}, errors: [] });
};

exports.post_request = async (req, res, next) => {
    const { level, preferredTime, note } = req.body;
    try {
        await LessonRequest.create({ level, preferredTime, note, userId: req.session.userId });
        req.session.message = { text: 'Ders talebiniz alındı. Onaylandığında panelinizde göreceksiniz.', class: 'success' };
        res.redirect('/ogrenci');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('student/request', {
                title: 'Ders Talebi', values: { level, preferredTime, note },
                errors: err.errors.map(e => e.message)
            });
        }
        next(err);
    }
};

// /ogrenci/profil
exports.get_profile = async (req, res, next) => {
    try {
        const user = await User.findByPk(req.session.userId);
        res.render('student/profile', { title: 'Profilim', user, errors: [] });
    } catch (err) {
        next(err);
    }
};

exports.post_profile = async (req, res, next) => {
    const { fullname, currentPassword, newPassword } = req.body;
    try {
        const user = await User.findByPk(req.session.userId);
        const errors = [];
        user.fullname = fullname;

        // Şifre değişikliği isteniyorsa mevcut şifre doğrulanmalı
        if (newPassword) {
            const ok = await bcrypt.compare(currentPassword || '', user.password);
            if (!ok) errors.push('Mevcut şifre yanlış.');
            else if (newPassword.length < 6) errors.push('Yeni şifre en az 6 karakter olmalıdır.');
            else user.password = await bcrypt.hash(newPassword, 10);
        }
        if (errors.length) return res.status(422).render('student/profile', { title: 'Profilim', user, errors });

        await user.save();
        req.session.fullname = user.fullname;
        req.session.message = { text: 'Profiliniz güncellendi.', class: 'success' };
        res.redirect('/ogrenci/profil');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            const user = await User.findByPk(req.session.userId);
            return res.status(422).render('student/profile', {
                title: 'Profilim', user, errors: err.errors.map(e => e.message)
            });
        }
        next(err);
    }
};
