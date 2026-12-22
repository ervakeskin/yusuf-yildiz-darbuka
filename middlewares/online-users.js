// ONLINE KULLANICI SAYISI
// Session'lar veritabanındaki "Sessions" tablosunda durur. Her sayfa açılışında session'a lastSeen
// yazılır; session değiştiği için satırın updatedAt sütunu yenilenir.
// Online = son 5 dakika içinde güncellenmiş session sayısı.
const { Op } = require('sequelize');
const isBrowser = require('../helpers/is-browser');

const FIVE_MINUTES = 5 * 60 * 1000;

module.exports = sessionStore => async (req, res, next) => {
    if (isBrowser(req)) req.session.lastSeen = Date.now();

    const count = await sessionStore.sessionModel.count({
        where: {
            updatedAt: { [Op.gt]: new Date(Date.now() - FIVE_MINUTES) },   // gt: daha büyük (daha yeni)
            data: { [Op.like]: '%"lastSeen"%' }                            // botları sayma
        }
    });
    res.locals.onlineCount = Math.max(count, 1);   // ilk ziyarette kendi session'ı henüz yazılmamıştır
    next();
};
