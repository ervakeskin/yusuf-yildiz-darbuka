// SÜRESİ DOLAN ÖDEVLERİN TEMİZLİĞİ
// Sunucu açılınca bir kez, sonra her 6 saatte bir çalışır (app.js).
// 1) expiresAt tarihi geçmiş ödevlerin videosu diskten, kaydı veritabanından silinir.
// 2) Diskte olup veritabanında kaydı olmayan "sahipsiz" dosyalar silinir
//    (ör. öğrenci hesabı silinince CASCADE ile kayıt gider, dosya kalır).
const fs = require('fs/promises');
const { Op } = require('sequelize');
const { Homework } = require('../models');
const { videoDir, deleteVideo } = require('./video-storage');

async function cleanupHomeworks() {
    const expired = await Homework.findAll({ where: { expiresAt: { [Op.lt]: new Date() } } });
    for (const hw of expired) {
        deleteVideo(hw.fileName);
        await hw.destroy();
    }

    const known = new Set((await Homework.findAll({ attributes: ['fileName'] })).map(h => h.fileName));
    const ONE_HOUR = 60 * 60 * 1000;
    let orphans = 0;
    for (const name of await fs.readdir(videoDir)) {
        if (name === '.gitkeep' || known.has(name)) continue;
        const stat = await fs.stat(`${videoDir}/${name}`);
        // Yüklemesi o an devam eden dosyayı silmemek için 1 saatten eski olanlar
        if (Date.now() - stat.mtimeMs > ONE_HOUR) {
            await fs.unlink(`${videoDir}/${name}`);
            orphans++;
        }
    }
    if (expired.length || orphans) {
        console.log(`Ödev temizliği: ${expired.length} süresi dolan, ${orphans} sahipsiz dosya silindi.`);
    }
}

function startHomeworkCleanup() {
    const run = () => cleanupHomeworks().catch(err => console.error('Ödev temizliği hatası:', err));
    run();
    setInterval(run, 6 * 60 * 60 * 1000).unref();
}

module.exports = { cleanupHomeworks, startHomeworkCleanup };
