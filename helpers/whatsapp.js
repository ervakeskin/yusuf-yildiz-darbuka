// WHATSAPP LİNKİ
// https://wa.me/905321112233?text=... adresi WhatsApp'ı o kişiyle, mesaj yazılı halde açar.
// Mesajı site göndermez; eğitmen WhatsApp'ta "Gönder"e basar. Bu yüzden ücretli bir servis gerekmez. Kullanan: controllers/admin/assignment.js -> detail
function whatsappLink(phone, text) {
    let number = (phone || '').replace(/\D/g, '');        // sadece rakamlar kalsın
    if (!number) return null;                             // telefon yazılmamış
    if (number.startsWith('00')) number = number.slice(2);           // 0049... -> 49...
    else if (number.startsWith('0')) number = '90' + number.slice(1);   // 0532... -> 90532...
    else if (number.length === 10) number = '90' + number;              // 532...  -> 90532...
    return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

module.exports = whatsappLink;
