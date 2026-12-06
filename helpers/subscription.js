// ABONELİK KURALLARI
// - Abonelik aktif  : subscriptionEnd >= bugün. Ödev yükleyebilir, ders materyallerini görür.
// - Abonelik bitti  : yeni ödev yükleyemez; eski ödev videoları ve bilgileri bitişten sonra
//                     ABONELIK_BITINCE_SAKLAMA_GUN gün daha saklanır, sonra otomatik silinir.
// - Aktifken bile tek bir video en fazla ODEV_MAX_GUN gün saklanır (depolama sınırsız büyümesin).
// - Admin her zaman "aktif" sayılır.
const DAY = 24 * 60 * 60 * 1000;

const config = {
    maxDays: Number(process.env.ODEV_MAX_GUN) || 90,
    graceDays: Number(process.env.ABONELIK_BITINCE_SAKLAMA_GUN) || 30
};

// 'YYYY-MM-DD' -> o günün sonu (23:59:59) ; abonelik bitiş günü dahil sayılır
function endOfDay(dateOnly) {
    if (!dateOnly) return null;
    const d = new Date(dateOnly + 'T23:59:59');
    return isNaN(d) ? null : d;
}

function isAdminUser(user) {
    return !!(user && user.roles && user.roles.some(r => (r.rolename || r) === 'admin'));
}

// Kullanıcının abonelik durumu (görünüm ve kontrol için)
function status(user, now = new Date()) {
    if (isAdminUser(user)) return { active: true, admin: true, label: 'Yönetici', daysLeft: null, end: null };
    const end = endOfDay(user && user.subscriptionEnd);
    if (!end) return { active: false, never: true, label: 'Abonelik yok', daysLeft: 0, end: null };
    const active = end >= now;
    const daysLeft = active ? Math.ceil((end - now) / DAY) : 0;
    return {
        active, never: false, end, daysLeft,
        label: active ? `Aktif · ${daysLeft} gün kaldı` : `Bitti (${end.toLocaleDateString('tr-TR')})`,
        // abonelik bittiyse eski ödevlerin silineceği tarih
        dataDeleteAt: active ? null : new Date(end.getTime() + config.graceDays * DAY)
    };
}

// Bir ödevin gerçek silinme tarihi: (yükleme + maxDays) ile (abonelik bitişi + graceDays) içinden ERKEN olanı
function homeworkExpiry(hw, user) {
    const cap = new Date(new Date(hw.createdAt).getTime() + config.maxDays * DAY);
    if (isAdminUser(user)) return cap;
    const end = endOfDay(user && user.subscriptionEnd);
    const afterSub = end ? new Date(end.getTime() + config.graceDays * DAY) : new Date(new Date(hw.createdAt).getTime() + config.graceDays * DAY);
    return cap < afterSub ? cap : afterSub;
}

module.exports = { config, status, homeworkExpiry, isAdminUser, DAY };
