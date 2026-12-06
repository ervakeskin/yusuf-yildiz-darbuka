# Siteyi Yayınlama: Hosting + Domain + Nameserver

Bu rehber, sitenin internete nasıl açılacağını ve hocanın soracağı **domain / DNS / nameserver / hosting** kavramlarını anlatır.

---

## 1. Kavramlar (sözlüde sorulur)

| Kavram | Ne demek? | Bizim projede |
|---|---|---|
| **Hosting** | Sitenin kodunun 7/24 çalıştığı, internete açık bilgisayar (sunucu). | Node.js çalıştırabilen bir hosting: `npm start` ile `app.js` çalışır. |
| **Domain (alan adı)** | İnsanların IP adresi yerine yazdığı isim: `yusufyildizdarbuka.com`. Bir **registrar**'dan (alan adı firması) yıllık kiralanır. | Örn: `yusufyildiz.com.tr` |
| **DNS** | İnternetin telefon rehberi: "bu domain hangi IP'de?" sorusunu cevaplar. | Domain → hosting sunucusunun IP'si |
| **Nameserver (NS)** | Bir domainin DNS kayıtlarını **hangi firmanın sunucularının** tuttuğunu söyler. Registrar panelinde ayarlanır. | Örn: `ns1.hostingfirmasi.com`, `ns2.hostingfirmasi.com` |
| **A kaydı** | Domain → IPv4 adresi. | `@  A  185.x.x.x` |
| **CNAME kaydı** | Domain → başka bir domain (takma ad). | `www  CNAME  yusufyildiz.com.tr` |
| **SSL / HTTPS** | Trafiği şifreler, adres çubuğunda kilit simgesi. Let's Encrypt ile ücretsiz. | Canlıda cookie'ler `secure` olur (`app.js`). |
| **Propagation** | DNS değişikliğinin tüm dünyaya yayılması; birkaç dakika – 48 saat sürebilir. | |

**Bir ziyaretçi siteye girdiğinde ne olur?**
```
Tarayıcı: "yusufyildiz.com.tr nerede?"
  → Registrar'daki NAMESERVER kaydı: "bu domain'in DNS'ini ns1.hostingfirmasi.com tutuyor"
  → ns1.hostingfirmasi.com: "A kaydı: 185.x.x.x"
  → Tarayıcı 185.x.x.x'e HTTPS isteği atar
  → Hosting'deki Nginx/Apache (reverse proxy) isteği Node.js uygulamamıza (app.js, PORT) iletir
  → Express route → controller → model → EJS view → HTML geri döner
```

---

## 2. Projede hosting için yapılan ayarlar

| Ayar | Dosya | Neden |
|---|---|---|
| `PORT` ortam değişkeni | `app.js` → `process.env.PORT \|\| 3000` | Hosting hangi portu verirse onu dinler |
| `NODE_ENV=production` | `.env` | Canlı ortam modu |
| `app.set('trust proxy', 1)` | `app.js` | Uygulama Nginx/proxy arkasında; gerçek https bilgisini görsün |
| `cookie.secure = true` (canlıda) | `app.js` session ayarı | Session cookie sadece HTTPS'te gider |
| Gizli bilgiler `.env`'de | `.env.example` şablon | Şifreler GitHub'a gitmez, hosting panelinden girilir |
| `"engines": { "node": ">=20" }` | `package.json` | Hosting doğru Node sürümünü seçer |

---

## 3. Yöntem A – cPanel'li Türk hosting (Node.js destekli paket)

Natro, Turhost, Güzel Hosting gibi firmaların **"Node.js destekli"** paketlerinde cPanel → **Setup Node.js App** bulunur.

