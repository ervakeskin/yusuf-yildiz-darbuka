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
| 11 | `errorHandler` | controller'larda oluşan tüm hatalar (Express 5 kendisi yönlendirir) |

**Neden bu sıra?** csurf, token'ın gizli anahtarını session'da tuttuğu için **session'dan sonra** gelmeli. Route'lar da csurf'ten sonra olmalı ki her POST kontrol edilsin.

**Klasörler (MVC benzeri):**
- `models/` → tablolar (Sequelize). İlişkiler `models/index.js`'te.
- `routes/` → "hangi adres hangi fonksiyona" eşlemesi.
- `controllers/` → asıl iş: veritabanından al, `res.render` ile sayfaya gönder.
- `views/` → EJS şablonları (frontend). `partials/` = tekrar eden parçalar (nav, footer, slider...).
- `middlewares/` → araya giren kontroller (yetki, sayaç, hata).
- `helpers/` → yardımcılar (slugify, resim yükleme, site bilgileri).

---

## 0.1 MVC Mimarisi (Model – View – Controller)

Proje MVC desenine göre klasörlenmiştir. Her katmanın tek bir görevi vardır:

| Katman | Klasör | Görevi | Örnek |
|---|---|---|---|
| **Model** | `models/` | Veri ve iş kuralları: tablo yapısı, doğrulama (validate), ilişkiler, hook'lar. Veritabanıyla sadece model konuşur (Sequelize ORM). | `models/announcement.js` → başlık boş olamaz, slug hook'u |
| **View** | `views/` | Kullanıcının gördüğü HTML (EJS şablonları). İçinde iş mantığı yok, sadece controller'ın gönderdiği veriyi gösterir. | `views/partials/slider.ejs` → `sliders` dizisini döner |
| **Controller** | `controllers/` | İsteği alır, modelden veriyi çeker, view'a gönderir (`res.render`) ya da yönlendirir. | `controllers/home.js → index` |
| Route (yardımcı) | `routes/` | Hangi URL'nin hangi controller fonksiyonuna gideceği. | `router.get('/', home.index)` |
| Middleware (yardımcı) | `middlewares/` | Controller'dan önce çalışan ortak kontroller (yetki, sayaç, CSRF, hata). | `is-admin.js` |

**Akış örneği (Ana sayfa):** `GET /` → `routes/user.js` → **Controller** `home.index` → **Model** `Slider.findAll()` → **View** `index.ejs` → HTML.

**Neden MVC?** Görünüm değişince (yeni tema) model ve controller'a dokunulmaz; veritabanı değişince (SQLite → SQL Server) sadece model katmanı/config etkilenir. Kod bölünmüş, test edilebilir ve ekip çalışmasına uygun olur.

## 0.2 Responsive (Uyumlu) Tasarım

Site her ekran boyutuna göre şekil alır (mobil 360px – tablet 768px – masaüstü 1366px+ test edildi, hiçbir sayfada yatay kaydırma yok).

| Teknik | Nerede |
|---|---|
| `<meta name="viewport" content="width=device-width, initial-scale=1.0">` | `views/partials/head.ejs` – mobil tarayıcı sayfayı küçültmeden gerçek genişlikte çizer |
| Bootstrap 12 kolonlu grid: `col-12 col-sm-6 col-lg-3` | Örn. popüler videolar: mobilde 1, küçük tablette 2, masaüstünde 4 sütun (`views/index.ejs`) |
| Breakpoint'ler: `sm` 576px, `md` 768px, `lg` 992px | Navbar `navbar-expand-md`: 768px altında hamburger menü |
| Media query'ler | `public/css/style.css` → `@media (max-width: 767.98px)` slider yüksekliği, admin menüsü yatay butonlar, giriş formu tam genişlik |
| `clamp()` ile akışkan yazı boyutu | Başlıklar ekran genişliğiyle büyür/küçülür |
| `table-responsive` | Admin tabloları dar ekranda kendi içinde kayar |
| `img-fluid`, `object-fit: cover`, `aspect-ratio` | Resimler taşmaz, oranı bozulmaz |

**Gösterim:** Tarayıcı penceresini daralt/genişlet ya da F12 → cihaz simgesi (Ctrl+Shift+M) → iPhone seç.

## 0.3 Kodu okurken: tekrar eden 5 kalıp

Controller'ların neredeyse tamamı bu kalıplardan oluşur. Bunları anlarsan hangi dosya açılırsa açılsın anlatabilirsin.

