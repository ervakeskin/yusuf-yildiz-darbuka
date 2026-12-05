// ORTAK EJS DEĞİŞKENLERİ (res.locals)
// res.locals'a yazılan her değer, res.render ile çizilen TÜM .ejs sayfalarında
// doğrudan kullanılabilir. Böylece her controller'da tekrar tekrar göndermeyiz.
// Örn: nav.ejs içinde <% if (isAuth) { %> ile giriş yapan kişiye farklı menü gösterilir.
module.exports = (req, res, next) => {
    res.locals.isAuth = !!req.session.isAuth;
    res.locals.fullname = req.session.fullname || '';
    res.locals.roles = req.session.roles || [];
    res.locals.isAdmin = res.locals.roles.includes('admin');
    res.locals.currentPath = req.path;      // menüde aktif sayfayı işaretlemek için
    res.locals.csrfToken = '';              // csurf sonrası gerçek değerle doldurulur (app.js)
    res.locals.visitors = { today: 0, total: 0 }; // sayaç middleware'i doldurur
    res.locals.onlineCount = 1;

    // Tek seferlik bilgi mesajı ("flash"): göster ve session'dan sil
    res.locals.message = req.session.message || null;
    delete req.session.message;
    next();
};
