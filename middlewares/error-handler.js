// GLOBAL HATA YÖNETİMİ
// Controller'larda oluşan hatalar buraya gelir (Express 5 async hataları kendisi yakalar).
// Express 4 parametreli (err, req, res, next) fonksiyonu hata middleware'i olarak tanır.
module.exports = (err, req, res, next) => {
    // csurf: formdaki _csrf token'ı yoksa veya yanlışsa bu kodla hata fırlatır
    if (err.code === 'EBADCSRFTOKEN') {
        return res.status(403).render('error/403', {
            title: 'Geçersiz Form',
            reason: 'Güvenlik anahtarı (CSRF token) eksik veya geçersiz. Sayfayı yenileyip tekrar deneyin.'
        });
    }
    // multer: dosya çok büyük vb.
    if (err.code === 'LIMIT_FILE_SIZE') {
        err.status = 400;
        err.message = 'Dosya boyutu en fazla 5 MB olabilir.';
    }
    console.error(err);
    const status = err.status || 500;
    res.status(status).render('error/500', {
        title: 'Hata',
        status,
        reason: status === 500 ? 'Beklenmeyen bir hata oluştu.' : err.message
    });
};
