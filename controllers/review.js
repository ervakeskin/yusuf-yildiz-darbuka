// REFERANS YORUMLARI (herkese açık taraf)
const { Review } = require('../models');
const formErrors = require('../helpers/form-errors');

const TEN_MINUTES = 10 * 60 * 1000;

// GET /yorumlar -> SADECE yöneticinin yayına aldığı yorumlar
exports.list = async (req, res) => {
    const reviews = await Review.findAll({ where: { status: 'Yayında' }, order: [['createdAt', 'DESC']] });
    res.render('reviews', { title: 'Öğrenci Yorumları', reviews });
};

// GET /yorum-yaz -> öğrencilere gönderilen link. Giriş gerekmez; giriş yapmış öğrencinin adı dolu gelir.
exports.get_create = (req, res) => {
    const sent = req.session.reviewSent;   // az önce gönderdiyse form yerine teşekkür gösterilir
    delete req.session.reviewSent;
    const name = res.locals.isAdmin ? '' : req.session.fullname;
    res.render('review-form', { title: 'Yorum Yaz', sent, values: { name }, errors: [] });
};

// POST /yorum-yaz
exports.post_create = async (req, res) => {
    const { name, rating, text, website } = req.body;
    const showErrors = (status, errors) =>
        res.status(status).render('review-form', { title: 'Yorum Yaz', sent: false, values: req.body, errors });

    // "website" kutusu sayfada görünmez, onu sadece spam botları doldurur.
    // Bot anlamasın diye teşekkür gösterilir ama yorum kaydedilmez.
    if (website) {
        req.session.reviewSent = true;
        return res.redirect('/yorum-yaz');
    }
    // Aynı kişi art arda yorum gönderemesin
    if (Date.now() - (req.session.reviewAt || 0) < TEN_MINUTES) {
        return showErrors(429, ['Az önce bir yorum gönderdin. Yenisi için birkaç dakika bekle.']);
    }
    try {
        // Sadece bu üç alan alınır. status alınmaz -> kimse kendi yorumunu yayına alamaz.
        await Review.create({ name, rating: rating || null, text });
    } catch (err) {
        return showErrors(422, formErrors(err));
    }
    req.session.reviewAt = Date.now();
    req.session.reviewSent = true;
    res.redirect('/yorum-yaz');
};