**1) Listele:** veritabanından al, sayfaya gönder.
```js
exports.list = async (req, res) => {
    const sliders = await Slider.findAll({ order: [['order', 'ASC']] });
    res.render('admin/slider-list', { title: 'Slider Yönetimi', sliders });
};
```
- `async / await`: veritabanı cevap verene kadar bekle, sonra alt satıra geç.
- `findAll` = `SELECT * FROM sliders ORDER BY ...`
- `res.render(sayfa, { ... })`: süslü parantezdeki veriler EJS sayfasında aynı adla kullanılır.

**2) Formdan kaydet:** (`controllers/admin/material.js → post_create`)
```js
const material = form(req.body);                       // formdan sadece izin verilen alanları al
try {
    await LessonMaterial.create(material);             // INSERT. Model kuralları burada kontrol edilir
} catch (err) {                                        // kural bozulduysa formu hatalarla tekrar göster
    return res.status(422).render('admin/material-form', { ..., material, errors: formErrors(err) });
}
req.session.message = { text: 'Materyal eklendi.', class: 'success' };   // sonraki sayfada bir kez görünür
res.redirect('/admin/materials');                                        // kaydettikten sonra listeye dön
```
- `formErrors` (`helpers/form-errors.js`): hata model doğrulamasından geldiyse mesajları verir, başka bir hataysa tekrar fırlatır.
- Neden `redirect`? Kullanıcı sayfayı yenileyince form ikinci kez gönderilmesin.

**3) Tek kaydı bul / düzenle / sil:** `findByPk(req.params.id)` → `kayit.update(...)` ya da `kayit.destroy()`. `req.params.id` adresteki `/sliders/:id` kısmıdır.

**4) Middleware zinciri:** istek soldan sağa ilerler, biri `next()` demezse durur.
```js
router.post('/odevler/:aid/yukle', checkAssignment, checkSubscription, uploadVideo, homework.post_upload);
//                                  ödev bana açık mı  aboneliğim var mı   videoyu al    kaydet
```

**5) Hata yönetimi:** Express 5'te `async` fonksiyonda oluşan hata otomatik olarak `middlewares/error-handler.js`'e gider. Bu yüzden `try/catch` sadece **formu tekrar göstermek** istediğimiz yerlerde vardır.

| `req` içindekiler | Nereden gelir |
|---|---|
| `req.body` | formdaki alanlar (`name="..."`) |
| `req.params` | adresteki değişken: `/duyurular/:slug` |
| `req.query` | adresteki soru işaretinden sonrası: `?page=2` |
| `req.session` | sunucuda tutulan giriş bilgisi |
| `req.file` | multer'ın aldığı dosya |

| Sequelize | SQL karşılığı |
|---|---|
| `findAll({ where, order, limit })` | `SELECT ... WHERE ... ORDER BY ... LIMIT` |
| `findByPk(5)` / `findOne({ where })` | `SELECT ... WHERE id = 5` / ilk eşleşen |
| `create` / `update` / `destroy` / `count` | `INSERT` / `UPDATE` / `DELETE` / `COUNT(*)` |
| `include: Role` | `JOIN` (ilişkili tabloyu da getir) |
| `[Op.gt]` / `[Op.ne]` / `[Op.or]` | `>` / `<>` / `OR` |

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
   - `User.findOne({ where: { [Op.or]: [{ username: login }, { email: login }] }, include: Role })` → kullanıcı adı **ya da** e-posta ile bulunur, rolleri de gelir
   - `bcrypt.compare(password, user.password)` → şifre doğru mu
   - `req.session.isAuth = true; req.session.userId = ...; req.session.roles = ['admin']`
2. **Kontrol:** `middlewares/is-auth.js` (giriş yapmış mı?) ve `middlewares/is-admin.js` (rolü admin mi?)
3. **Uygulama:** `routes/admin.js` başında `router.use(isAuth, isAdmin);` → bu dosyadaki **tüm** route'lar korunur. `routes/student.js` de `router.use(isAuth, isStudent)`.

**Frontend tarafı:** `middlewares/locals.js` → `res.locals.isAuth / isAdmin`. `views/partials/nav.ejs` içinde `<% if (isAuth) { %>` ile menü değişir: giriş yapan kişinin rol rozeti (Admin/Öğrenci), panel ve Çıkış butonları görünür. **Giriş sayfası:** sağ üstteki "Giriş Yap" butonu ayrı giriş sayfasına (`GET /auth/login` → `views/auth/login.ejs`) götürür. Ziyaretçi `/admin` gibi korumalı bir adrese giderse `is-auth.js` onu `/auth/login?returnUrl=/admin` adresine yönlendirir ve "giriş yapmalısınız" mesajı gösterilir. Giriş başarılı olunca `returnUrl`'e (örn. /admin) dönülür; hatalı şifrede aynı sayfa 422 koduyla, mesaj ve girilen kullanıcı adıyla tekrar çizilir. `returnUrl` sadece `/` ile başlayan site içi adres olabilir; `//` ile başlayan ya da ters bölü (`\`) içeren adres reddedilir (open redirect engeli).

