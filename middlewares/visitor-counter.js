// ZİYARETÇİ SAYACI
// 1) Ziyaretçi ilk kez geldiyse session'ında "counted" yoktur -> bugünün satırı 1 artırılır.
// 2) Session'a counted = true yazılır -> sayfayı yenilese de tekrar sayılmaz.
// 3) Bugünkü ve toplam sayı res.locals ile her sayfanın altına (footer) gider.
const { Visit } = require('../models');
const isBrowser = require('../helpers/is-browser');

module.exports = async (req, res, next) => {
    const date = new Date().toISOString().slice(0, 10);   // '2026-12-23'

    if (!req.session.counted && isBrowser(req)) {
        req.session.counted = true;
        const [row] = await Visit.findOrCreate({ where: { date } });   // bugünün satırı yoksa oluştur
        await row.increment('count');
    }

    const today = await Visit.findOne({ where: { date } });
    const total = await Visit.sum('count');
    res.locals.visitors = { today: today ? today.count : 0, total: total || 0 };
    next();
};
