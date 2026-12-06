// ÖDEV SAKLAMA SÜRESİ – OTOMATİK TEMİZLİK
// Sunucu açılınca bir kez, sonra her 6 saatte bir çalışır (app.js).
// 1) Her ödevin silinme tarihi ABONELİĞE göre hesaplanır (helpers/subscription.js):
//    min(yükleme + ODEV_MAX_GUN, abonelik bitişi + ABONELIK_BITINCE_SAKLAMA_GUN).
//    Tarihi geçen ödevin videosu depodan, bilgileri (başlık, not, geri bildirim) veritabanından silinir.
// 2) Depoda olup veritabanında kaydı olmayan "sahipsiz" videolar silinir
//    (ör. öğrenci hesabı silinince CASCADE ile kayıt gider, dosya kalır).
// 3) Yarım kalmış yüklemelerden geçici klasörde kalan dosyalar silinir.
const fs = require('fs/promises');
const path = require('path');
const { Homework, User, Role } = require('../models');
const storage = require('./video-storage');
const { homeworkExpiry } = require('./subscription');

const ONE_HOUR = 60 * 60 * 1000;

async function cleanupHomeworks(now = new Date()) {
    const all = await Homework.findAll({ include: { model: User, include: Role } });
    let expired = 0;
    for (const hw of all) {
        if (homeworkExpiry(hw, hw.user) < now) {
            await storage.deleteVideo(hw.fileName);
            await hw.destroy();
            expired++;
        }
    }

    const known = new Set((await Homework.findAll({ attributes: ['fileName'] })).map(h => h.fileName));
    let orphans = 0;
    for (const item of await storage.listStored()) {
        // Yüklemesi o an devam eden dosyayı silmemek için 1 saatten eski olanlar
        if (!known.has(item.name) && now - new Date(item.modified) > ONE_HOUR) {
            await storage.deleteVideo(item.name);
            orphans++;
        }
    }

    for (const name of await fs.readdir(storage.tmpDir)) {
        if (name === '.gitkeep') continue;
        const p = path.join(storage.tmpDir, name);
        const st = await fs.stat(p);
        if (now - st.mtimeMs > ONE_HOUR) await fs.unlink(p).catch(() => {});
    }

    if (expired || orphans) {
        console.log(`Ödev temizliği: ${expired} süresi dolan ödev, ${orphans} sahipsiz video silindi.`);
    }
    return { expired, orphans };
}

function startHomeworkCleanup() {
    const run = () => cleanupHomeworks().catch(err => console.error('Ödev temizliği hatası:', err));
    run();
    setInterval(run, 6 * 60 * 60 * 1000).unref();
}

module.exports = { cleanupHomeworks, startHomeworkCleanup };
