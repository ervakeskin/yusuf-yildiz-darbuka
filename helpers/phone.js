// TELEFON NUMARASI: ülke kodu + numara
// Formda iki kutu vardır (views/partials/phone-field.ejs), veritabanında tek metin durur: "+49 1512345678"
const phoneCodes = [
    ['90', 'Türkiye'], ['49', 'Almanya'], ['43', 'Avusturya'], ['994', 'Azerbaycan'], ['32', 'Belçika'],
    ['971', 'BAE'], ['359', 'Bulgaristan'], ['45', 'Danimarka'], ['33', 'Fransa'], ['31', 'Hollanda'],
    ['44', 'İngiltere'], ['46', 'İsveç'], ['41', 'İsviçre'], ['47', 'Norveç'], ['966', 'Suudi Arabistan'],
    ['30', 'Yunanistan'], ['1', 'ABD / Kanada']
];

// Formdan gelen iki kutuyu birleştirir. code boşsa ("Diğer") numara ülke koduyla yazılmıştır.
function joinPhone(code, phone) {
    phone = String(phone || '').trim();
    if (!/\d/.test(phone)) return '';
    if (phone.startsWith('00')) phone = '+' + phone.slice(2);   // 0049... -> +49...
    if (phone.startsWith('+')) return phone;                    // ülke kodu zaten yazılmış
    if (!code) return '+' + phone;
    const digits = phone.replace(/\D/g, '');
    if (code === '90' && digits.length === 12 && digits.startsWith('90')) return '+' + digits;   // 90532... yazılmış
    return `+${code} ${phone.replace(/^0/, '')}`;               // baştaki 0 yurt içi içindir
}

// Kayıtlı numarayı formdaki iki kutuya ayırır. Başında + olmayan eski kayıtlar Türk numarasıdır.
function splitPhone(phone) {
    phone = String(phone || '').trim();
    if (phone.startsWith('00')) phone = '+' + phone.slice(2);
    if (!phone.startsWith('+')) return { code: '90', number: phone };
    const found = phoneCodes.find(([code]) => phone.startsWith('+' + code));
    if (!found) return { code: '', number: phone };             // listede yok -> "Diğer"
    return { code: found[0], number: phone.slice(found[0].length + 1).trim() };
}

module.exports = { phoneCodes, joinPhone, splitPhone };
