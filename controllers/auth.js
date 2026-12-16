// =====================================================================
//  KİMLİK DOĞRULAMA (Authentication): giriş, beni hatırla, çıkış
//  (Hesapları eğitmen açar: controllers/admin/user.js -> post_create)
//  YETKİ BURADA VERİLİR: başarılı girişte kullanıcının rolleri session'a yazılır,
//  sonra middlewares/is-admin.js ve is-student.js bu bilgiye bakarak izin verir.
// =====================================================================
const bcrypt = require('bcrypt');
const { Op } = require('sequelize');
const { User, Role } = require('../models');

const REMEMBER_ME_DAYS = 30;

// Sadece site içi adreslere geri dönülsün (açık yönlendirme / open redirect engeli)
function safeReturnUrl(url) {
    return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : null;
}

// ---------------- GİRİŞ ----------------
// GET /auth/login -> giriş sayfası. "Beni hatırla" cookie'si varsa kullanıcı adı dolu gelir.
function renderLogin(req, res, status, login, returnUrl) {
    res.status(status).render('auth/login', {
        title: 'Giriş Yap',
        login: login || req.cookies.rememberEmail || '',
        returnUrl: safeReturnUrl(returnUrl) || ''
    });
}

exports.get_login = (req, res) => {
    renderLogin(req, res, 200, '', req.query.returnUrl);
};

exports.post_login = async (req, res, next) => {
    const { password, remember, returnUrl } = req.body;
    const login = String(req.body.login || '').trim().toLowerCase();   // kullanıcı adı ya da e-posta
    // Hata olursa giriş sayfası mesajla ve girilen kullanıcı adıyla tekrar gösterilir (422)
    const renderError = (text) => {
        res.locals.loginError = text;
        renderLogin(req, res, 422, login, returnUrl);
    };

    try {
        // 1) Kullanıcıyı rolleriyle birlikte bul
        if (!login) return renderError('Kullanıcı adı veya şifre hatalı.');
        const user = await User.findOne({ where: { [Op.or]: [{ username: login }, { email: login }] }, include: Role });
        if (!user) return renderError('Kullanıcı adı veya şifre hatalı.');

        // 2) Girilen şifreyi veritabanındaki hash ile karşılaştır (bcrypt)
        const match = await bcrypt.compare(password || '', user.password);
        if (!match) return renderError('Kullanıcı adı veya şifre hatalı.');

        // 3) Session fixation saldırısına karşı girişte yeni session id üret
        req.session.regenerate((err) => {
            if (err) return next(err);

            // 4) YETKİLENDİRME BİLGİLERİ SESSION'A YAZILIYOR
            req.session.isAuth = true;
            req.session.userId = user.id;
            req.session.fullname = user.fullname;
            req.session.roles = user.roles.map(r => r.rolename); // ['admin'] veya ['ogrenci']
            req.session.counted = true; // ziyaretçi sayacı tekrar saymasın

            // 5) BENİ HATIRLA
            if (remember) {
                // Session cookie'si 30 gün yaşar -> tarayıcı kapansa da giriş açık kalır
                req.session.cookie.maxAge = REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000;
                // Giriş adı ayrıca ayrı bir cookie'de saklanır -> çıkıştan sonra login formu dolu gelir
                res.cookie('rememberEmail', login, {
                    maxAge: REMEMBER_ME_DAYS * 24 * 60 * 60 * 1000, httpOnly: true, sameSite: 'lax'
                });
            } else {
                // Tarayıcı kapanınca silinen cookie (session cookie)
                req.session.cookie.expires = false;
                res.clearCookie('rememberEmail');
            }

            req.session.message = { text: `Hoş geldin, ${user.fullname}!`, class: 'success' };

            // 6) Session kaydedildikten sonra yönlendir
            req.session.save((err) => {
                if (err) return next(err);
                const target = safeReturnUrl(returnUrl) ||
                    (req.session.roles.includes('admin') ? '/admin' : '/ogrenci');
                res.redirect(target);
            });
        });
    } catch (err) {
        next(err);
    }
};

// ---------------- KAYIT ----------------
// Kendi kendine kayıt KAPALI: öğrenci hesabını eğitmen açar, kullanıcı adı ve şifreyi o verir.
// Eski bağlantıdan gelenler iletişim sayfasına yönlendirilir.
exports.get_register = (req, res) => {
    req.session.message = { text: 'Öğrenci hesaplarını eğitmen açıyor. Derslere başlamak için bize yazın, kullanıcı adınızı ve şifrenizi size iletelim.', class: 'info' };
    res.redirect('/iletisim');
};

// ---------------- ÇIKIŞ ----------------
// POST + CSRF ile yapılır; başka bir site kullanıcıyı zorla çıkış yaptıramaz.
exports.post_logout = (req, res, next) => {
    req.session.destroy((err) => {          // session veritabanından silinir
        if (err) return next(err);
        res.clearCookie('connect.sid');      // tarayıcıdaki session cookie'si silinir
        res.redirect('/');
    });
};
