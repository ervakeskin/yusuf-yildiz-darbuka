// YEREL DİSK DEPOLAMA (STORAGE_DRIVER=local, varsayılan)
// Videolar sunucunun diskinde storage/odevler klasöründe durur. Tek sunuculu, az öğrencili
// kurulum ve yerel geliştirme için yeterlidir.
const path = require('path');
const fs = require('fs/promises');

const dir = path.join(__dirname, '..', '..', 'storage', 'odevler');
require('fs').mkdirSync(dir, { recursive: true });

const full = name => path.join(dir, path.basename(name));

module.exports = {
    name: 'local',
    directUpload: false,      // tarayıcı dosyayı bizim sunucuya gönderir (multer)

    // multer'ın geçici klasöre yazdığı dosyayı kalıcı klasöre taşır
    async save(tmpPath, name) {
        try {
            await fs.rename(tmpPath, full(name));
        } catch (err) {
            if (err.code !== 'EXDEV') throw err;     // farklı diskler arası taşıma
            await fs.copyFile(tmpPath, full(name));
            await fs.unlink(tmpPath);
        }
    },

    // res.sendFile Range isteklerini destekler -> video ileri sarılabilir
    serve(res, name, mimeType, next) {
        res.sendFile(full(name), {
            headers: { 'Content-Type': mimeType || 'video/mp4', 'Cache-Control': 'private, no-store' }
        }, err => {
            if (err && !res.headersSent) {
                if (err.code === 'ENOENT') return res.status(404).render('error/404', { title: 'Video Bulunamadı' });
                next(err);
            }
        });
    },

    // Sıkıştırma için: dosyanın diskteki yolu (indirmeye gerek yok)
    async fetchToTemp(name) {
        return { path: full(name), temporary: false };
    },

    async stat(name) {
        const st = await fs.stat(full(name)).catch(() => null);
        return st ? { size: st.size } : null;
    },

    async remove(name) {
        await fs.unlink(full(name)).catch(err => { if (err.code !== 'ENOENT') throw err; });
    },

    // Depodaki tüm dosyalar (sahipsiz dosya temizliği için)
    async list() {
        const names = (await fs.readdir(dir)).filter(n => n !== '.gitkeep');
        return Promise.all(names.map(async name => ({ name, modified: (await fs.stat(full(name))).mtime })));
    }
};
