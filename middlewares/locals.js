// ORTAK EJS DEĞİŞKENLERİ (res.locals)
// res.locals'a yazılan her değer, res.render ile çizilen TÜM .ejs sayfalarında
// doğrudan kullanılabilir. Böylece her controller'da tekrar tekrar göndermeyiz.
// Örn: nav.ejs içinde <% if (isAuth) { %> ile giriş yapan kişiye farklı menü gösterilir.
// "/admin/sliders/3" -> "/admin/sliders", "/hakkinda" -> "/", "/" -> null (geri butonu yok)
function parentPath(path) {
    if (path === '/') return null;
    const parts = path.replace(/\/+$/, '').split('/').filter(Boolean);
    parts.pop();
    const parent = '/' + parts.join('/');
    return parent === '/auth' ? '/' : parent;   // /auth sayfası yok, ana sayfaya dön
}

module.exports = (req, res, next) => {
    res.locals.isAuth = !!req.session.isAuth;
    res.locals.fullname = req.session.fullname || '';
    res.locals.roles = req.session.roles || [];
    res.locals.isAdmin = res.locals.roles.includes('admin');
    res.locals.currentPath = req.path;      // menüde aktif sayfayı işaretlemek için
    res.locals.backUrl = parentPath(req.path); // "Geri" butonunun gideceği üst sayfa
    res.locals.csrfToken = '';              // csurf sonrası gerçek değerle doldurulur (app.js)
    res.locals.visitors = { today: 0, total: 0 }; // sayaç middleware'i doldurur
    res.locals.onlineCount = 1;

    // GİRİŞ FORMU (sağ üstteki "Giriş Yap" butonunun açılır menüsü - partials/nav.ejs)
    res.locals.rememberEmail = req.cookies.rememberEmail || '';      // "Beni hatırla" cookie'si
    res.locals.openLogin = req.query.login === '1';                  // ?login=1 -> form otomatik açılır
    const ret = req.query.returnUrl;
    res.locals.loginReturnUrl = typeof ret === 'string' && ret.startsWith('/') && !ret.startsWith('//') ? ret : '';
    res.locals.loginError = req.session.loginError || null;          // hatalı şifre mesajı
    delete req.session.loginError;

    // Tek seferlik bilgi mesajı ("flash"): göster ve session'dan sil
    res.locals.message = req.session.message || null;
    delete req.session.message;
    next();
};
