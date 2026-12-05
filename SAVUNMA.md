# Proje Savunma Rehberi (MYAZ470)

Bu dosya, hocanın "bunu nerede yaptın, nasıl çalışıyor?" sorularına cevap vermen için hazırlandı.
Her başlıkta: **hangi dosya**, **istek nasıl akıyor**, **hocaya nasıl anlatırsın**.

---

## 0. Büyük resim: Bir istek sunucuda nasıl ilerler?

```
Tarayıcı  ──GET /──▶  app.js (middleware zinciri)  ──▶  routes/user.js  ──▶  controllers/home.js
                                                                              │ Slider.findAll()  (Sequelize -> veritabanı)
Tarayıcı  ◀──HTML──  views/index.ejs  ◀── res.render('index', { sliders }) ──┘
```

**app.js içindeki sıra (çok sorulur):**

| Sıra | Middleware | Görevi |
|---|---|---|
| 1 | `express.static('public')` | css/js/resimleri direkt verir |
| 2 | `express.urlencoded()` | form verisini `req.body`'ye koyar |
| 3 | `cookieParser()` | cookie'leri `req.cookies`'e koyar |
| 4 | `session({... store: SequelizeStore})` | session'ı veritabanından yükler → `req.session` |
| 5 | `locals` | `isAuth`, `roles`, `message` → tüm EJS'lere |
| 6 | `visitorCounter`, `onlineUsers` | sayaçlar |
| 7 | `csurf()` | POST'larda CSRF kontrolü |
| 8 | `res.locals.csrfToken = req.csrfToken()` | token'ı formlara göndermek için |
| 9 | route'lar | `/auth`, `/ogrenci`, `/admin`, ziyaretçi |
| 10 | 404 | hiçbir route eşleşmezse |
| 11 | `errorHandler` | `next(err)` ile gelen tüm hatalar |

**Neden bu sıra?** csurf, token'ın gizli anahtarını session'da tuttuğu için **session'dan sonra** gelmeli. Route'lar da csurf'ten sonra olmalı ki her POST kontrol edilsin.

**Klasörler (MVC benzeri):**
- `models/` → tablolar (Sequelize). İlişkiler `models/index.js`'te.
- `routes/` → "hangi adres hangi fonksiyona" eşlemesi.
- `controllers/` → asıl iş: veritabanından al, `res.render` ile sayfaya gönder.
- `views/` → EJS şablonları (frontend). `partials/` = tekrar eden parçalar (nav, footer, slider...).
- `middlewares/` → araya giren kontroller (yetki, sayaç, hata).
- `helpers/` → yardımcılar (slugify, resim yükleme, site bilgileri).

---

## 1. Üç kullanıcı tipi ve YETKİ nerede veriliyor?

| Tip | Nasıl anlaşılır | Ne görebilir |
|---|---|---|
| **Ziyaretçi** | `req.session.isAuth` yok | Herkese açık sayfalar |
| **Öğrenci** (şifreyle giren) | `isAuth = true`, `roles = ['ogrenci']` | + `/ogrenci` paneli |
| **Admin** | `roles` içinde `'admin'` | + `/admin` paneli |

**Veritabanı:** `users`, `roles` ve ara tablo `userRoles` (çoka-çok). `models/index.js`:
```js
Role.belongsToMany(User, { through: 'userRoles' });
User.belongsToMany(Role, { through: 'userRoles' });
```

**Yetki 3 adımda:**
1. **Giriş (yetkinin verildiği yer):** `controllers/auth.js → post_login`
   - `User.findOne({ where: { email }, include: Role })` → kullanıcı + rolleri
   - `bcrypt.compare(password, user.password)` → şifre doğru mu
   - `req.session.isAuth = true; req.session.userId = ...; req.session.roles = ['admin']`
2. **Kontrol:** `middlewares/is-auth.js` (giriş yapmış mı?) ve `middlewares/is-admin.js` (rolü admin mi?)
3. **Uygulama:** `routes/admin.js` başında `router.use(isAuth, isAdmin);` → bu dosyadaki **tüm** route'lar korunur. `routes/student.js` de `router.use(isAuth, isStudent)`.

