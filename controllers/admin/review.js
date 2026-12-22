// ADMIN - REFERANS YORUMLARI: hangisinin sitede görüneceğine yönetici karar verir
const { Review } = require('../../models');

exports.list = async (req, res) => {   // GET /admin/reviews
    const all = await Review.findAll({ order: [['createdAt', 'DESC']] });
    // Onay bekleyenler en üstte
    const waiting = all.filter(r => r.status === 'Bekliyor');
    const others = all.filter(r => r.status !== 'Bekliyor');
    res.render('admin/review-list', {
        title: 'Öğrenci Yorumları', reviews: [...waiting, ...others],
        link: `${req.protocol}://${req.get('host')}/yorum-yaz`   // öğrencilere gönderilecek link
    });
};

exports.post_status = async (req, res) => {   // POST /admin/reviews/:id/status
    const { status } = req.body;
    const review = await Review.findByPk(req.params.id);
    if (review && ['Yayında', 'Gizli'].includes(status)) {
        await review.update({ status });
        const text = status === 'Yayında' ? 'Yorum yayına alındı.' : 'Yorum sitede gösterilmeyecek.';
        req.session.message = { text, class: 'success' };
    } else {
        req.session.message = { text: 'İşlem yapılamadı.', class: 'danger' };
    }
    res.redirect('/admin/reviews');
};

exports.post_delete = async (req, res) => {   // POST /admin/reviews/:id/delete
    await Review.destroy({ where: { id: req.params.id } });
    req.session.message = { text: 'Yorum silindi.', class: 'warning' };
    res.redirect('/admin/reviews');
};
