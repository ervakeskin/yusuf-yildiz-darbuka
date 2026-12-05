// ZİYARETÇİ SAYACI
// Mantık: Bir ziyaretçi siteye ilk geldiğinde session'ında "counted" bayrağı yoktur.
//  -> Visit tablosunda bugünün satırı bulunur/oluşturulur ve count 1 artırılır,
//  -> session'a counted = true yazılır. Sayfayı yenilese de tekrar sayılmaz.
// Sonra bugünkü ve toplam ziyaretçi res.locals.visitors ile footer'a gönderilir.
// Sadece gerçek tarayıcıdan gelen sayfa istekleri sayılır (botlar, curl, sağlık kontrolleri sayılmaz).
const { Visit } = require('../models');

function isBrowserPage(req) {
    const ua = req.get('user-agent') || '';
    return req.method === 'GET' && /Mozilla/.test(ua) && !/bot|crawl|spider/i.test(ua) &&
        (req.get('accept') || '').includes('text/html');
}

const visitorCounter = async (req, res, next) => {
    try {
        const today = new Date().toISOString().slice(0, 10); // '2026-12-23'

        if (!req.session.counted && isBrowserPage(req)) {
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

module.exports = visitorCounter;
module.exports.isBrowserPage = isBrowserPage;