**Frontend tarafı:** `middlewares/locals.js` → `res.locals.isAuth / isAdmin`. `views/partials/nav.ejs` içinde `<% if (isAuth) { %>` ile menü değişir: giriş yapan kişinin rol rozeti (Admin/Öğrenci), panel ve Çıkış butonları görünür. Giriş yapmışken `/auth/login` açılırsa kim olarak girildiği ve Çıkış butonu gösterilir.

**Geri butonu:** `middlewares/locals.js` → `parentPath()` adresin bir üst seviyesini hesaplar (`/admin/sliders/3` → `/admin/sliders`), `nav.ejs` bunu her sayfada "Geri" butonu olarak basar.
⚠️ Menüyü gizlemek güvenlik değildir! Asıl koruma middleware'de. Öğrenci adres çubuğuna `/admin` yazsa bile `is-admin.js` 403 döner.

**Rol nasıl değişir?** Kayıt olan herkes `ogrenci` olur (`post_register`). Admin rolünü sadece admin verir: `/admin/users/:id` → `controllers/admin/user.js → post_edit` → `user.setRoles(roleIds)`.

**Soru: "Ziyaretçi için rol tablosunda kayıt var mı?"** Hayır; giriş yapmamış herkes ziyaretçidir. Session'da `isAuth` olmaması yeterli.

---

## 2. Beni Hatırla

**Dosyalar:** `views/auth/login.ejs` (checkbox `name="remember"`), `controllers/auth.js → post_login`

```js
if (remember) {
    req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;   // 30 gün
    res.cookie('rememberEmail', user.email, { maxAge: ..., httpOnly: true });
} else {
    req.session.cookie.expires = false;   // tarayıcı kapanınca silinir
}
```

- **İşaretli değilse:** `connect.sid` cookie'si "session cookie"dir, tarayıcı kapanınca silinir → tekrar giriş gerekir.
- **İşaretliyse:** cookie 30 gün yaşar; tarayıcı kapanıp açılsa da giriş devam eder. Session veritabanında olduğu için **sunucu yeniden başlasa bile** oturum kaybolmaz.
- Ek olarak e-posta `rememberEmail` cookie'sine yazılır; çıkış yapınca login formu e-posta dolu gelir (`get_login` → `req.cookies.rememberEmail`).

**Gösterim:** F12 → Application → Cookies → `connect.sid`'in **Expires** sütunu: işaretsizde "Session", işaretlide 30 gün sonrası.

---

## 3. CSRF (Cross-Site Request Forgery)

**Saldırı nedir?** Kullanıcı sitemizde giriş yapmışken kötü bir site, kullanıcının tarayıcısına gizlice bizim sitemize form POST ettirir (örn. "kullanıcıyı sil"). Tarayıcı cookie'yi otomatik eklediği için sunucu bunu gerçek kullanıcı sanar.

**Çözüm (token):** Sunucu her forma tahmin edilemeyen bir token koyar. Kötü site bu token'ı bilemez → isteği reddederiz.