**Geri butonu:** `middlewares/locals.js` → `parentPath()` adresin bir üst seviyesini hesaplar (`/admin/sliders/3` → `/admin/sliders`), `nav.ejs` bunu her sayfada "Geri" butonu olarak basar.
⚠️ Menüyü gizlemek güvenlik değildir! Asıl koruma middleware'de. Öğrenci adres çubuğuna `/admin` yazsa bile `is-admin.js` 403 döner.

**Öğrenci hesabı nasıl açılır?** Kendi kendine kayıt **kapalıdır**; `/auth/register` iletişim sayfasına yönlendirir. Hesabı eğitmen açar: **Kullanıcılar → Öğrenci Ekle** (`/admin/users/create` → `controllers/admin/user.js → post_create`). Kullanıcı adı ve şifreyi o belirler, e-posta isteğe bağlıdır, hesap `ogrenci` rolü alır. Şifre veritabanına `bcrypt.hash` ile yazılır; düz hali eğitmene **sadece o cevapta bir kez** gösterilir. Öğrenci şifresini unutursa eğitmen `/admin/users/:id` sayfasından yenisini verir. Öğrenci şifresini Profilim sayfasından değiştirebilir.

**Rol nasıl değişir?** Admin rolünü sadece admin verir: `/admin/users/:id` → `controllers/admin/user.js → post_edit` → `user.setRoles(roleIds)`.

**Soru: "Ziyaretçi için rol tablosunda kayıt var mı?"** Hayır; giriş yapmamış herkes ziyaretçidir. Session'da `isAuth` olmaması yeterli.

---

## 2. Beni Hatırla

**Dosyalar:** `views/auth/login.ejs` (giriş sayfasındaki checkbox `name="remember"`), `controllers/auth.js → post_login`

```js
if (remember) {
    req.session.cookie.maxAge = 30 * 24 * 60 * 60 * 1000;   // 30 gün
    res.cookie('rememberEmail', login, { maxAge: ..., httpOnly: true });
} else {
    req.session.cookie.expires = false;   // tarayıcı kapanınca silinir
}
```

- **İşaretli değilse:** `connect.sid` cookie'si "session cookie"dir, tarayıcı kapanınca silinir → tekrar giriş gerekir.
- **İşaretliyse:** cookie 30 gün yaşar; tarayıcı kapanıp açılsa da giriş devam eder. Session veritabanında olduğu için **sunucu yeniden başlasa bile** oturum kaybolmaz.
- Ek olarak girişte yazılan kullanıcı adı (ya da e-posta) `rememberEmail` cookie'sine yazılır; çıkış yapınca giriş sayfası kullanıcı adı dolu ve kutu işaretli gelir (`controllers/auth.js → get_login`, `res.locals.rememberEmail`).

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

## 10.1 Ödev Sistemi (eğitmen ödev verir, öğrenci her şarkı için video yükler)

**Akış:**
1. Eğitmen **Admin → Ödev Ver** (`/admin/assignments/create`, `controllers/admin/assignment.js`) ile ödev açar: başlık, açıklama, **şarkılar (her satır bir şarkı, sınır yok)**, isteğe bağlı son tarih, açık/kapalı, hedef öğrenciler.
2. Ödev `assignments` tablosuna (`models/assignment.js`) yazılır. Hedef öğrenciler çoka-çok ara tabloda tutulur (`assignmentStudents`, `models/index.js`). **Hiç öğrenci seçilmezse ödev tüm öğrencilere** görünür.
3. Öğrenci `/ogrenci/odevler` sayfasında kendisine görünen ödevleri ve her şarkıyı görür (`helpers/assignments.js → visibleAssignments`). Kural: hedef listesi boş **ya da** öğrenci listede. Kapatılan ödev, öğrencinin teslimi varsa arşiv olarak görünür (yükleme butonu olmaz).
4. Öğrenci bir şarkının **Video yükle** butonuna basar → `/ogrenci/odevler/:aid/yukle` → video `homeworks` tablosuna `assignmentId` + `song` ile kaydedilir. **Öğrenci başına video sayısı sınırı yok**; aynı şarkıya birden fazla video da yüklenebilir.
5. Eğitmen ödevin **Teslimler** sayfasında (`/admin/assignments/:id`) videoları öğrenci → şarkı gruplu görür, **İzle** deyince öğrencinin klasöründeki videoya gider, geri bildirim yazar → öğrenci "İncelendi" ve yorumu görür.

