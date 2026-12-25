# Online Darbuka Dersleri

MYAZ470 İnternet ve Web Programlama dersi projesi. Online darbuka eğitimi sitesi (eğitmen: Yusuf Yıldız): tanıtım, öğrenci paneli, ödev videosu yükleme ve iletişim.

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

## Aradığını nasıl bulursun?

Adres çubuğuna bak, sonra bu sırayı izle: **route → controller → model / view**

| Adres | Route dosyası | Controller klasörü | Sayfalar |
|---|---|---|---|
| `/`, `/duyurular`, `/galeri`, `/iletisim`... | `routes/user.js` | `controllers/` | `views/` |
| `/auth/...` | `routes/auth.js` | `controllers/auth.js` | `views/auth/` |
| `/ogrenci/...` | `routes/student.js` | `controllers/student.js`, `homework.js` | `views/student/` |
| `/admin/...` | `routes/admin.js` | `controllers/admin/` | `views/admin/` |

Her sayfada görünen menü, alt bilgi ve mesajlar `views/partials/` içindedir. Controller'dan önce çalışan kontroller `middlewares/`, ortak yardımcı fonksiyonlar `helpers/` klasöründedir.

Controller'lardaki isimler çoğunlukla aynı düzendedir: `list` listeler, `get_create` boş formu açar, `post_create` kaydeder, `get_edit` dolu formu açar, `post_edit` günceller, `post_delete` siler.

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
| Ödev sistemi (ek) | Eğitmen ödev verir: `controllers/admin/assignment.js`. Öğrenci video yükler: `controllers/homework.js`. Yetki: `middlewares/can-upload.js` |
| Ödev videoları (ek) | Yükleme, izletme, silme: `helpers/video.js`. Yüklemeden önce tarayıcıda küçültme: `public/js/video-shrink.js`. Sunucuda küçültme: `helpers/video-compress.js`. Süresi dolanı silme: `helpers/video-cleanup.js` |
| Öğrenciyle sohbet: video ve mesaj (ek) | `helpers/chat.js`, `controllers/admin/student.js` (eğitmen), `controllers/homework.js` (öğrenci), `views/partials/chat.ejs` |
| Menü ayarları (ek) | `helpers/admin-menu.js`, `controllers/admin/setting.js` – kullanılmayan bölümler kapatılır |
| Öğrenci yorumları / referans (ek) | `models/review.js`, `controllers/review.js` (`/yorum-yaz`, `/yorumlar`), `controllers/admin/review.js` – yönetici onaylamadan yayınlanmaz |
| Öğrenci hesabı açma (ek) | `controllers/admin/user.js → post_create` – kullanıcı adı ve şifreyi eğitmen verir |
| Ödev hatırlatma (ek) | Yüklemeyenler: `controllers/admin/assignment.js → detail`. WhatsApp linki: `helpers/whatsapp.js` |
| Abonelik (ek) | `helpers/subscription.js`, admin kullanıcı düzenleme – saklama süresi aboneliğe bağlı |
| Ders talebi (ek) | Öğrenci gönderir: `controllers/student.js → post_request`. Eğitmen onaylar: `controllers/admin/request.js` |
| Slider | Panelden ekleme: `controllers/admin/slider.js`. Ana sayfaya gönderme: `controllers/home.js → index`. Gösterme: `views/partials/slider.ejs` |
| İlgilenenler (ek) | `helpers/returning-visitor.js`, `controllers/admin/lead.js` |
| Beni hatırla | `controllers/auth.js → post_login`, giriş sayfası `views/auth/login.ejs` |

Ayrıntılı açıklamalar ve olası sorular: [SAVUNMA.md](SAVUNMA.md)

Hosting, domain ve nameserver ayarları: [YAYINLAMA.md](YAYINLAMA.md)

**Mimari:** MVC (`models/`, `views/`, `controllers/` + `routes/`, `middlewares/`). **Tasarım:** Bootstrap 5 ile responsive (mobil / tablet / masaüstü).

**Kullanıcılar:** Ziyaretçi (giriş yok) · Öğrenci (hesabını eğitmen açar, kullanıcı adı ve şifreyle girer, `/ogrenci`) · Admin (`/admin`).
