// İLETİŞİM SAYFASI ve FORMU
const { ContactMessage } = require('../models');
const site = require('../helpers/site-info');
const visitor = require('../helpers/returning-visitor');
const formErrors = require('../helpers/form-errors');
const { joinPhone } = require('../helpers/phone');

// Daha önce yazan ziyaretçinin bilgileri cookie'den gelir, form dolu açılır
exports.get_contact = (req, res) => {   // GET /iletisim
    res.render('contact', { title: 'İletişim', site, values: { ...res.locals.returning, rememberMe: true }, errors: [] });
};

// CSRF token'ı app.js'de zaten doğrulandı. Alan kontrolleri models/contact-message.js içinde.
exports.post_contact = async (req, res) => {   // POST /iletisim
    const { name, email, message, rememberMe } = req.body;
    const phone = joinPhone(req.body.phoneCode, req.body.phone);   // ülke kodu + numara
    let saved;
    try {
        saved = await ContactMessage.create({ name, email, phone, message });
    } catch (err) {
        // Form, yazılanlar kaybolmadan hata mesajlarıyla tekrar gösterilir
        return res.status(422).render('contact', { title: 'İletişim', site, values: { ...req.body, phone }, errors: formErrors(err) });
    }

    if (rememberMe) visitor.remember(res, { name, email: saved.email, phone });
    else visitor.forget(res);

    // Özel teşekkür. Yazılan e-posta veritabanında ARANMAZ: başkasının e-postasını yazan kişi onun
    // öğrenci olduğunu ya da adını öğrenemesin. Daha önce yazdığını bu tarayıcının cookie'sinden,
    // öğrenci olduğunu giriş yaptığı session'dan anlarız.
    let text = 'Mesajınız iletildi, en kısa sürede dönüş yapılacaktır.';
    if (res.locals.returning) text = `Tekrar yazdığın için teşekkürler, ${name}! Önceki mesajlarınla birlikte değerlendirip dönüş yapacağız.`;
    if (req.session.isAuth) text = `Mesajın iletildi, ${req.session.fullname}. En kısa sürede dönüş yapılacak.`;

    req.session.message = { text, class: 'success' };
    res.redirect('/iletisim');
};

// POST /iletisim/unut -> hatırlanan bilgileri bu tarayıcıdan sil
exports.post_forget = (req, res) => {
    visitor.forget(res);
    req.session.message = { text: 'Bilgilerin bu tarayıcıdan silindi.', class: 'info' };
    res.redirect('/iletisim');
};
