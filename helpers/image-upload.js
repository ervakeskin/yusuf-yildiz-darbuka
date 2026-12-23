// RESİM YÜKLEME (multer)
// Formdan gelen dosyayı public/uploads içinde kendi modülünün klasörüne kaydeder: duyurular, galeri, slider.
// Form mutlaka enctype="multipart/form-data" olmalıdır, yoksa dosya sunucuya gelmez. Kullanan: routes/admin.js (upload), controllers/admin/ (deleteImage)
const path = require('path');
const fs = require('fs');
const multer = require('multer');

const uploadDir = path.join(__dirname, '..', 'public', 'uploads');

// Resim hangi admin sayfasından yüklendiyse o klasöre gider
function folderOf(req) {
    if (req.originalUrl.startsWith('/admin/announcements')) return 'duyurular';
    if (req.originalUrl.startsWith('/admin/gallery')) return 'galeri';
    return 'slider';
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdirSync(path.join(uploadDir, folderOf(req)), { recursive: true });   // klasör yoksa oluştur
        cb(null, uploadDir);
    },
    // Aynı isimli dosyalar birbirini ezmesin diye zaman damgası + rastgele sayı eklenir.
    // Ad klasörü de içerir ("duyurular/123.jpg"), böylece '/uploads/' + req.file.filename doğru adresi verir
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${folderOf(req)}/${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`);
    }
});

// Sadece resim dosyalarına izin verilir (SVG/HTML gibi script içerebilen dosyalar reddedilir)
const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
function fileFilter(req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext) && file.mimetype.startsWith('image/')) return cb(null, true);
    const err = new Error('Sadece JPG, PNG, WEBP veya GIF resim yükleyebilirsiniz.');
    err.status = 400;
    cb(err);
}

const upload = multer({ storage, fileFilter, limits: { fileSize: 5 * 1024 * 1024 } }); // en fazla 5 MB

// Kayıt silinince / resim değişince eski dosyayı diskten siler.
// Alt klasörlerdekileri de (/uploads/galeri/1.jpg), eski kayıtları da (/uploads/1.jpg) siler.
// Sadece /uploads altındakileri siler; seed (örnek) resimlere dokunmaz.
function deleteImage(imagePath) {
    if (!imagePath || !imagePath.startsWith('/uploads/')) return;
    const full = path.join(uploadDir, imagePath.slice('/uploads/'.length));
    if (!full.startsWith(uploadDir + path.sep)) return;   // "../" ile uploads dışına çıkılamaz
    fs.unlink(full, () => {});
}

module.exports = { upload, deleteImage };
