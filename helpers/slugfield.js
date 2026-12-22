// SLUGIFY: başlıktan anlamlı adres üretir (SEO)
// "Çiftetelli Ritmi Nasıl Çalınır?" -> "ciftetelli-ritmi-nasil-calinir"   Kullanan: models/announcement.js ve gallery-album.js (hook)
const slugify = require('slugify');
const { Op } = require('sequelize');

async function uniqueSlug(Model, text, id) {
    // lower: küçük harf, strict: noktalama işaretlerini sil, locale: Türkçe harfleri çevir (ç->c, ş->s)
    const base = slugify(text || '', { lower: true, strict: true, locale: 'tr' }) || 'icerik';

    // Aynı adres başka kayıtta varsa sonuna -2, -3 ... eklenir (url sütunu benzersizdir)
    let slug = base;
    let number = 2;
    while (await Model.findOne({ where: { url: slug, id: { [Op.ne]: id || 0 } } })) {   // ne: kendisi hariç
        slug = `${base}-${number}`;
        number++;
    }
    return slug;
}

module.exports = { uniqueSlug };
