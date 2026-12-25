// ÇİFT GÖNDERME ENGELİ: form gönderilince butonu kilitle, iki kez tıklanınca kayıt iki kez eklenmesin
document.addEventListener('submit', (event) => {
    if (event.defaultPrevented) return;   // silme onayında "İptal" denmişse ya da form JavaScript ile gidiyorsa
    const button = event.submitter;
    if (!button) return;
    button.disabled = true;
    if (button.textContent.trim() === 'Kaydet') button.textContent = 'Kaydediliyor…';
});
// Tarayıcının "geri" tuşuyla dönülürse sayfa bellekten kilitli gelmesin
window.addEventListener('pageshow', (event) => { if (event.persisted) location.reload(); });
