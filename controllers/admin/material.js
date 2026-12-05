// ADMIN - ÖĞRENCİ MATERYALLERİ YÖNETİMİ
const { LessonMaterial } = require('../../models');

const form = (b) => ({
    title: b.title, description: b.description, level: b.level,
    youtubeUrl: b.youtubeUrl || null
});

exports.list = async (req, res, next) => {
    try {
        const materials = await LessonMaterial.findAll({ order: [['createdAt', 'ASC']] });
        res.render('admin/material-list', { title: 'Ders Materyalleri', materials });
    } catch (err) { next(err); }
};

exports.get_create = (req, res) => {
    res.render('admin/material-form', { title: 'Materyal Ekle', material: { level: 'Başlangıç' }, errors: [] });
};

exports.post_create = async (req, res, next) => {
    const data = form(req.body);
    try {
        await LessonMaterial.create(data);
        req.session.message = { text: 'Materyal eklendi.', class: 'success' };
        res.redirect('/admin/materials');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('admin/material-form', { title: 'Materyal Ekle', material: data, errors: err.errors.map(e => e.message) });
        }
        next(err);
    }
};

exports.get_edit = async (req, res, next) => {
    try {
        const material = await LessonMaterial.findByPk(req.params.id);
        if (!material) return res.redirect('/admin/materials');
        res.render('admin/material-form', { title: 'Materyal Düzenle', material, errors: [] });
    } catch (err) { next(err); }
};

exports.post_edit = async (req, res, next) => {
    const data = form(req.body);
    try {
        await LessonMaterial.update(data, { where: { id: req.params.id }, validate: true });
        req.session.message = { text: 'Materyal güncellendi.', class: 'success' };
        res.redirect('/admin/materials');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('admin/material-form', { title: 'Materyal Düzenle', material: { ...data, id: req.params.id }, errors: err.errors.map(e => e.message) });
        }
        next(err);
    }
};

exports.post_delete = async (req, res, next) => {
    try {
        await LessonMaterial.destroy({ where: { id: req.params.id } });
        req.session.message = { text: 'Materyal silindi.', class: 'warning' };
        res.redirect('/admin/materials');
    } catch (err) { next(err); }
};
