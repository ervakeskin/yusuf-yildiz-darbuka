// ADMIN - ÖĞRENCİ MATERYALLERİ YÖNETİMİ
const { LessonMaterial } = require('../../models');
const formErrors = require('../../helpers/form-errors');

// Formdan alınacak alanlar
function readForm(body) {
    return {
        title: body.title, description: body.description, level: body.level, youtubeUrl: body.youtubeUrl || null
    };
}

exports.list = async (req, res) => {   // GET /admin/materials
    const materials = await LessonMaterial.findAll({ order: [['createdAt', 'ASC']] });
    res.render('admin/material-list', { title: 'Ders Materyalleri', materials });
};

exports.get_create = (req, res) => {   // GET /admin/materials/create
    res.render('admin/material-form', { title: 'Materyal Ekle', material: { level: 'Başlangıç' }, errors: [] });
};

exports.post_create = async (req, res) => {   // POST /admin/materials/create
    const material = readForm(req.body);
    try {
        await LessonMaterial.create(material);
    } catch (err) {
        return res.status(422).render('admin/material-form', { title: 'Materyal Ekle', material, errors: formErrors(err) });
    }
    req.session.message = { text: 'Materyal eklendi.', class: 'success' };
    res.redirect('/admin/materials');
};

exports.get_edit = async (req, res) => {   // GET /admin/materials/:id
    const material = await LessonMaterial.findByPk(req.params.id);
    if (!material) return res.redirect('/admin/materials');
    res.render('admin/material-form', { title: 'Materyal Düzenle', material, errors: [] });
};

exports.post_edit = async (req, res) => {   // POST /admin/materials/:id
    const data = readForm(req.body);
    try {
        await LessonMaterial.update(data, { where: { id: req.params.id } });
    } catch (err) {
        return res.status(422).render('admin/material-form', {
            title: 'Materyal Düzenle', material: { ...data, id: req.params.id }, errors: formErrors(err)
        });
    }
    req.session.message = { text: 'Materyal güncellendi.', class: 'success' };
    res.redirect('/admin/materials');
};

exports.post_delete = async (req, res) => {   // POST /admin/materials/:id/delete
    await LessonMaterial.destroy({ where: { id: req.params.id } });
    req.session.message = { text: 'Materyal silindi.', class: 'warning' };
    res.redirect('/admin/materials');
};
