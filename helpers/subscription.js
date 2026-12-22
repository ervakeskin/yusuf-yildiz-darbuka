// ABONELİK KURALLARI
// - Abonelik bitiş tarihi bugün ya da sonrasıysa AKTİF: ödev yükler, materyalleri görür.
// - Bittiyse yeni video yükleyemez; eski videoları graceDays gün daha saklanır, sonra silinir.
// - Abonelik sürse bile bir video en fazla maxDays gün saklanır.
// - Admin her zaman aktif sayılır. Kullanan: middlewares/can-upload.js, helpers/video.js ve abonelik gösteren controller'lar
const DAY = 24 * 60 * 60 * 1000;   // bir gün (milisaniye)

const config = {
    maxDays: Number(process.env.ODEV_MAX_GUN) || 90,
    graceDays: Number(process.env.ABONELIK_BITINCE_SAKLAMA_GUN) || 30
};

const addDays = (date, days) => new Date(new Date(date).getTime() + days * DAY);
const endOfDay = date => new Date(date + 'T23:59:59');   // bitiş günü de aboneliğe dahil
const isAdminUser = user => user.roles.some(r => r.rolename === 'admin');

// Kullanıcının abonelik durumu (sayfalarda gösterilir, yüklemeden önce kontrol edilir)
function status(user) {
    if (isAdminUser(user)) return { active: true, admin: true, label: 'Yönetici' };
    if (!user.subscriptionEnd) return { active: false, never: true, label: 'Abonelik yok' };

    const end = endOfDay(user.subscriptionEnd);
    if (end < new Date()) {
        return {
            active: false, end, label: `Bitti (${end.toLocaleDateString('tr-TR')})`,
            dataDeleteAt: addDays(end, config.graceDays)
        };
    }
    const daysLeft = Math.ceil((end - new Date()) / DAY);
    return { active: true, end, daysLeft, label: `Aktif · ${daysLeft} gün kaldı` };
}

// Bir videonun silinme tarihi: iki tarihten hangisi ERKENSE o
function homeworkExpiry(hw, user) {
    const maxDate = addDays(hw.createdAt, config.maxDays);
    if (isAdminUser(user)) return maxDate;
    const start = user.subscriptionEnd ? endOfDay(user.subscriptionEnd) : hw.createdAt;
    const graceDate = addDays(start, config.graceDays);
    return maxDate < graceDate ? maxDate : graceDate;
}

module.exports = { config, status, homeworkExpiry, isAdminUser, addDays, DAY };