| Soru | Cevap / dosya |
|---|---|
| Ödev–teslim ilişkisi? | `Assignment.hasMany(Homework)` (bir ödevin çok teslimi), `Homework.belongsTo(User)` (teslim bir öğrencinin), `Assignment.belongsToMany(User, { through: 'assignmentStudents' })` (hedef öğrenciler). Ödev silinince teslimleri ve videoları da silinir. |
| Öğrenci başkasına verilen ödeve URL yazarak yükleyebilir mi? | Hayır. Yükleme adreslerinin önünde `middlewares/can-upload.js → checkAssignment` çalışır: ödev bu öğrenciye verilmiş **ve açık** değilse 404. Şarkı da ödevin listesinde olmalı (`homework.post_upload`, yoksa 422). |
| Yüklemeyene hatırlatma nasıl gidiyor? | Ödev sayfasında (`/admin/assignments/:id`) **Henüz yüklemeyenler** listesi çıkar. `controllers/admin/assignment.js → detail` ödevin şarkılarını öğrencinin yükledikleriyle karşılaştırıp eksikleri bulur. **Hatırlat** butonu `helpers/whatsapp.js`'in ürettiği `https://wa.me/numara?text=mesaj` linkidir: WhatsApp mesaj yazılı açılır, eğitmen gönderir. Mesajı site kendisi göndermez; bunun için ücretli WhatsApp Business API gerekir. |
| Şarkı sayısı neden sınırsız? | Şarkılar ayrı tablo yerine `songs` metin alanında satır satır tutulur (`songList()` metodu diziye çevirir). Eğitmen istediği kadar satır yazar. |

| Soru | Cevap / dosya |
|---|---|
| Video nerede saklanıyor? | Sunucunun diskinde `storage/odevler/` klasöründe. Veritabanında sadece dosya adı, boyut, tarih tutulur. Yükleme, izletme ve silme fonksiyonlarının hepsi `helpers/video.js` içindedir (`uploadVideo`, `saveHomework`, `sendVideo`, `deleteVideo`). |
| Neden `public/uploads` değil? | `public` altındaki her dosya adresi bilen herkese açıktır. `storage` klasörü **statik sunulmaz**; video sadece `GET /ogrenci/odevler/teslim/:id/video` route'undan, **sahiplik kontrolüyle** (`where: { id, userId: req.session.userId }`) gelir. Başka öğrencinin id'sini yazan 404 alır, giriş yapmayan login'e gider. Admin `/admin/homeworks/:id/video` ile hepsini izler. |
| Video nasıl oynatılıyor? | Önce controller yetkiyi kontrol eder, sonra `helpers/video.js → sendVideo` dosyayı `res.sendFile` ile gönderir. `sendFile` HTTP **Range** isteğini destekler (206) → video tamamı inmeden oynar, ileri sarılabilir. |
| Ne kadar saklanıyor? | **Aboneliğe bağlı** (`helpers/subscription.js`). Silinme tarihi = min(yükleme + `ODEV_MAX_GUN` (90), abonelik bitişi + `ABONELIK_BITINCE_SAKLAMA_GUN` (30)). Abonelik sürdükçe videolar durur, bitince 30 gün sonra video + ödev bilgileri (başlık, not, geri bildirim) silinir. `helpers/video-cleanup.js` sunucu açılınca ve **6 saatte bir** bu kuralı uygular; kaydı olmayan dosyaları (ör. yarım kalan yükleme) da temizler. |
| Videolar çok büyük, ne yapıldı? | 1) Tek video **2 GB**'a kadar (`ODEV_MAX_MB=2048`). 2) **Otomatik sıkıştırma** (`helpers/video-compress.js`): yüklenen video arka planda **ffmpeg** ile 720p H.264 MP4'e çevrilir (en uzun kenar 1280, CRF 28, `faststart`). Testte 25 saniyelik 1080p video **36.7 MB → 1.9 MB** oldu. 3) Saklama süresi dolunca silme. Admin listesinde toplam MB ve orijinal boyut görünür. |
| Sıkıştırma nasıl çalışıyor? | Kayıt `videoStatus='İşleniyor'` ile açılır, controller `compressVideos()` fonksiyonunu `await` yazmadan çağırır; öğrenci beklemez. Fonksiyon bir `while` döngüsüdür: veritabanından "İşleniyor" durumundaki ilk videoyu alır, küçültür, "Hazır" yapar, sıradakine geçer. `working` değişkeni aynı anda ikinci bir döngü başlamasını engeller. Yeni dosya en az %10 küçükse eskisinin yerine geçer, değilse ya da hata olursa **orijinal kalır**. Sıra veritabanında durduğu için sunucu kapanıp açılınca yarım kalanlar devam eder. 15 MB altına dokunulmaz. |
| 2 GB video sunucuyu yormaz mı? | multer dosyayı belleğe almadan parça parça diske yazar; Node'un 5 dakikalık istek sınırı `app.js`'te 2 saate çıkarıldı. |
| Hangi dosyalar kabul? | `.mp4 .webm .mov .m4v .3gp .mkv` uzantısı **ve** `video/*` türü (`helpers/video.js → fileFilter`). Dosya adı öğrenciden alınmaz: `userId-zaman-rastgele.uzantı`. Böylece kimse başka dosyanın üzerine yazamaz. |
| CSRF? | Form `multipart/form-data` olduğu için body multer'dan önce okunamaz → token action adresinde `?_csrf=`. Token'sız gönderim 403. |
| Hata olursa dosya? | `helpers/video.js → uploadFail`: form hatalıysa yüklenen dosya silinir ve hata mesajı döner. Doğruysa `saveHomework` kaydı oluşturur, `uploadOk` başarı cevabını verir. |
| Yüklemeyi nasıl hızlandırdın? | Beklemenin sebebi büyük dosyanın internetten gitmesiydi. `public/js/video-shrink.js` 10 MB'tan büyük videoyu **yüklemeden önce** öğrencinin tarayıcısında 720p'ye küçültür (Mediabunny kütüphanesi). Tarayıcı desteklemezse orijinal video yüklenir, sunucuda küçültülür. |
| Promise nerede kullandın? | `controllers/home.js` (`Promise.all`: üç sorgu aynı anda), `helpers/video-compress.js → runFfmpeg` ve `public/js/video-upload.js → uploadVideo` (`new Promise`, resolve/reject), `public/js/video-upload.js → sendForm` (`.then().then().catch()` zinciri: küçült → yükle → yönlendir). `async/await` de Promise'i beklemenin kısa yazımıdır. |
| Yükleme yüzdesi? | `public/js/video-upload.js` (öğrenci ve eğitmen formlarında ortak) formu XMLHttpRequest ile gönderir, `upload.onprogress` ile ilerleme çubuğu gösterir. |
| Onlarca öğrenci olunca? | Videolar 720p'ye küçültüldüğü ve süresi dolanlar silindiği için disk yavaş dolar. Yetmezse hosting'in diski büyütülür ya da videolar bir bulut deposuna taşınır; bunun için sadece `helpers/video.js` değişir. |

