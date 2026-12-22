// =====================================================================
//  UYGULAMANIN GİRİŞ NOKTASI  (npm start -> node app.js)
//  Burada Express ayarlanır ve middleware'ler SIRAYLA bağlanır.
//  Sıra önemlidir: her istek bu listeden yukarıdan aşağı geçer.
// =====================================================================
require('dotenv').config({ quiet: true });
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const csurf = require('csurf');

const { sequelize } = require('./models');
const populate = require('./models/dummy-data');
const { startHomeworkCleanup } = require('./helpers/homework-cleanup');
const { resumeCompression } = require('./helpers/video-compress');

const locals = require('./middlewares/locals');
const visitorCounter = require('./middlewares/visitor-counter');
const onlineUsers = require('./middlewares/online-users');
const errorHandler = require('./middlewares/error-handler');

const userRoutes = require('./routes/user');
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/student');
const adminRoutes = require('./routes/admin');

const app = express();
const isProduction = process.env.NODE_ENV === 'production';

// Hosting'de (Render, cPanel, Nginx arkasında) uygulama bir proxy'nin arkasında çalışır.
// trust proxy sayesinde Express gerçek protokolü (https) ve ziyaretçi IP'sini doğru görür.
if (isProduction) app.set('trust proxy', 1);

// 1) Template engine: views klasöründeki .ejs dosyaları HTML'e çevrilir (res.render)
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// 2) Statik dosyalar: /css, /js, /img, /uploads doğrudan sunulur (controller'a gitmez)
app.use(express.static(path.join(__dirname, 'public')));

// 3) Form verisi (application/x-www-form-urlencoded) -> req.body
app.use(express.urlencoded({ extended: false }));

// 4) Cookie okuma -> req.cookies  ("Beni hatırla" ve ilgilenen ziyaretçi için)
app.use(cookieParser());

// 5) SESSION: Kullanıcıya ait bilgiler SUNUCUDA (veritabanında "Sessions" tablosu) tutulur.
//    Tarayıcıda sadece imzalı session id'si olan "connect.sid" cookie'si bulunur.
const sessionStore = new SequelizeStore({
    db: sequelize,
    checkExpirationInterval: 15 * 60 * 1000, // süresi dolan session'ları 15 dk'da bir sil
    expiration: 24 * 60 * 60 * 1000          // "beni hatırla" yoksa en fazla 1 gün
});
app.use(session({
    secret: process.env.SESSION_SECRET,      // cookie'yi imzalamak için gizli anahtar
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: {
        httpOnly: true,                      // JavaScript cookie'yi okuyamaz (XSS'e karşı)
        sameSite: 'lax',
        secure: isProduction                 // canlıda cookie sadece HTTPS üzerinden gönderilir
        // maxAge YOK -> tarayıcı kapanınca silinen cookie. "Beni hatırla" seçilirse
        // controllers/auth.js içinde 30 güne çıkarılır.
    }
}));

// 6) Tüm sayfalara ortak değişkenler (isAuth, roles, message ...)
app.use(locals);

// 7) Ziyaretçi sayacı ve online kullanıcı sayısı
app.use(visitorCounter);
app.use(onlineUsers(sessionStore));

// 8) CSRF KORUMASI: GET dışındaki (POST) her istekte formdan gelen _csrf token'ı
//    session'daki gizli anahtarla doğrulanır. Uymazsa EBADCSRFTOKEN hatası -> 403.
app.use(csurf());
app.use((req, res, next) => {
    res.locals.csrfToken = req.csrfToken(); // her formda hidden input olarak basılır
    next();
});

// 9) ROUTE'LAR
app.use('/auth', authRoutes);        // giriş, çıkış
app.use('/ogrenci', studentRoutes);  // isAuth + isStudent korumalı
app.use('/admin', adminRoutes);      // isAuth + isAdmin korumalı
app.use(userRoutes);                 // ziyaretçi sayfaları

// 10) Hiçbir route eşleşmezse 404
app.use((req, res) => {
    res.status(404).render('error/404', { title: 'Sayfa Bulunamadı' });
});

// 11) Global hata yakalayıcı. Express 5, async fonksiyonlarda oluşan hataları kendisi yakalayıp
//     buraya gönderir; bu yüzden controller'larda sürekli try/catch yazmaya gerek yoktur.
app.use(errorHandler);

// Veritabanı tablolarını oluştur, boşsa örnek verileri ekle, sonra sunucuyu başlat
(async () => {
    try {
        await sequelize.sync();     // olmayan tabloları oluşturur
        await sessionStore.sync();  // Sessions tablosu
        await populate();           // veritabanı boşsa örnek veriler (models/dummy-data.js)
        startHomeworkCleanup();   // süresi dolan ödev videolarını siler (helpers/homework-cleanup.js)
        resumeCompression();      // yarım kalan video sıkıştırmalarına devam (helpers/video-compress.js)
        const port = process.env.PORT || 3000;
        const server = app.listen(port, () => console.log(`Sunucu çalışıyor: http://localhost:${port}`));
        // Büyük video yüklemeleri uzun sürebilir: Node'un varsayılan 5 dakikalık istek sınırı 2 saate çıkarıldı
        server.requestTimeout = 2 * 60 * 60 * 1000;
        server.headersTimeout = 2 * 60 * 1000;
    } catch (err) {
        console.error('Başlatma hatası:', err);
        process.exit(1);
    }
})();