1. **Hosting + domain satın al.** Domain'i aynı firmadan alırsan nameserver'lar otomatik ayarlanır.
2. Domain başka firmadaysa: registrar paneli → **Nameserver / DNS yönetimi** → hosting firmasının verdiği adresleri yaz:
   ```
   ns1.hostingfirmasi.com
   ns2.hostingfirmasi.com
   ```
   (Hosting'in hoş geldin e-postasında yazar.) Yayılma için birkaç saat bekle.
3. cPanel → **Git Version Control** ile GitHub reposunu klonla (ya da **File Manager** ile zip yükle).
4. cPanel → **Setup Node.js App** → *Create Application*:
   - Node.js version: 20+
   - Application mode: Production
   - Application root: proje klasörü
   - Application URL: domain
   - Application startup file: `app.js`
   - Environment variables: `NODE_ENV=production`, `SESSION_SECRET=...`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `STUDENT_EMAIL`, `STUDENT_PASSWORD`
5. Aynı ekranda **Run NPM Install** → sonra **Restart**.
6. cPanel → **SSL/TLS Status** → *Run AutoSSL* (Let's Encrypt). Artık `https://domain` çalışır.

## 4. Yöntem B – Render.com (ücretsiz deneme, domain opsiyonel)

1. render.com → GitHub ile giriş → **New → Web Service** → `yusuf-yildiz-darbuka` reposunu seç.
2. Build command: `npm install` · Start command: `npm start`
3. Environment: `NODE_ENV=production`, `SESSION_SECRET`, `ADMIN_*`, `STUDENT_*` değişkenlerini gir.
4. Site `https://yusuf-yildiz-darbuka.onrender.com` adresinde açılır.
5. Kendi domainini bağlamak için: Render → Settings → **Custom Domains** → domaini ekle. Registrar'ın DNS panelinde Render'ın verdiği kaydı oluştur:
   ```
   www   CNAME   yusuf-yildiz-darbuka.onrender.com
   @     A       (Render'ın gösterdiği IP)
   ```
   Bu yöntemde nameserver değiştirmezsin; registrar'ın kendi DNS'inde **kayıt** eklersin. SSL'i Render otomatik verir.

> ⚠️ Render'ın ücretsiz planında disk kalıcı değildir: SQLite dosyası ve yüklenen resimler yeniden başlatmada sıfırlanır. Kalıcı kullanım için ücretli disk ya da MySQL/PostgreSQL veritabanı gerekir (Sequelize sayesinde sadece `config/db.js` değişir).

## 5. Yöntem C – VPS (DigitalOcean, Hetzner vb.)

1. Ubuntu sunucu kirala → IP adresini al.
2. Registrar DNS panelinde: `@ A <sunucu IP>` ve `www CNAME domain`.
3. Sunucuda: Node.js 20 kur → repoyu `git clone` → `npm install` → `.env` oluştur → `pm2 start app.js` (çökünce yeniden başlatır).
4. **Nginx** reverse proxy: 80/443 portuna gelen isteği `localhost:3000`'e iletir.
5. `certbot --nginx` ile ücretsiz SSL.

---

## 6. Nameserver mı, A kaydı mı? (sık sorulan)

- **Nameserver değiştirmek:** Domainin TÜM DNS yönetimini hosting firmasına devredersin. cPanel hosting'de en kolayı budur.
- **A / CNAME kaydı eklemek:** Nameserver registrar'da kalır, sadece "bu isim şu adrese gitsin" kaydı eklersin. Render/VPS'te kullanılır.

## 7. Ödev videoları için depolama

Öğrenci videoları `storage/odevler` klasörüne yazılır (`helpers/video-storage.js`). Canlıda dikkat edilecekler:

| Konu | Ne yapılır |
|---|---|
| Disk kotası | Hosting paketindeki disk (ör. 10–50 GB) videolar için yeterli olmalı. Kabaca: 20 öğrenci × 5 video × 100 MB ≈ 10 GB. `.env`'deki `ODEV_MAX_MB`, `ODEV_OGRENCI_LIMIT`, `ODEV_SAKLAMA_GUN` ile kontrol edilir. |
| Kalıcı disk | cPanel ve VPS'te disk kalıcıdır. Render ücretsiz planda **değildir** (yeniden başlatmada videolar silinir) → ücretli "Persistent Disk" eklenmeli. |
| Yükleme boyutu | Nginx kullanılıyorsa `client_max_body_size 250M;` eklenmeli (varsayılan 1 MB, büyük videoyu reddeder). cPanel'de PHP değil Node çalıştığı için limit uygulamadadır. |
| Yedek | `storage/odevler` ve veritabanı birlikte yedeklenmeli. Videolar zaten 30 günde silindiği için yedek boyutu sınırlı kalır. |
| Büyürse | Disk yetmezse videolar bulut nesne depolamaya (Amazon S3, Cloudflare R2, Backblaze B2) taşınır. Sadece `helpers/video-storage.js` (multer storage) ve video gönderen fonksiyon değişir; model, route ve view'lar aynı kalır. |

## 8. Kontrol

- `nslookup yusufyildiz.com.tr` → doğru IP dönüyor mu?
- `https://domain/sitemap.xml` → linkler canlı domain ile başlıyor mu? (sitemap adresi istek gelen host'tan üretilir: `controllers/sitemap.js`)
- Giriş yapıp F12 → Cookies → `connect.sid` **Secure** işaretli mi?