**Nerede?**
| Adım | Dosya |
|---|---|
| csurf'ü aktif etme | `app.js` → `app.use(csurf())` (session'dan SONRA) |
| Token üretme | `app.js` → `res.locals.csrfToken = req.csrfToken()` |
| Forma basma (frontend) | `views/partials/csrf.ejs` → `<input type="hidden" name="_csrf" value="<%= csrfToken %>">` – her form bunu include eder |
| Dosya yüklenen formlar | `action="...?_csrf=<%= csrfToken %>"` (multipart body'yi csurf okuyamadığı için token adreste gider) – örn. `views/admin/slider-form.ejs` |
| Doğrulama | csurf otomatik: `req.body._csrf` / `req.query._csrf` session'daki gizli anahtarla uyuşmazsa `EBADCSRFTOKEN` hatası |
| Hata sayfası | `middlewares/error-handler.js` → 403 "Geçersiz Form" |

**Token nereden geliyor?** csurf, session'a bir gizli anahtar (`csrfSecret`) koyar; `req.csrfToken()` bu anahtardan imzalı bir token üretir. POST gelince token'ı aynı anahtarla doğrular.

**Gösterim:** F12 ile login formundaki hidden `_csrf` input'unu sil → Giriş Yap → 403 sayfası.

**Çıkış neden POST?** GET ile çıkış olsaydı başka bir site `<img src="/auth/logout">` ile kullanıcıyı çıkış yaptırabilirdi. POST + CSRF ile engellendi (`views/partials/nav.ejs`).

---

## 4. Slider: Backend'den nereye gidiyor? (hoca özellikle sordu)

```
Admin /admin/sliders/create  ──POST (multer resim)──▶ controllers/admin/slider.js → Slider.create()
                                                                   │
                                                            sliders tablosu
                                                                   │
Ziyaretçi GET /  ──▶ routes/user.js ──▶ controllers/home.js → index
                       const sliders = await Slider.findAll({ where: { isActive: true }, order: [['order','ASC']] });
                       res.render('index', { sliders, ... });          ◀── VERİ BURADAN GİDER
                                                                   │
views/index.ejs  →  <%- include('partials/slider', { sliders }) %>
views/partials/slider.ejs  →  <% sliders.forEach((s, i) => { %> ... <img src="<%= s.image %>"> ... <% }) %>   ◀── BURADA ALINIR
```

- `isActive` false olan slider gösterilmez, `order`'a göre sıralanır.
- İlk elemana `active` class'ı verilir (`i === 0`) → Bootstrap carousel bununla başlar.

---

## 5. Slugify (SEO uyumlu link)

**Dosyalar:** `helpers/slugfield.js`, `models/announcement.js`, `models/gallery-album.js`

- `"Çiftetelli Ritmi Nasıl Çalınır?"` → `ciftetelli-ritmi-nasil-calinir`
- `slugify(text, { lower: true, strict: true, locale: 'tr' })` → Türkçe karakterleri çevirir, noktalama siler.
- `uniqueSlug()` → aynı slug varsa `-2`, `-3` ekler (url sütunu `unique`).
- **Hook:** `Announcement.beforeValidate(...)` → kayıt her kaydedilmeden önce slug otomatik oluşur. Admin URL alanını boş bırakırsa başlıktan üretilir.
- **Kullanım:** `routes/user.js` → `router.get('/duyurular/:slug', ...)`, controller'da `Announcement.findOne({ where: { url: req.params.slug } })`. EJS'te linkler `/duyurular/<%= a.url %>`.

**Neden?** Arama motorları ve kullanıcılar `/duyurular/5` yerine anlamlı linki tercih eder; link içerikten bilgi verir.

---

## 6. Ziyaretçi Sayacı

**Dosya:** `middlewares/visitor-counter.js`, model `models/visit.js` (her gün bir satır: `date`, `count`)

1. İlk gelişte `req.session.counted` yok → bugünün satırı `findOrCreate` + `increment('count')`, sonra `counted = true`.
2. Sayfayı yenilese de session'da bayrak olduğu için **tekrar sayılmaz** (tekil ziyaretçi).
3. `res.locals.visitors = { today, total }` → `views/partials/footer.ejs` ve admin paneli.
4. Admin panelinde son 7 gün grafiği: `controllers/admin/dashboard.js`.

---

## 7. Online Kullanıcı Sayısı

**Dosya:** `middlewares/online-users.js`

- Session'lar veritabanında **Sessions** tablosunda (`connect-session-sequelize`).
- Her istekte `req.session.lastSeen = Date.now()` yazılır → session değişir → kaydın `updatedAt`'i güncellenir.
- Online = `updatedAt` son **5 dakika** içinde olan session sayısı:
  `store.sessionModel.count({ where: { updatedAt: { [Op.gt]: since } } })`
- Footer'da "Çevrimiçi: X".

**Gösterim:** Normal pencere + gizli pencere ile siteyi aç → sayı artar.

---

## 8. Duyuru-Haber Modülü

- Ziyaretçi: `controllers/announcement.js` → `list` (sayfalama: `findAndCountAll`, `limit`, `offset`, `?page=2`) ve `detail` (slug).
- Admin CRUD: `controllers/admin/announcement.js` + `views/admin/announcement-form.ejs` (CKEditor, kapak resmi).
- Ana sayfada `isHome = true` olan son 3 duyuru.
- İçerik CKEditor HTML'i olduğu için EJS'te `<%- %>` ile (escape edilmeden) basılır; bunu sadece admin girebildiği için kabul edilebilir. Diğer tüm alanlar `<%= %>` ile escape edilir (XSS koruması).

---

## 9. Resim Galerisi

- Modeller: `GalleryAlbum` 1–N `GalleryImage` (`albumId`, albüm silinince CASCADE).
- Yükleme: `helpers/image-upload.js` (multer) → `public/uploads/`, dosya adı `zaman-rastgele.uzantı`, sadece JPG/PNG/WEBP/GIF, en fazla 5 MB.
- Çoklu yükleme: `routes/admin.js` → `upload.array('images', 10)` → `req.files`.
- Ziyaretçi: `/galeri` (eager loading: `include: GalleryImage`), `/galeri/:slug` albüm. Tıklayınca Bootstrap modal lightbox.
- Silinen kaydın dosyası diskten de silinir (`deleteImage`).

---

## 10. Site Map

**Dosya:** `controllers/sitemap.js`
- `/sitemap.xml` → arama motorları için XML. Statik sayfalar + veritabanındaki **her duyuru ve albümün slug'lı linki** dinamik eklenir. `res.type('application/xml')`.
- `/site-haritasi` → aynı bilginin insanlar için HTML hali (footer'da link).

---

## 11. Diğer güvenlik/kalite noktaları

| Konu | Nerede |
|---|---|
| Şifre hash (bcrypt) | `controllers/auth.js` → `bcrypt.hash(password, 10)`, girişte `bcrypt.compare` |
| Session fixation | `post_login` → `req.session.regenerate()` (girişte yeni session id) |
| httpOnly cookie | `app.js` session ayarı – JS cookie'yi okuyamaz |
| Open redirect engeli | `safeReturnUrl()` – sadece `/` ile başlayan site içi adres |
| Sunucu tarafı doğrulama | Sequelize model `validate` (örn. `models/user.js` isEmail) + controller kontrolleri |
| Form hatasında eski değerler | `values` objesi forma geri gönderilir (`views/auth/register.ejs`) |
| Global hata yönetimi | `catch (err) { next(err) }` → `middlewares/error-handler.js` → 500/403 sayfası |
| 404 | `app.js` en sonda |
| Gizli bilgiler | `.env` (git'e gönderilmez), `.env.example` şablon |

---

## 12. Frontend–Backend bağlantı noktaları (özet tablo)

| Sayfa | Route | Controller | Gönderilen veri | View |
|---|---|---|---|---|
| Ana sayfa | `GET /` | `home.index` | `sliders`, `announcements`, `site` | `index.ejs` |
| Duyurular | `GET /duyurular` | `announcement.list` | `announcements`, `currentPage`, `totalPages` | `announcements/list.ejs` |
| Duyuru detay | `GET /duyurular/:slug` | `announcement.detail` | `announcement`, `others` | `announcements/detail.ejs` |
| Galeri | `GET /galeri(/:slug)` | `gallery.index/album` | `albums` | `gallery/index.ejs` |
| İletişim | `GET/POST /iletisim` | `contact.*` | `values`, `errors` | `contact.ejs` |
| Giriş | `GET/POST /auth/login` | `auth.get_login/post_login` | `email`, `remember`, `returnUrl` | `auth/login.ejs` |
| Öğrenci paneli | `GET /ogrenci` | `student.dashboard` | `materials`, `requests` | `student/dashboard.ejs` |
| Admin | `/admin/...` | `controllers/admin/*` | listeler / formlar | `views/admin/*` |
| Her sayfa | (middleware) | `locals`, sayaçlar | `isAuth`, `isAdmin`, `csrfToken`, `visitors`, `onlineCount` | `partials/nav.ejs`, `footer.ejs` |

---

## 13. Hocanın sorabileceği sorular – kısa cevaplar

**S: Cookie ile session farkı ne?**
C: Cookie tarayıcıda tutulur, kullanıcı değiştirebilir. Session sunucuda (bizde veritabanında) tutulur; tarayıcıda sadece imzalı session id'si (`connect.sid`) vardır. Rolleri session'da tuttuğumuz için kullanıcı kendine admin yetkisi veremez.

**S: Session neden veritabanında?**
C: Bellekte tutulsa sunucu yeniden başlayınca herkes çıkış yapardı ve bellek şişerdi. `connect-session-sequelize` ile Sessions tablosunda. Ayrıca online kullanıcı sayısını da buradan hesaplıyoruz.

**S: Şifreyi neden hash'liyorsun, neden bcrypt?**
C: Veritabanı çalınsa bile şifreler okunamasın. bcrypt her şifreye rastgele salt ekler ve yavaş çalışacak şekilde tasarlanmıştır (kaba kuvvete dayanıklı). 10 = salt round.

**S: `res.locals` ile `res.render`'a parametre vermenin farkı?**
C: `res.render('x', {...})` sadece o sayfaya gönderir; `res.locals` o isteğin render ettiği tüm sayfalara (ve partial'lara) gider. Menü, csrfToken, sayaçlar gibi her sayfada lazım olanlar `res.locals`'ta.

**S: `<%= %>` ile `<%- %>` farkı?**
C: `<%= %>` HTML'i escape eder (XSS'e karşı güvenli). `<%- %>` olduğu gibi basar; sadece include ve admin'in CKEditor içeriği için kullandık.

**S: Middleware nedir?**
C: İstek ile cevap arasına giren `(req, res, next)` fonksiyonudur. İşini yapıp `next()` ile sıradakine geçirir ya da cevabı kendisi döner (örn. is-admin 403 döner).

**S: Admin, öğrencinin sayfasına girebiliyor mu?**
C: Evet, `is-student.js` admin'e de izin verir. Öğrenci admin'e giremez.

**S: Öğrenci başka öğrencinin taleplerini görebilir mi?**
C: Hayır. `student.dashboard`'da `where: { userId: req.session.userId }` – id formdan/adresten değil session'dan alınır.

**S: Dosya yüklerken neden `enctype="multipart/form-data"`?**
C: Yoksa tarayıcı dosyanın sadece adını gönderir. multer bu formatı çözer; `upload.single('image')` → `req.file`.

**S: SVG neden yüklenemiyor?**
C: SVG içinde JavaScript olabilir (XSS). `fileFilter` sadece jpg/png/webp/gif kabul ediyor.

**S: Veritabanı?**
C: Sequelize ORM, varsayılan SQLite (`data/database.sqlite`). `config/db.js`'te `DB_DIALECT=mssql` yapılırsa SQL Server'a bağlanır; model/controller kodu değişmez – ORM'nin avantajı bu. Tablolar `sequelize.sync()` ile koddan oluşur (code-first), örnek veriler `models/dummy-data.js`.

**S: Frontend'i nereden aldın?**
C: Bootstrap 5 + Bootstrap Icons (CDN) üzerine kendi `public/css/style.css` dosyamız; fotoğraflar Yusuf Yıldız'ın YouTube/Instagram sayfalarından alınıp `public/img/foto` klasörüne kondu; DataTables (admin tabloları) ve CKEditor (duyuru editörü) CDN'den. Sayfalar EJS partial'larına bölündü.

---

## 14. Demo senaryosu (sunumda sırayla göster)

1. Ana sayfa → slider, footer'daki sayaçlar.
2. Gizli pencere aç → çevrimiçi sayısı arttı.
3. Duyuru detay → adres çubuğunda slug. `/sitemap.xml` göster.
4. Galeri → albüm filtresi (slug), lightbox.
5. Ziyaretçiyken `/admin` yaz → login'e yönlendi.
6. Öğrenci girişi (beni hatırla işaretsiz) → öğrenci paneli, ders talebi gönder. `/admin` yaz → 403.
7. Çıkış → admin girişi (beni hatırla işaretli) → F12'de cookie süresi 30 gün.
8. Admin: slider ekle → ana sayfada göründü. Duyuru ekle (Türkçe başlık) → slug oluştu. Galeriye resim yükle. Ders talebini onayla → öğrenci panelinde "Onaylandı".
9. F12 → formdaki `_csrf` input'unu sil → gönder → 403 (CSRF).
