// ADMIN - SLIDER YÖNETİMİ (listele / ekle / düzenle / sil)
// Burada eklenen kayıtlar controllers/home.js -> index ile ana sayfaya gider.
const { Slider } = require('../../models');
const { deleteImage } = require('../../helpers/image-upload');
const formErrors = require('../../helpers/form-errors');

// Formdan alınacak alanlar
function readForm(body) {
    return {
        title: body.title,
        subtitle: body.subtitle,
        buttonText: body.buttonText,
        link: body.link,
        order: parseInt(body.order) || 0,
        isActive: body.isActive === 'on'   // checkbox işaretliyse "on" gelir
    };
}

exports.list = async (req, res) => {   // GET /admin/sliders
    const sliders = await Slider.findAll({ order: [['order', 'ASC']] });
    res.render('admin/slider-list', { title: 'Slider Yönetimi', sliders });
};

exports.get_create = (req, res) => {   // GET /admin/sliders/create
    res.render('admin/slider-form', { title: 'Slider Ekle', slider: { isActive: true, order: 0 }, errors: [] });
};

exports.post_create = async (req, res) => {   // POST /admin/sliders/create
    const slider = readForm(req.body);
    const showErrors = errors => res.status(422).render('admin/slider-form', { title: 'Slider Ekle', slider, errors });
    if (!req.file) return showErrors(['Resim seçmelisiniz.']);

    slider.image = '/uploads/' + req.file.filename;   // multer'ın kaydettiği dosya
    try {
        await Slider.create(slider);
    } catch (err) {
        deleteImage(slider.image);                     // kayıt olmadıysa resim de kalmasın
        delete slider.image;
        return showErrors(formErrors(err));
    }
    req.session.message = { text: 'Slider eklendi.', class: 'success' };
    res.redirect('/admin/sliders');
};

exports.get_edit = async (req, res) => {   // GET /admin/sliders/:id
    const slider = await Slider.findByPk(req.params.id);
    if (!slider) return res.redirect('/admin/sliders');
    res.render('admin/slider-form', { title: 'Slider Düzenle', slider, errors: [] });
};

exports.post_edit = async (req, res) => {   // POST /admin/sliders/:id
    const slider = await Slider.findByPk(req.params.id);
    if (!slider) return res.redirect('/admin/sliders');

    const data = readForm(req.body);
    const oldImage = slider.image;
    if (req.file) data.image = '/uploads/' + req.file.filename;   // yeni resim seçildiyse
    try {
        await slider.update(data);
    } catch (err) {
        return res.status(422).render('admin/slider-form', {
            title: 'Slider Düzenle', slider: { ...readForm(req.body), id: req.params.id }, errors: formErrors(err)
        });
    }
    if (req.file) deleteImage(oldImage);
    req.session.message = { text: 'Slider güncellendi.', class: 'success' };
    res.redirect('/admin/sliders');
};

exports.post_delete = async (req, res) => {   // POST /admin/sliders/:id/delete
    const slider = await Slider.findByPk(req.params.id);
    if (slider) {
        await slider.destroy();
        deleteImage(slider.image);
    }
    req.session.message = { text: 'Slider silindi.', class: 'warning' };
    res.redirect('/admin/sliders');
};
