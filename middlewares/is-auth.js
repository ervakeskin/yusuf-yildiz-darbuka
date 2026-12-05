// GİRİŞ KONTROLÜ: Sadece giriş yapmış kullanıcılar geçebilir.
// Giriş yapılmamışsa ana sayfaya yönlendirir ve sağ üstteki giriş formunu açar (?login=1); giriş sonrası geri dönmek için
// istenen adres returnUrl olarak taşınır.
// Kullanıldığı yer: routes/student.js ve routes/admin.js -> router.use(isAuth)
module.exports = (req, res, next) => {
    if (!req.session.isAuth) {
        req.session.loginError = 'Bu sayfayı görmek için giriş yapmalısınız.';
        return res.redirect('/?login=1&returnUrl=' + encodeURIComponent(req.originalUrl));
    }
    next();
};
