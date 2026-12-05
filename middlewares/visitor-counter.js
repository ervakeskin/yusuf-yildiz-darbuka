// ZİYARETÇİ SAYACI
// Mantık: Bir ziyaretçi siteye ilk geldiğinde session'ında "counted" bayrağı yoktur.
//  -> Visit tablosunda bugünün satırı bulunur/oluşturulur ve count 1 artırılır,
//  -> session'a counted = true yazılır. Sayfayı yenilese de tekrar sayılmaz.
// Sonra bugünkü ve toplam ziyaretçi res.locals.visitors ile footer'a gönderilir.
const { Visit } = require('../models');

module.exports = async (req, res, next) => {
    try {
        const today = new Date().toISOString().slice(0, 10); // '2026-12-23'

        if (!req.session.counted) {
            req.session.counted = true;
            const [visit] = await Visit.findOrCreate({ where: { date: today }, defaults: { count: 0 } });
            await visit.increment('count');
        }

        const todayRow = await Visit.findOne({ where: { date: today } });
        const total = (await Visit.sum('count')) || 0;
        res.locals.visitors = { today: todayRow ? todayRow.count : 0, total };
        next();
    } catch (err) {
        next(err);
    }
};
