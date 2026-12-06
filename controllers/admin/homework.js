// ADMIN: TESLİMLER  (/admin/homeworks)  - eğitmen videoları izler, geri bildirim yazar
const { Homework, User, Role, Assignment } = require('../../models');
const storage = require('../../helpers/video-storage');
const subscription = require('../../helpers/subscription');
const { decorate } = require('../homework');

const withUser = [
    { model: User, attributes: ['id', 'fullname', 'email', 'subscriptionEnd'], include: Role },
    { model: Assignment, attributes: ['id', 'title'] }
];

exports.list = async (req, res, next) => {
    try {
        const homeworks = await Homework.findAll({ include: withUser, order: [['createdAt', 'DESC']] });
        const list = homeworks.map(h => {
            const d = decorate(h);
            d.sub = subscription.status(d.user);
            return d;
        });
        const totalMb = list.reduce((t, h) => t + Number(h.sizeMb), 0).toFixed(1);
        res.render('admin/homework-list', {
            title: 'Teslimler', homeworks: list, totalMb,
            config: { ...storage.config, ...subscription.config }
        });
    } catch (err) {
        next(err);
    }
};

exports.detail = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id, { include: withUser });
        if (!hw) return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });
        const d = decorate(hw);
        d.sub = subscription.status(d.user);
        res.render('admin/homework-detail', { title: hw.title, hw: d });
    } catch (err) {
        next(err);
    }
};

// Admin her ödevin videosunu izleyebilir (userId filtresi yok)
exports.video = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        storage.serveVideo(res, hw, next);
    } catch (err) {
        next(err);
    }
};

// Geri bildirim kaydedilince durum "İncelendi" olur, öğrenci panelinde görünür
exports.post_feedback = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (!hw) return res.redirect('/admin/homeworks');
        hw.feedback = (req.body.feedback || '').trim();
        hw.status = hw.feedback ? 'İncelendi' : 'İnceleme bekliyor';
        hw.reviewedAt = hw.feedback ? new Date() : null;
        await hw.save();
        req.session.message = { text: 'Geri bildirim kaydedildi.', class: 'success' };
        res.redirect(`/admin/homeworks/${hw.id}`);
    } catch (err) {
        next(err);
    }
};

exports.post_delete = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (hw) {
            await storage.deleteVideo(hw.fileName);
            await hw.destroy();
            req.session.message = { text: 'Ödev ve videosu silindi.', class: 'warning' };
        }
        res.redirect('/admin/homeworks');
    } catch (err) {
        next(err);
    }
};
