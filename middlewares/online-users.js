// ONLINE KULLANICI SAYISI
// Session'lar veritabanındaki "Sessions" tablosunda tutulur (connect-session-sequelize).
// Her istekte session'a lastSeen yazıyoruz; session değiştiği için store kaydı günceller
// ve satırın updatedAt sütunu yenilenir.
// Online sayısı = updatedAt'i SON 5 DAKİKA içinde olan ve lastSeen bilgisi olan
// (yani gerçek tarayıcıyla gezen) session sayısı.
const { Op } = require('sequelize');
const { isBrowserPage } = require('./visitor-counter');

const ONLINE_WINDOW = 5 * 60 * 1000; // 5 dakika

module.exports = (store) => async (req, res, next) => {
    try {
        if (isBrowserPage(req)) req.session.lastSeen = Date.now();
        const since = new Date(Date.now() - ONLINE_WINDOW);
        const count = await store.sessionModel.count({
            where: { updatedAt: { [Op.gt]: since }, data: { [Op.like]: '%"lastSeen"%' } }
        });
        // Bu isteğin session'ı henüz kaydedilmemiş olabilir (ilk ziyaret); en az 1 göster
        res.locals.onlineCount = Math.max(count, 1);
        next();
    } catch (err) {
        next(err);
    }
};
