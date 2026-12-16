// REFERANS YORUMLARI (herkese açık taraf)
const { Review } = require('../models');

const WAIT_MS = 10 * 60 * 1000; // aynı tarayıcıdan 10 dakikada bir yorum

// GET /yorumlar -> SADECE yayındaki yorumlar
exports.list = async (req, res, next) => {
    try {
        const reviews = await Review.findAll({ where: { status: 'Yayında' }, order: [['createdAt', 'DESC']] });
        res.render('reviews', { title: 'Öğrenci Yorumları', reviews });
    } catch (err) { next(err); }
};

// GET /yorum-yaz -> öğrencilere gönderilen link. Giriş gerekmez; giriş yapmışsa adı dolu gelir.
exports.get_create = (req, res) => {
    const sent = !!req.session.reviewSent;   // az önce gönderdiyse form yerine teşekkür gösterilir
    delete req.session.reviewSent;
    const name = req.session.isAuth && !res.locals.isAdmin ? req.session.fullname : '';
    res.render('review-form', { title: 'Yorum Yaz', sent, values: { name }, errors: [] });
};

// POST /yorum-yaz
exports.post_create = async (req, res, next) => {
    const { name, rating, text, website } = req.body;
    const fail = (status, errors) => res.status(status).render('review-form', {
        title: 'Yorum Yaz', sent: false, values: { name, rating, text }, errors
    });
    try {
        // Bal küpü: "website" alanı insanlara görünmez, sadece spam botları doldurur.
        // Bot anlamasın diye teşekkür gösterilir ama hiçbir şey kaydedilmez.
        if (!website) {
            if (req.session.reviewAt && Date.now() - req.session.reviewAt < WAIT_MS) {
                return fail(429, ['Az önce bir yorum gönderdin. Yenisi için birkaç dakika bekle.']);
            }
            // status formdan ALINMAZ: kimse kendi yorumunu yayına alamaz
            await Review.create({ name, rating: rating ? Number(rating) : null, text });
            req.session.reviewAt = Date.now();
        }
        req.session.reviewSent = true;
        res.redirect('/yorum-yaz');
    } catch (err) {
        if (err.name === 'SequelizeValidationError') return fail(422, err.errors.map(e => e.message));
        next(err);
    }
};
