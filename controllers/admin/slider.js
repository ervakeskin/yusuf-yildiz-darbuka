// ADMIN - SLIDER YÖNETİMİ (listele / ekle / düzenle / sil)
// Burada eklenen kayıtlar controllers/home.js -> index ile ana sayfaya gider.
const { Slider } = require('../../models');
const { deleteImage } = require('../../helpers/image-upload');

const form = (body) => ({
    title: body.title,
    subtitle: body.subtitle,
    buttonText: body.buttonText,
    link: body.link,
    order: parseInt(body.order) || 0,
    isActive: body.isActive === 'on'   // checkbox işaretliyse "on" gelir
});

exports.list = async (req, res, next) => {
    try {
        const sliders = await Slider.findAll({ order: [['order', 'ASC']] });
        res.render('admin/slider-list', { title: 'Slider Yönetimi', sliders });
    } catch (err) { next(err); }
};

exports.get_create = (req, res) => {
    res.render('admin/slider-form', { title: 'Slider Ekle', slider: { isActive: true, order: 0 }, errors: [] });
};

exports.post_create = async (req, res, next) => {
    const data = form(req.body);
    try {
        if (!req.file) {
            return res.status(422).render('admin/slider-form', { title: 'Slider Ekle', slider: data, errors: ['Resim seçmelisiniz.'] });
        }
        data.image = '/uploads/' + req.file.filename; // multer'ın kaydettiği dosya
        await Slider.create(data);
        req.session.message = { text: 'Slider eklendi.', class: 'success' };
        res.redirect('/admin/sliders');
    } catch (err) {
        if (req.file) deleteImage('/uploads/' + req.file.filename);
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('admin/slider-form', { title: 'Slider Ekle', slider: data, errors: err.errors.map(e => e.message) });
        }
        next(err);
    }
};

exports.get_edit = async (req, res, next) => {
    try {
        const slider = await Slider.findByPk(req.params.id);
        if (!slider) return res.redirect('/admin/sliders');
        res.render('admin/slider-form', { title: 'Slider Düzenle', slider, errors: [] });
    } catch (err) { next(err); }
};

exports.post_edit = async (req, res, next) => {
    try {
        const slider = await Slider.findByPk(req.params.id);
        if (!slider) return res.redirect('/admin/sliders');
        const oldImage = slider.image;
        slider.set(form(req.body));
        if (req.file) slider.image = '/uploads/' + req.file.filename; // yeni resim seçildiyse
        await slider.save();
        if (req.file) deleteImage(oldImage);
        req.session.message = { text: 'Slider güncellendi.', class: 'success' };
        res.redirect('/admin/sliders');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            const slider = { ...form(req.body), id: req.params.id };
            return res.status(422).render('admin/slider-form', { title: 'Slider Düzenle', slider, errors: err.errors.map(e => e.message) });
        }
        next(err);
    }
};

exports.post_delete = async (req, res, next) => {
    try {
        const slider = await Slider.findByPk(req.params.id);
        if (slider) {
            await slider.destroy();
            deleteImage(slider.image);
        }
        req.session.message = { text: 'Slider silindi.', class: 'warning' };
        res.redirect('/admin/sliders');
    } catch (err) { next(err); }
};
