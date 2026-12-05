// SLUGIFY: Başlıktan SEO uyumlu URL üretir.
// "Çiftetelli Ritmi Nasıl Çalınır?"  ->  "ciftetelli-ritmi-nasil-calinir"
// Arama motorları /duyurular/5 yerine /duyurular/ciftetelli-ritmi-nasil-calinir
// gibi anlamlı linkleri daha iyi anlar ve kullanıcı da linkten içeriği tahmin eder.
const slugify = require('slugify');
const { Op } = require('sequelize');

const options = {
    lower: true,       // küçük harf
    strict: true,      // harf/rakam dışındaki karakterleri sil (?, !, . vb.)
    locale: 'tr',      // Türkçe karakter dönüşümü: ç->c, ğ->g, ı->i, ö->o, ş->s, ü->u
    trim: true
};

function slugField(text) {
    return slugify(String(text || ''), options);
}

// Aynı slug başka bir kayıtta varsa sonuna -2, -3 ... ekler (url alanı unique olduğu için)
async function uniqueSlug(Model, text, excludeId) {
    const base = slugField(text) || 'icerik';
    let slug = base;
    let i = 2;
    while (true) {
        const where = { url: slug };
        if (excludeId) where.id = { [Op.ne]: excludeId };
        const exists = await Model.findOne({ where });
        if (!exists) return slug;
        slug = `${base}-${i++}`;
    }
}

module.exports = { slugField, uniqueSlug };
