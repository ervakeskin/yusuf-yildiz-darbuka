// =====================================================================
//  GİRİŞ, BENİ HATIRLA, ÇIKIŞ
//  YETKİ BURADA VERİLİR: doğru şifreyle girenin rolleri session'a yazılır.
//  Sonra middlewares/is-admin.js ve is-student.js bu bilgiye bakarak izin verir.
// =====================================================================
const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const { User, Role } = require('../models');

const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

// Girişten sonra sadece kendi sitemizdeki bir adrese gidilsin (başka siteye yönlendirme engeli). Tarayıcı \ işaretini / gibi okur
function safeReturnUrl(url) {
    const isLocal = typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.includes('\\');
    return isLocal ? url : '';
}

// GET /auth/login -> "Beni hatırla" cookie'si varsa kullanıcı adı dolu gelir
exports.get_login = (req, res) => {
    res.render('auth/login', {
        title: 'Giriş Yap', login: req.cookies.rememberEmail || '', returnUrl: safeReturnUrl(req.query.returnUrl)
    });
};

// POST /auth/login
exports.post_login = async (req, res, next) => {
    const { password, remember } = req.body;
    const login = (req.body.login || '').trim().toLowerCase();   // kullanıcı adı ya da e-posta
    const returnUrl = safeReturnUrl(req.body.returnUrl);

    // 1) Kullanıcıyı rolleriyle birlikte bul
    const user = login && await User.findOne({
        where: { [Op.or]: [{ username: login }, { email: login }] }, include: Role
    });
    // 2) Yazılan şifreyi veritabanındaki hash ile karşılaştır
    const correct = user && await bcrypt.compare(password || '', user.password);
    if (!correct) {
        // Hangisinin yanlış olduğu söylenmez, böylece kimse kullanıcı adlarını deneyerek öğrenemez
        res.locals.loginError = 'Kullanıcı adı veya şifre hatalı.';
        return res.status(422).render('auth/login', {
            title: 'Giriş Yap', login: login || req.cookies.rememberEmail || '', returnUrl
        });
    }

    // 3) Girişte yeni bir session numarası üret (eski numara çalınmışsa işe yaramasın)
    req.session.regenerate((err) => {
        if (err) return next(err);

        // 4) YETKİ SESSION'A YAZILIYOR
        req.session.isAuth = true;
        req.session.userId = user.id;
        req.session.fullname = user.fullname;
        req.session.roles = user.roles.map(r => r.rolename);   // ['admin'] veya ['ogrenci']
        req.session.counted = true;                             // ziyaretçi sayacı tekrar saymasın
        req.session.message = { text: `Hoş geldin, ${user.fullname}!`, class: 'success' };

        // 5) BENİ HATIRLA
        if (remember) {
            req.session.cookie.maxAge = THIRTY_DAYS;            // tarayıcı kapansa da giriş 30 gün sürer
            res.cookie('rememberEmail', login, { maxAge: THIRTY_DAYS, httpOnly: true, sameSite: 'lax' });
        } else {
            req.session.cookie.expires = false;                 // tarayıcı kapanınca giriş biter
            res.clearCookie('rememberEmail');
        }

        // 6) Session veritabanına yazıldıktan sonra yönlendir
        req.session.save((err) => {
            if (err) return next(err);
            const home = req.session.roles.includes('admin') ? '/admin' : '/ogrenci';
            res.redirect(returnUrl || home);
        });
    });
};

// GET /auth/register -> siteden kayıt KAPALI, hesabı eğitmen açar (controllers/admin/user.js)
exports.get_register = (req, res) => {
    req.session.message = { text: 'Öğrenci hesaplarını eğitmen açıyor. Derslere başlamak için bize yazın, kullanıcı adınızı ve şifrenizi size iletelim.', class: 'info' };
    res.redirect('/iletisim');
};

// POST /auth/logout -> POST + CSRF olduğu için başka bir site kullanıcıyı zorla çıkartamaz
exports.post_logout = (req, res, next) => {
    req.session.destroy((err) => {        // session veritabanından silinir
        if (err) return next(err);
        res.clearCookie('connect.sid');    // tarayıcıdaki cookie de silinir
        res.redirect('/');
    });
};