---

## 10.1.1 Öğrenci klasörleri, eğitmenin videoları ve genel yorumlar

**Admin → Öğrenciler** (`/admin/students`) her öğrenciyi bir klasör olarak gösterir. Klasöre girince **tek panelde**: öğrenciden gelen videolar + geri bildirim, eğitmenin gönderdiği videolar, genel yorumlar.

| Soru | Cevap / dosya |
|---|---|
| Klasör diskte gerçek klasör mü? | Hayır. Videolar depoda rastgele adla durur; klasör, `homeworks.userId` ile **gruplanmış görünümdür** (`controllers/admin/student.js → list, panel`). |
| Eğitmenin videosu ile öğrencininki nasıl ayrılıyor? | Aynı tabloda `homeworks.sender` sütunu: `ogrenci` ya da `egitmen`. `userId` iki durumda da **klasörün sahibi öğrencidir**. Böylece sahiplik kontrolü, sıkıştırma, saklama süresi ve temizlik tek kodla çalışır. |
| Öğrenci eğitmenin videosunu silebilir mi? | Hayır, `homework.post_delete` sorgusunda `sender: 'ogrenci'` şartı var. İzleyebilir; başka öğrenci ise 404 alır. |
| Genel yorum nedir? | Bir videoya bağlı olmayan yazışma: `models/comment.js` (`studentId` = klasör, `authorId` = yazan). Eğitmen klasörden, öğrenci Ödevlerim sayfasının altından yazar. Öğrencinin `studentId` değeri formdan değil **session'dan** alınır, başkasının klasörüne yazamaz. |
| XSS? | Yorum `<%= %>` ile basılır; `<b>` gibi etiketler çalışmaz, yazı olarak görünür. |

---

## 10.1.2 Öğrenci yorumları (sitede görünen referanslar)

Akış: öğrenciye `/yorum-yaz` linki gönderilir → puan, ad ve yorum yazar → kayıt `Bekliyor` olur → yönetici `/admin/reviews`'ta **Yayınla** der → ana sayfada (son 3) ve `/yorumlar`'da (hepsi) görünür.

