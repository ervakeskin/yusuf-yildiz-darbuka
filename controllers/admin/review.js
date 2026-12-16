// ADMIN - REFERANS YORUMLARI: hangisinin sitede görüneceğine yönetici karar verir
const { Review } = require('../../models');

exports.list = async (req, res, next) => {
    try {
        const reviews = await Review.findAll({ order: [['createdAt', 'DESC']] });
        // Onay bekleyenler en üstte
        reviews.sort((a, b) => (b.status === 'Bekliyor') - (a.status === 'Bekliyor'));
        const link = `${req.protocol}://${req.get('host')}/yorum-yaz`; // öğrencilere gönderilecek link
        res.render('admin/review-list', { title: 'Öğrenci Yorumları', reviews, link });
    } catch (err) { next(err); }
};

exports.post_status = async (req, res, next) => {
    try {
        const { status } = req.body;
        const review = await Review.findByPk(req.params.id);
        if (review && ['Yayında', 'Gizli'].includes(status)) {
            await review.update({ status });
            req.session.message = {
                text: status === 'Yayında' ? 'Yorum yayına alındı.' : 'Yorum sitede gösterilmeyecek.', class: 'success'
            };
        } else {
            req.session.message = { text: 'İşlem yapılamadı.', class: 'danger' };
        }
        res.redirect('/admin/reviews');
    } catch (err) { next(err); }
};

exports.post_delete = async (req, res, next) => {
    try {
        await Review.destroy({ where: { id: req.params.id } });
        req.session.message = { text: 'Yorum silindi.', class: 'warning' };
        res.redirect('/admin/reviews');
    } catch (err) { next(err); }
};
