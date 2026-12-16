// ESKİ VERİTABANINI GÜNCELLEME
// sequelize.sync() sadece OLMAYAN tabloları oluşturur, var olan tabloya yeni sütun eklemez.
// Bu dosya, önceki sürümden kalan SQLite veritabanını veri kaybetmeden yeni yapıya geçirir.
// Yeni kurulan (boş) veritabanında ya da güncel veritabanında hiçbir şey yapmaz.
const { sequelize, User, Homework } = require('../models');

async function columns(table) {
    const [rows] = await sequelize.query(`PRAGMA table_info("${table}")`);
    return rows.map(r => r.name);
}

async function migrate() {
    if (sequelize.getDialect() !== 'sqlite') return;

    // 1) homeworks.sender (videoyu kim gönderdi)
    const hw = await columns('homeworks');
    if (hw.length && !hw.includes('sender')) {
        await sequelize.getQueryInterface().addColumn('homeworks', 'sender', Homework.getAttributes().sender);
        console.log('Veritabanı güncellendi: homeworks.sender');
    }

    // 2) users.username (benzersiz) + e-posta artık isteğe bağlı.
    //    SQLite var olan sütunu değiştiremez: tablo yeniden oluşturulup veriler kopyalanır.
    //    Önceki açılış yarıda kaldıysa users_eski tablosundan devam edilir.
    const old = await columns('users');
    const leftover = (await columns('users_eski')).length > 0;
    if (!leftover && (!old.length || old.includes('username'))) return;

    await sequelize.query('PRAGMA foreign_keys = OFF');
    await sequelize.query('PRAGMA legacy_alter_table = ON');   // diğer tabloların users bağlantısı değişmesin
    try {
        if (!leftover) await sequelize.query('ALTER TABLE "users" RENAME TO "users_eski"');
        await User.sync();
        const list = (await columns('users_eski')).map(c => `"${c}"`).join(', ');
        await sequelize.query(`INSERT OR IGNORE INTO "users" (${list}) SELECT ${list} FROM "users_eski"`);
        await sequelize.query('DROP TABLE "users_eski"');
    } finally {
        await sequelize.query('PRAGMA legacy_alter_table = OFF');
        await sequelize.query('PRAGMA foreign_keys = ON');
    }
    console.log('Veritabanı güncellendi: users.username');
}

module.exports = migrate;
