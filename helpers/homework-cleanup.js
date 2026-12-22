// OTOMATİK TEMİZLİK: sunucu açılınca ve sonra 6 saatte bir çalışır (app.js)
const fs = require('fs/promises');
const path = require('path');
const { Homework, User, Role } = require('../models');
const storage = require('./video-storage');
const { homeworkExpiry } = require('./subscription');
const { deleteHomeworks } = require('./homework-video');

const ONE_HOUR = 60 * 60 * 1000;
// Yüklemesi o an süren dosyaya dokunmamak için sadece 1 saatten eski dosyalar silinir
const isOld = date => Date.now() - new Date(date) > ONE_HOUR;

async function cleanup() {
    // 1) Saklama süresi dolan videolar (kural: helpers/subscription.js)
    const homeworks = await Homework.findAll({ include: { model: User, include: Role } });
    for (const hw of homeworks) {
        if (homeworkExpiry(hw, hw.user) < new Date()) await deleteHomeworks({ id: hw.id });
    }

    // 2) Depoda duran ama veritabanında kaydı olmayan (sahipsiz) videolar
    const known = (await Homework.findAll()).map(hw => hw.fileName);
    for (const file of await storage.driver.list()) {
        if (!known.includes(file.name) && isOld(file.modified)) await storage.deleteVideo(file.name);
    }

    // 3) Yarım kalmış yüklemelerin geçici dosyaları
    for (const name of await fs.readdir(storage.tmpDir)) {
        const file = path.join(storage.tmpDir, name);
        if (name !== '.gitkeep' && isOld((await fs.stat(file)).mtime)) await fs.unlink(file);
    }
}

function startHomeworkCleanup() {
    const run = () => cleanup().catch(err => console.error('Temizlik hatası:', err));
    run();
    setInterval(run, 6 * ONE_HOUR);
}

module.exports = { cleanup, startHomeworkCleanup };
