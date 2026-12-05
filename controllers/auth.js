// =====================================================================
//  KİMLİK DOĞRULAMA (Authentication): kayıt, giriş, beni hatırla, çıkış
//  YETKİ BURADA VERİLİR: başarılı girişte kullanıcının rolleri session'a yazılır,
//  sonra middlewares/is-admin.js ve is-student.js bu bilgiye bakarak izin verir.
// =====================================================================
const bcrypt = require('bcrypt');
const { User, Role } = require('../models');

const REMEMBER_ME_DAYS = 30;

// Sadece site içi adreslere geri dönülsün (açık yönlendirme / open redirect engeli)
function safeReturnUrl(url) {
    return typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') ? url : null;
}

// ---------------- GİRİŞ ----------------
// Ayrı bir giriş sayfası yok: giriş formu sağ üstteki "Giriş Yap" butonunda (partials/nav.ejs).
// /auth/login adresine gelen olursa ana sayfaya gönderilip form açılır.
function loginUrl(returnUrl) {
    const r = safeReturnUrl(returnUrl);
    return '/?login=1' + (r ? '&returnUrl=' + encodeURIComponent(r) : '');
}

exports.get_login = (req, res) => {
    res.redirect(loginUrl(req.query.returnUrl));
};

exports.post_login = async (req, res, next) => {
    const { email, password, remember, returnUrl } = req.body;
    // Hata olursa: mesajı session'a yaz, ana sayfaya dön ve giriş formunu tekrar aç
    const renderError = (text) => {
        req.session.loginError = text;
        res.redirect(loginUrl(returnUrl));
    };

    try {
        // 1) Kullanıcıyı rolleriyle birlikte bul
        const user = await User.findOne({ where: { email }, include: Role });
        if (!user) return renderError('E-posta veya şifre hatalı.');

        // 2) Girilen şifreyi veritabanındaki hash ile karşılaştır (bcrypt)
        const match = await bcrypt.compare(password || '', user.password);
        if (!match) return renderError('E-posta veya şifre hatalı.');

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
                // E-posta ayrıca ayrı bir cookie'de saklanır -> çıkıştan sonra login formu dolu gelir
                res.cookie('rememberEmail', user.email, {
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
exports.get_register = (req, res) => {
    res.render('auth/register', { title: 'Kayıt Ol', values: {}, errors: [] });
};

exports.post_register = async (req, res, next) => {
    const { fullname, email, password, password2 } = req.body;
    const values = { fullname, email };
    const errors = [];

    // Sunucu tarafı doğrulama (tarayıcıdaki "required" atlatılabilir, burası atlatılamaz)
    if (!password || password.length < 6) errors.push('Şifre en az 6 karakter olmalıdır.');
    if (password !== password2) errors.push('Şifreler eşleşmiyor.');
    if (errors.length) return res.status(422).render('auth/register', { title: 'Kayıt Ol', values, errors });

    try {
        // Şifre veritabanına HASH olarak yazılır (10 = salt round)
        const hashed = await bcrypt.hash(password, 10);
        const user = await User.create({ fullname, email, password: hashed });

        // Yeni kayıt olan herkes "ogrenci" rolü alır. Admin rolünü sadece admin verebilir.
        const studentRole = await Role.findOne({ where: { rolename: 'ogrenci' } });
        await user.addRole(studentRole);

        req.session.message = { text: 'Kaydınız oluşturuldu, şimdi sağ üstten giriş yapabilirsiniz.', class: 'success' };
        res.redirect('/?login=1');
    } catch (err) {
        // Model validation (email formatı, ad soyad uzunluğu) ve unique (aynı e-posta) hataları
        if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
            return res.status(422).render('auth/register', {
                title: 'Kayıt Ol', values, errors: err.errors.map(e => e.message)
            });
        }
        next(err);
    }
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
