// GİRİŞ KONTROLÜ: Sadece giriş yapmış kullanıcılar geçebilir.
// Giriş yapılmamışsa login sayfasına yönlendirir; giriş sonrası geri dönmek için
// istenen adres returnUrl olarak taşınır.
// Kullanıldığı yer: routes/student.js ve routes/admin.js -> router.use(isAuth)
module.exports = (req, res, next) => {
    if (!req.session.isAuth) {
        return res.redirect('/auth/login?returnUrl=' + encodeURIComponent(req.originalUrl));
    }
    next();
};
