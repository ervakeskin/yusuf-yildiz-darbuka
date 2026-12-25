// ORTAK EJS DEĞİŞKENLERİ
// res.locals'a yazılan her değer BÜTÜN .ejs sayfalarında kullanılabilir; her controller'da tekrar
// göndermeye gerek kalmaz. Örn: nav.ejs içinde <% if (isAuth) { %> ile menü değişir.
const visitor = require('../helpers/returning-visitor');
const { phoneCodes, splitPhone } = require('../helpers/phone');

// "Geri" butonunun adresi: "/admin/sliders/3" -> "/admin/sliders",  "/egitmen" -> "/"
function parentPath(path) {
    if (path === '/') return null;                        // ana sayfada geri butonu yok
    const parts = path.split('/').filter(Boolean);        // ['admin', 'sliders', '3']
    parts.pop();                                          // son parçayı at
    const parent = '/' + parts.join('/');
    return parent === '/auth' ? '/' : parent;             // /auth diye bir sayfa yok
}

module.exports = (req, res, next) => {
    // Giriş yapan kişi (controllers/auth.js session'a yazar)
    res.locals.isAuth = !!req.session.isAuth;
    res.locals.fullname = req.session.fullname || '';
    res.locals.roles = req.session.roles || [];
    res.locals.isAdmin = res.locals.roles.includes('admin');

    // Sayfa bilgisi
    res.locals.currentPath = req.path;                    // menüde aktif sayfayı işaretlemek için
    res.locals.backUrl = parentPath(req.path);

    // Telefon kutusu için (views/partials/phone-field.ejs)
    res.locals.phoneCodes = phoneCodes;
    res.locals.splitPhone = splitPhone;

    // Cookie'lerden gelenler
    res.locals.rememberEmail = req.cookies.rememberEmail || '';   // "Beni hatırla"
    res.locals.returning = visitor.read(req);                      // daha önce iletişim formu dolduran

    // Tek seferlik mesajlar: gösterilir ve session'dan silinir
    res.locals.message = req.session.message || null;
    res.locals.loginError = req.session.loginError || null;
    delete req.session.message;
    delete req.session.loginError;

    // Sonraki middleware'ler gerçek değerleri yazar; hata sayfası önce açılırsa boş kalmasın
    res.locals.csrfToken = '';
    res.locals.visitors = { today: 0, total: 0 };
    res.locals.onlineCount = 1;
    next();
};
