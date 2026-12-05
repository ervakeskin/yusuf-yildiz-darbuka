# Yusuf Yıldız – Online Darbuka Dersleri

MYAZ470 İnternet ve Web Programlama dersi projesi. Darbuka sanatçısı ve eğitmeni Yusuf Yıldız için tanıtım, online eğitim ve iletişim sitesi.

**Teknolojiler:** Node.js, Express, EJS, Sequelize (SQLite / SQL Server), express-session + connect-session-sequelize, bcrypt, csurf, multer, slugify, Bootstrap 5, CKEditor, DataTables.

## Kurulum

```powershell
npm install
copy .env.example .env   # sonra .env içindeki değerleri doldurun
npm start                # http://localhost:3000
```

- İlk çalıştırmada tablolar oluşturulur ve örnek veriler eklenir (`models/dummy-data.js`).
- Admin ve örnek öğrenci hesap bilgileri `.env` dosyasındaki `ADMIN_*` ve `STUDENT_*` değerleridir.
- Veritabanını sıfırlamak için: `npm run reset-db`
- Geliştirirken otomatik yeniden başlatma: `npm run dev`

## Değerlendirme kriterleri

| Kriter | Nerede |
|---|---|
| Site Map | `/sitemap.xml`, `/site-haritasi` – `controllers/sitemap.js` |
| Ziyaretçi sayacı | `middlewares/visitor-counter.js` |
| Online kullanıcı | `middlewares/online-users.js` |
| Duyuru-Haber | `controllers/announcement.js`, `controllers/admin/announcement.js` |
| Resim galerisi | `controllers/gallery.js`, `controllers/admin/gallery.js`, `helpers/image-upload.js` |
| Admin panel & yetkilendirme | `routes/admin.js`, `middlewares/is-auth.js`, `is-admin.js`, `controllers/auth.js` |
| CSRF | `app.js` (csurf), `views/partials/csrf.ejs` |
| Slugify | `helpers/slugfield.js`, `models/announcement.js` |
| Beni hatırla | `controllers/auth.js → post_login`, giriş formu `views/partials/nav.ejs` |

Ayrıntılı açıklamalar ve olası sorular: [SAVUNMA.md](SAVUNMA.md)

Hosting, domain ve nameserver ayarları: [YAYINLAMA.md](YAYINLAMA.md)

**Mimari:** MVC (`models/`, `views/`, `controllers/` + `routes/`, `middlewares/`). **Tasarım:** Bootstrap 5 ile responsive (mobil / tablet / masaüstü).

**Kullanıcılar:** Ziyaretçi (giriş yok) · Öğrenci (kayıt olup şifreyle girer, `/ogrenci`) · Admin (`/admin`).