| Soru | Cevap / dosya |
|---|---|
| Genel yorumdan farkı? | `models/comment.js` eğitmen–öğrenci arasındaki **özel** yazışma, `models/review.js` herkesin gördüğü **referans** yorumudur. |
| Onaysız yorum neden görünmez? | Ziyaretçi sayfalarının sorgusunda `where: { status: 'Yayında' }` var (`controllers/review.js`, `controllers/home.js`). |
| Kişi kendi yorumunu yayına alabilir mi? | Hayır. Formdan sadece `name`, `rating`, `text` alınır; isteğe `status` eklense de yok sayılır (mass assignment engeli). Durumu sadece `isAdmin` korumalı route değiştirir. |
| Giriş gerekmiyor, spam? | Onay zorunlu + CSRF + görünmez "bal küpü" alanı (botlar doldurur, kayıt yapılmaz) + aynı oturumdan 10 dakikada bir yorum. |
| Yıldızlar nasıl çalışıyor? | JavaScript yok: 5 radio buton, CSS `:checked ~ label` ile boyanır. Puan sunucuda 1–5 arası doğrulanır. |

## 10.2 Abonelik

| Soru | Cevap / dosya |
|---|---|
| Abonelik nerede tutuluyor? | `users` tablosunda `subscriptionStart` ve `subscriptionEnd` (tarih). Admin `/admin/users/:id` sayfasından girer; "+1 ay", "+3 ay", "Bugün bitir" butonları tarihi doldurur. |
| Aktif mi nasıl anlaşılıyor? | `helpers/subscription.js → status(user)`: `subscriptionEnd` bugün veya sonrasıysa aktif. Admin her zaman aktif sayılır. |
| Neye etki ediyor? | Aktif değilse: ödev yükleme **sunucuda**, video alınmadan önce reddedilir (`middlewares/can-upload.js → checkSubscription`, 403), buton kapanır; ders materyallerinin videoları gönderilmez (`controllers/student.js`, sadece başlık + kilit). Saklama süresi aboneliğe göre hesaplanır (10.1). |
| Öğrenci ne görüyor? | Panelde ve Ödevlerim'de abonelik kutusu (`views/partials/subscription-box.ejs`): kalan gün, bitiş, bittiyse verilerin silineceği tarih. |
| Abonelik bitince hesap silinir mi? | Hayır. Hesap ve iletişim geçmişi kalır (yeniden abone olursa tanınır); sadece ödev videoları ve bilgileri süre dolunca silinir. |

---

## 10.3 İlgilenenleri hatırlama

| Taraf | Nasıl | Dosya |
|---|---|---|
| Ziyaretçi | İletişim formunda "Bilgilerimi hatırla" işaretliyse ad, e-posta, telefon tarayıcıda 1 yıllık `ilgilenen` cookie'sine (httpOnly) yazılır. Tekrar gelince "Tekrar hoş geldin" denir, iletişim formu dolu gelir. "Ben değilim / beni unut" ile silinir. | `helpers/returning-visitor.js`, `controllers/contact.js`, `middlewares/locals.js` (`res.locals.returning`) |
| Admin | **İlgilenenler** sayfası: iletişim mesajları, kayıtlı kullanıcılar ve ders talepleri **e-postaya göre tek satırda** toplanır (e-postası olmayan öğrenci kullanıcı adıyla listelenir). Hesabı olmayan kişide **öğrenci hesabı aç** butonu var, form dolu gelir. Durum: İlgilendi / Kayıtlı, abone değil / Aktif öğrenci / Eski öğrenci. Mesaj sayısı, ilk ve son temas tarihi, WhatsApp kısayolu. | `controllers/admin/lead.js`, `views/admin/lead-list.ejs` |
| Mesaj detayı | "Bu kişi daha önce N kez yazdı", kayıtlı öğrenciyse kullanıcı sayfasına link. Kullanıcı düzenleme sayfasında da iletişim geçmişi var. | `controllers/admin/message.js`, `views/admin/user-edit.ejs` |
| Eşleştirme | E-postalar model setter'ı ile **küçük harfe** çevrilip kaydedilir; `Ayse@X.com` ile `ayse@x.com` aynı kişidir. | `models/user.js`, `models/contact-message.js` |

---

## 11. Diğer güvenlik/kalite noktaları

