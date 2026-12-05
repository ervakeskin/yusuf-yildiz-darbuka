// YETKİ (ROL) KONTROLÜ: Sadece "admin" rolüne sahip kullanıcılar geçebilir.
// Roller login sırasında veritabanından okunup session'a yazılır (controllers/auth.js).
// Öğrenci /admin adresini elle yazsa bile burada durdurulur ve 403 sayfası görür.
module.exports = (req, res, next) => {
    const roles = req.session.roles || [];
    if (!roles.includes('admin')) {
        return res.status(403).render('error/403', {
            title: 'Yetkisiz Erişim',
            reason: 'Bu sayfaya sadece yöneticiler erişebilir.'
        });
    }
    next();
};
