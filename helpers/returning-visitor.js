// İLGİLENEN ZİYARETÇİYİ HATIRLAMA
// İletişim formunu "Bilgilerimi hatırla" işaretli gönderenin adı, e-postası ve telefonu tarayıcısında
// 1 yıllık bir cookie'de tutulur. Tekrar gelince form dolu açılır. "Beni unut" derse silinir. Yazan: controllers/contact.js, okuyan: middlewares/locals.js
const COOKIE = 'ilgilenen';
const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

function read(req) {
    try {
        const { name = '', email, phone = '' } = JSON.parse(req.cookies[COOKIE]);
        return email ? { name, email, phone } : null;
    } catch {
        return null;   // cookie yok ya da bozuk
    }
}

function remember(res, { name, email, phone = '' }) {
    res.cookie(COOKIE, JSON.stringify({ name, email, phone }), {
        maxAge: ONE_YEAR,
        httpOnly: true,                                    // JavaScript okuyamaz
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production'      // canlıda sadece HTTPS
    });
}

const forget = res => res.clearCookie(COOKIE);

module.exports = { read, remember, forget };
