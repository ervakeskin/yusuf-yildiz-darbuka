// ÖĞRENCİ ROL KONTROLÜ: "ogrenci" veya "admin" rolü olanlar öğrenci paneline girebilir.
module.exports = (req, res, next) => {
    const roles = req.session.roles || [];
    if (!roles.includes('ogrenci') && !roles.includes('admin')) {
        return res.status(403).render('error/403', {
            title: 'Yetkisiz Erişim',
            reason: 'Bu sayfa sadece kayıtlı öğrencilere açıktır.'
        });
    }
    next();
};
