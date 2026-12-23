// ZİYARETÇİ SAYACI
// 1) Ziyaretçi ilk kez geldiyse session'ında "counted" yoktur -> bugünün satırı 1 artırılır.
// 2) Session'a counted = true yazılır -> sayfayı yenilese de tekrar sayılmaz.
// 3) Aynı IP 2 saat içinde tekrar gelirse (gizli pencere, başka tarayıcı) yine sayılmaz.
// 4) Bugünkü ve toplam sayı res.locals ile her sayfanın altına (footer) gider.
const { Visit } = require('../models');
const isBrowser = require('../helpers/is-browser');

const TWO_HOURS = 2 * 60 * 60 * 1000;
const lastCounted = new Map();   // IP -> son sayılma zamanı (bellekte durur, sunucu yeniden başlayınca sıfırlanır)

// Bu IP son 2 saat içinde sayıldı mı?
function countedRecently(ip) {
    // Süresi dolan IP'leri sil, Map sürekli büyümesin
    for (const [key, time] of lastCounted) {
        if (Date.now() - time >= TWO_HOURS) lastCounted.delete(key);
    }
    return lastCounted.has(ip);
}

module.exports = async (req, res, next) => {
    const date = new Date().toISOString().slice(0, 10);   // '2026-12-23'

    if (!req.session.counted && isBrowser(req) && !countedRecently(req.ip)) {
        req.session.counted = true;
        lastCounted.set(req.ip, Date.now());   // bu IP'nin 2 saati şimdi başladı
        const [row] = await Visit.findOrCreate({ where: { date } });   // bugünün satırı yoksa oluştur
        await row.increment('count');
    }

    const today = await Visit.findOne({ where: { date } });
    const total = await Visit.sum('count');
    res.locals.visitors = { today: today ? today.count : 0, total: total || 0 };
    next();
};
