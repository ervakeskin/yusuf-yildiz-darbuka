// YEREL DİSK DEPOLAMA (varsayılan): videolar sunucuda storage/odevler klasöründe durur
const path = require('path');
const fs = require('fs/promises');

const dir = path.join(__dirname, '..', '..', 'storage', 'odevler');
require('fs').mkdirSync(dir, { recursive: true });

const fullPath = name => path.join(dir, path.basename(name));

module.exports = {
    directUpload: false,   // video önce bizim sunucuya gelir (multer)

    // Geçici klasördeki dosyayı kalıcı klasöre taşır (ikisi de storage/ içinde, aynı diskte)
    save: (tmpPath, name) => fs.rename(tmpPath, fullPath(name)),

    // res.sendFile videoyu parça parça gönderebilir (HTTP Range) -> video ileri sarılabilir
    serve(res, name, mimeType) {
        const headers = { 'Content-Type': mimeType, 'Cache-Control': 'private, no-store' };
        res.sendFile(fullPath(name), { headers }, err => {
            if (err && !res.headersSent) res.status(404).render('error/404', { title: 'Video Bulunamadı' });
        });
    },

    // force: dosya zaten yoksa hata verme
    remove: name => fs.rm(fullPath(name), { force: true }),

    // Sıkıştırma için dosyanın yolu (disk zaten bizde, indirmeye gerek yok)
    fetchToTemp: async name => ({ path: fullPath(name), temporary: false }),

    // Klasördeki tüm videolar (sahipsiz dosya temizliği için)
    async list() {
        const files = [];
        for (const name of await fs.readdir(dir)) {
            if (name === '.gitkeep') continue;
            files.push({ name, modified: (await fs.stat(fullPath(name))).mtime });
        }
        return files;
    }
};
