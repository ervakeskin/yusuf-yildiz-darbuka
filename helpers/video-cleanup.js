// OTOMATİK TEMİZLİK: sunucu açılınca ve sonra 6 saatte bir çalışır (app.js)
const fs = require('fs/promises');
const { Homework, User, Role } = require('../models');
const { videoDir, videoPath, deleteVideo, deleteHomeworks } = require('./video');
const { homeworkExpiry } = require('./subscription');

const ONE_HOUR = 60 * 60 * 1000;

async function cleanup() {
    // 1) Saklama süresi dolan videolar (kural: helpers/subscription.js)
    const homeworks = await Homework.findAll({ include: { model: User, include: Role } });
    for (const hw of homeworks) {
        if (homeworkExpiry(hw, hw.user) < new Date()) await deleteHomeworks({ id: hw.id });
    }

    // 2) Klasörde duran ama veritabanında kaydı olmayan dosyalar (ör. yarım kalan yükleme).
    //    O an yüklenen dosyaya dokunmamak için sadece 1 saatten eski olanlar silinir.
    const known = (await Homework.findAll()).map(hw => hw.fileName);
    for (const name of await fs.readdir(videoDir)) {
        if (name === '.gitkeep' || known.includes(name)) continue;
        const file = await fs.stat(videoPath(name));
        if (Date.now() - file.mtimeMs > ONE_HOUR) await deleteVideo(name);
    }
}

function runCleanup() {
    cleanup().catch(err => console.error('Temizlik hatası:', err));
}

function startCleanup() {
    runCleanup();
    setInterval(runCleanup, 6 * ONE_HOUR);
}

module.exports = { cleanup, startCleanup };
