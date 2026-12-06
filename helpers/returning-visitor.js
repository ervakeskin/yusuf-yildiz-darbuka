// DAHA ÖNCE İLGİLENEN ZİYARETÇİYİ HATIRLAMA
// İletişim formunu "Bilgilerimi hatırla" işaretli gönderen kişinin adı, e-postası ve telefonu
// tarayıcısında 1 yıllık bir cookie'de tutulur. Tekrar geldiğinde formlar dolu gelir ve
// "Tekrar hoş geldin" denir. Cookie httpOnly'dir (JavaScript okuyamaz) ve kişi "Beni unut" diyebilir.
// Aynı kişi admin tarafında e-postasından tanınır: /admin/leads (İlgilenenler).
const COOKIE = 'ilgilenen';
const ONE_YEAR = 365 * 24 * 60 * 60 * 1000;

function read(req) {
    try {
        const v = JSON.parse(req.cookies[COOKIE] || 'null');
        return v && typeof v.email === 'string' ? { name: String(v.name || ''), email: v.email, phone: String(v.phone || '') } : null;
    } catch {
        return null;
    }
}

function remember(res, { name, email, phone }) {
    res.cookie(COOKIE, JSON.stringify({ name, email: String(email).toLowerCase(), phone: phone || '' }), {
        maxAge: ONE_YEAR, httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production'
    });
}

function forget(res) {
    res.clearCookie(COOKIE);
}

module.exports = { read, remember, forget };
