// İLETİŞİM SAYFASI ve FORMU
const { ContactMessage } = require('../models');
const site = require('../helpers/site-info');

exports.get_contact = (req, res) => {
    res.render('contact', { title: 'İletişim', site, values: {}, errors: [] });
};

// Form POST edildiğinde: csurf token'ı zaten app.js'de doğrulandı.
// Sequelize model doğrulaması (models/contact-message.js) hatalıysa form eski değerlerle geri döner.
exports.post_contact = async (req, res, next) => {
    const { name, email, phone, message } = req.body;
    try {
        await ContactMessage.create({ name, email, phone, message });
        req.session.message = { text: 'Mesajınız iletildi, en kısa sürede dönüş yapılacaktır.', class: 'success' };
        res.redirect('/iletisim');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('contact', {
                title: 'İletişim', site,
                values: { name, email, phone, message },
                errors: err.errors.map(e => e.message)
            });
        }
        next(err);
    }
};
