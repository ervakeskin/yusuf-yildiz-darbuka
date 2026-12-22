// FORM HATALARI
// Model doğrulaması (models/*.js içindeki validate) başarısız olursa Sequelize hata fırlatır.
// Bu fonksiyon o hatadan kullanıcıya gösterilecek mesajları çıkarır: ['Başlık boş olamaz.', ...]
// Hata doğrulama hatası değilse tekrar fırlatılır; Express onu middlewares/error-handler.js'e götürür. Kullanan: try/catch olan controller'lar
const { ValidationError } = require('sequelize');

module.exports = function formErrors(err) {
    if (err instanceof ValidationError) return err.errors.map(e => e.message);
    throw err;
};
