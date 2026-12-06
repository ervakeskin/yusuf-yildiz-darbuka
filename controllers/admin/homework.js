// ADMIN: ÖĞRENCİ ÖDEVLERİ  (/admin/homeworks)  - eğitmen videoları izler, geri bildirim yazar
const { Homework, User } = require('../../models');
const { config, deleteVideo } = require('../../helpers/video-storage');
const { decorate, sendVideo } = require('../homework');

exports.list = async (req, res, next) => {
    try {
        const homeworks = await Homework.findAll({
            include: { model: User, attributes: ['fullname', 'email'] },
            order: [['createdAt', 'DESC']]
        });
        const list = homeworks.map(decorate);
        const totalMb = list.reduce((t, h) => t + Number(h.sizeMb), 0).toFixed(1);
        res.render('admin/homework-list', { title: 'Öğrenci Ödevleri', homeworks: list, totalMb, config });
    } catch (err) {
        next(err);
    }
};

exports.detail = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id, { include: { model: User, attributes: ['fullname', 'email'] } });
        if (!hw) return res.status(404).render('error/404', { title: 'Ödev Bulunamadı' });
        res.render('admin/homework-detail', { title: hw.title, hw: decorate(hw) });
    } catch (err) {
        next(err);
    }
};

// Admin her ödevin videosunu izleyebilir (userId filtresi yok)
exports.video = async (req, res, next) => {
    try {
        const hw = await Homework.findByPk(req.params.id);
        if (!hw) return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        sendVideo(res, hw, next);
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
            deleteVideo(hw.fileName);
            await hw.destroy();
            req.session.message = { text: 'Ödev ve videosu silindi.', class: 'warning' };
        }
        res.redirect('/admin/homeworks');
    } catch (err) {
        next(err);
    }
};
