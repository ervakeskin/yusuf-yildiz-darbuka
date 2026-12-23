// ONLINE KULLANICI SAYISI
// Session'lar veritabanındaki "Sessions" tablosunda durur. Her sayfa açılışında session'a lastSeen
// yazılır; session değiştiği için satırın updatedAt sütunu yenilenir.
// Online = GİRİŞ YAPMIŞ ve son 5 dakika içinde güncellenmiş session sayısı (ziyaretçiler sayılmaz).
// Çıkışta session silindiği için (controllers/auth.js -> post_logout) sayı hemen düşer.
const { Op } = require('sequelize');
const isBrowser = require('../helpers/is-browser');

const FIVE_MINUTES = 5 * 60 * 1000;

module.exports = sessionStore => async (req, res, next) => {
    if (isBrowser(req)) req.session.lastSeen = Date.now();

    const count = await sessionStore.sessionModel.count({
        where: {
            updatedAt: { [Op.gt]: new Date(Date.now() - FIVE_MINUTES) },   // gt: daha büyük (daha yeni)
            data: { [Op.like]: '%"isAuth":true%' }                         // sadece giriş yapanlar
        }
    });
    res.locals.onlineCount = count;   // footer.ejs ve admin panelinde gösterilir
    next();
};
