// İLETİŞİM SAYFASI ve FORMU
const { ContactMessage, User } = require('../models');
const site = require('../helpers/site-info');
const visitor = require('../helpers/returning-visitor');

// Daha önce yazan ziyaretçinin bilgileri form alanlarına dolu gelir
exports.get_contact = (req, res) => {
    const r = res.locals.returning || {};
    res.render('contact', { title: 'İletişim', site, values: { name: r.name, email: r.email, phone: r.phone, rememberMe: true }, errors: [] });
};

// Form POST edildiğinde: csurf token'ı zaten app.js'de doğrulandı.
// Sequelize model doğrulaması (models/contact-message.js) hatalıysa form eski değerlerle geri döner.
exports.post_contact = async (req, res, next) => {
    const { name, email, phone, message, rememberMe } = req.body;
    try {
        const msg = await ContactMessage.create({ name, email, phone, message });

        // "Bilgilerimi hatırla" işaretliyse bu tarayıcıda hatırla, değilse unut
        if (rememberMe) visitor.remember(res, { name, email: msg.email, phone });
        else visitor.forget(res);

        // Daha önce yazmış mı / kayıtlı öğrenci mi? -> kişiye özel teşekkür mesajı
        const previous = await ContactMessage.count({ where: { email: msg.email } }) - 1;
        const user = await User.findOne({ where: { email: msg.email } });
        const text = user
            ? `Mesajın iletildi, ${user.fullname}. Kayıtlı öğrencimiz olarak seni tanıdık; en kısa sürede dönüş yapılacak.`
            : previous > 0
                ? `Tekrar yazdığın için teşekkürler, ${name}! Önceki mesajlarınla birlikte değerlendirip dönüş yapacağız.`
                : 'Mesajınız iletildi, en kısa sürede dönüş yapılacaktır.';
        req.session.message = { text, class: 'success' };
        res.redirect('/iletisim');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') {
            return res.status(422).render('contact', {
                title: 'İletişim', site,
                values: { name, email, phone, message, rememberMe },
                errors: err.errors.map(e => e.message)
            });
        }
        next(err);
    }
};

// POST /iletisim/unut -> hatırlanan bilgileri bu tarayıcıdan sil
exports.post_forget = (req, res) => {
    visitor.forget(res);
    req.session.message = { text: 'Bilgilerin bu tarayıcıdan silindi.', class: 'info' };
    res.redirect('/iletisim');
};