| Konu | Nerede |
|---|---|
| Şifre hash (bcrypt) | `controllers/admin/user.js → post_create` → `bcrypt.hash(password, 10)`, girişte `controllers/auth.js` → `bcrypt.compare` |
| Session fixation | `post_login` → `req.session.regenerate()` (girişte yeni session id) |
| httpOnly cookie | `app.js` session ayarı – JS cookie'yi okuyamaz |
| Open redirect engeli | `safeReturnUrl()` – sadece `/` ile başlayan site içi adres; `//` ve ters bölü reddedilir |
| Sunucu tarafı doğrulama | Sequelize model `validate` (örn. `models/user.js` isEmail) + controller kontrolleri |
| Form hatasında eski değerler | `values` objesi forma geri gönderilir (`views/admin/user-create.ejs`) |
| Global hata yönetimi | Express 5 `async` hataları kendisi yakalar → `middlewares/error-handler.js` → 500/403 sayfası |
| 404 | `app.js` en sonda |
| Gizli bilgiler | `.env` (git'e gönderilmez), `.env.example` şablon |

---

## 12. Frontend–Backend bağlantı noktaları (özet tablo)

| Sayfa | Route | Controller | Gönderilen veri | View |
|---|---|---|---|---|
| Ana sayfa | `GET /` | `home.index` | `sliders`, `announcements`, `reviews`, `site` | `index.ejs` |
| Duyurular | `GET /duyurular` | `announcement.list` | `announcements`, `currentPage`, `totalPages` | `announcements/list.ejs` |
| Duyuru detay | `GET /duyurular/:slug` | `announcement.detail` | `announcement`, `others` | `announcements/detail.ejs` |
| Galeri | `GET /galeri(/:slug)` | `gallery.index/album` | `albums` | `gallery/index.ejs` |
| İletişim | `GET/POST /iletisim` | `contact.*` | `values`, `errors` | `contact.ejs` |
| Giriş | `GET/POST /auth/login` | `auth.get_login / post_login` | `login`, `returnUrl`, `rememberEmail`, `loginError` | `auth/login.ejs` |
| İlgilenenler | `GET /admin/leads` | `lead.list` | `leads` (e-postaya göre gruplanmış) | `admin/lead-list.ejs` |
| Öğrenci ekle (admin) | `GET/POST /admin/users/create` | `admin/user.get_create / post_create` | `values`, `errors`, `created` | `admin/user-create.ejs` |
| Öğrenci klasörleri (admin) | `GET /admin/students(/:id)`, `POST .../video`, `.../comments` | `admin/student.*` | `folders` / `received`, `sent`, `comments` | `admin/student-list.ejs`, `student-panel.ejs` |
| Öğrenci yorumları | `GET /yorumlar`, `GET/POST /yorum-yaz` | `review.*` | `reviews` / `values`, `errors`, `sent` | `reviews.ejs`, `review-form.ejs` |
| Yorum onaylama (admin) | `GET /admin/reviews`, `POST .../:id/status`, `/delete` | `admin/review.*` | `reviews`, `link` | `admin/review-list.ejs` |
| Öğrenci paneli | `GET /ogrenci` | `student.dashboard` | `materials`, `requests` | `student/dashboard.ejs` |
| Ödev ver (admin) | `GET/POST /admin/assignments(/create, /:id/edit)` | `admin/assignment.*` | `assignment`, `students` | `admin/assignment-*.ejs` |
| Ödevlerim | `GET /ogrenci/odevler`, `GET/POST /ogrenci/odevler/:aid/yukle` | `homework.*` | `assignments` (şarkılar + teslimler), `fromTeacher`, `comments`, `config` | `student/homework-*.ejs` |
| Ödev videosu | `GET /ogrenci/odevler/teslim/:id/video` | `homework.video` | video dosyası (res.sendFile, Range) | `<video>` etiketi |
| Admin | `/admin/...` | `controllers/admin/*` | listeler / formlar | `views/admin/*` |
| Her sayfa | (middleware) | `locals`, sayaçlar | `isAuth`, `isAdmin`, `csrfToken`, `visitors`, `onlineCount` | `partials/nav.ejs`, `footer.ejs` |

---

## 13. Hocanın sorabileceği sorular – kısa cevaplar

**S: Her fonksiyonda neden try/catch yok?**
C: Express 5 kullanıyoruz; `async` fonksiyonda oluşan hatayı kendisi yakalayıp hata middleware'ine gönderir. `try/catch`'i sadece form hatasında formu tekrar göstermek için yazdım.

**S: `[].concat(req.body.roles || [])` ne yapıyor?**
C: Tek kutu işaretlenince formdan metin, birden fazla işaretlenince dizi gelir. `concat` ikisini de diziye çevirir, kodun devamı hep diziyle çalışır.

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

**S: Domain, nameserver, hosting nasıl bağlanır?**
C: Ayrıntılar `YAYINLAMA.md`'de. Kısaca: hosting kodun çalıştığı sunucu, domain insanların yazdığı isim. Registrar panelinde nameserver'ları hosting firmasınınkiler yaparız (ns1/ns2); hosting'in DNS'i domaini sunucu IP'sine (A kaydı) yönlendirir. Hosting'de Nginx/cPanel isteği Node.js uygulamamıza (`PORT`) iletir. Canlıda `NODE_ENV=production` ile `trust proxy` ve `secure` cookie açılır.

**S: Proje MVC mi?**
C: Evet: `models/` (Sequelize modelleri), `views/` (EJS), `controllers/`. Route'lar URL'yi controller'a bağlar, middleware'ler araya girer. Bkz. bölüm 0.1.

**S: Frontend'i nereden aldın? Tasarım nasıl yapıldı?**
C: Bootstrap 5 ızgara/bileşenleri (CDN) üzerine **kendi temamız** (`public/css/style.css`). Tasarım dili eğitmenin kendi ders afişlerinden alındı: kömür grisi grenli zemin (CSS'te küçük bir SVG gürültü deseni), el yazısı "Online" (Great Vibes), kalın turuncu başlıklar (Poppins), turuncu vurgulu metin, damla şeklinde fotoğraf çerçevesi (`.blob-photo`, border-radius ile), logo yanındaki el çizimi darbuka (`public/img/darbuka-cizim.svg`, elle çizilmiş SVG yolları). Slider afiş düzeninde: solda yazı, sağda fotoğraf (`mask-image` ile zemine karışır). Fotoğraflar ve afişler eğitmenden, video kapakları YouTube'dan. DataTables ve CKEditor CDN'den. Sayfalar EJS partial'larına bölündü.

---

**S: Öğretmen ödev verince öğrenci nasıl görüyor?**
C: Ödev `assignments` tablosuna yazılır. Öğrenci `/ogrenci/odevler`'e girince `helpers/assignments.js → visibleAssignments` hedef öğrenci listesi boş olan (herkese) ya da bu öğrenciyi içeren ödevleri getirir. Yükleme isteğinde aynı kontrol sunucuda tekrar yapılır (`middlewares/can-upload.js`); butonu gizlemek tek başına güvenlik değildir.

**S: Büyük videoları nasıl küçülttünüz?**
C: `helpers/video-compress.js`: yükleme bitince `compressVideos()` çağrılır, arka planda ffmpeg ile 720p H.264 MP4'e çevrilir (sırayla, aynı anda tek video). Öğrenci beklemez; bitince dosya değiştirilir, eski silinir. Küçülmezse ya da hata olursa orijinal kalır.

## 14. Demo senaryosu (sunumda sırayla göster)

1. Ana sayfa → slider, footer'daki sayaçlar.
2. Gizli pencere aç → çevrimiçi sayısı arttı.
3. Duyuru detay → adres çubuğunda slug. `/sitemap.xml` göster.
4. Galeri → albüm filtresi (slug), lightbox.
5. Ziyaretçiyken `/admin` yaz → giriş sayfasına yönlendi, "giriş yapmalısınız" mesajı. Sol alttaki sabit **Geri** butonunu göster (sayfa kaydırılınca da yerinde).
6. Öğrenci girişi (beni hatırla işaretsiz) → öğrenci paneli, ders talebi gönder. `/admin` yaz → 403.
7. Çıkış → admin girişi (beni hatırla işaretli) → F12'de cookie süresi 30 gün.
8. Admin: slider ekle → ana sayfada göründü. Duyuru ekle (Türkçe başlık) → slug oluştu. Galeriye resim yükle. Ders talebini onayla → öğrenci panelinde "Onaylandı".
9. F12 → formdaki `_csrf` input'unu sil → gönder → 403 (CSRF).
10. Admin: öğrencinin aboneliğini "Bugün bitir" yap → öğrencide yükleme kapandı, materyaller kilitlendi, silinme tarihi görünüyor. İletişim formunu iki kez doldur → İlgilenenler'de tek satır, 2 mesaj; formu tekrar açınca "Tekrar hoş geldin".
11. Admin: **Ödev Ver** → başlık + 3-4 şarkı (her satıra bir) → kimseyi seçmeden kaydet. Öğrenci: Ödevlerim → ödev ve şarkılar görünür → bir şarkıya video yükle (ilerleme çubuğu) → "küçültülüyor…" → birkaç saniye sonra yenile, boyut küçülmüş. Admin: ödevin Teslimler sayfası → öğrenci/şarkı gruplu → İzle → geri bildirim yaz → öğrencide "İncelendi". Başka id ile `/ogrenci/odevler/teslim/99/video` → 404.
12. Admin: **Kullanıcılar → Öğrenci Ekle** → hesap aç, bilgileri kopyala. **Öğrenciler** → klasöre gir → video gönder, genel yorum yaz. Gizli pencerede o kullanıcı adıyla gir → Ödevlerim'de video ve yorum görünür, cevap yaz → admin klasöründe "Yorum yazdı" etiketi.
13. Gizli pencerede `/yorum-yaz` → yıldız ver, yorum yaz → ana sayfada henüz yok. Admin: **Öğrenci Yorumları** → Yayınla → ana sayfada göründü.
