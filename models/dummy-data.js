// ÖRNEK (SEED) VERİLER
// Veritabanı boşsa ilk çalıştırmada roller, admin + öğrenci hesabı ve örnek içerikler eklenir.
// Hesap bilgileri .env dosyasından okunur (ADMIN_EMAIL / ADMIN_PASSWORD ...).
const bcrypt = require('bcrypt');
const {
    User, Role, Slider, Announcement, GalleryAlbum, GalleryImage, LessonMaterial, ContactMessage, Assignment
} = require('./index');

async function populate() {
    const count = await Role.count();
    if (count > 0) return; // daha önce doldurulmuşsa tekrar ekleme

    // --- Roller ---
    const adminRole = await Role.create({ rolename: 'admin' });
    const studentRole = await Role.create({ rolename: 'ogrenci' });

    // --- Kullanıcılar (şifreler bcrypt ile hash'lenerek kaydedilir) ---
    const admin = await User.create({
        fullname: 'Yusuf Yıldız',
        username: 'yusuf',
        email: process.env.ADMIN_EMAIL,
        password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10)
    });
    await admin.addRole(adminRole);

    const student = await User.create({
        fullname: 'Örnek Öğrenci',
        username: 'ornek.ogrenci',
        email: process.env.STUDENT_EMAIL,
        phone: '0555 000 00 00',
        // Örnek öğrencinin aboneliği bugünden itibaren 1 ay aktif
        subscriptionStart: new Date().toISOString().slice(0, 10),
        subscriptionEnd: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        password: await bcrypt.hash(process.env.STUDENT_PASSWORD, 10)
    });
    await student.addRole(studentRole);

    // --- Slider ---
    await Slider.bulkCreate([
        {
            title: 'Online Darbuka Dersleri',
            subtitle: 'Sıfırdan ileri seviyeye, kişiye özel birebir online darbuka eğitimi.',
            image: '/img/foto/yusuf-renkli.jpg', buttonText: 'Eğitimi İncele', link: '/online-egitim', order: 1
        },
        {
            title: 'Ritmi Ezberleme, Hisset',
            subtitle: 'Doğru teknikle ve keyif alarak çalmayı öğren.',
            image: '/img/foto/yusuf-siyah-beyaz.jpg', buttonText: 'Eğitmen', link: '/egitmen', order: 2
        },
        {
            title: 'Ücretsiz Tanışma Görüşmesi',
            subtitle: 'Kayıt öncesi seviyeni belirleyelim, yol haritanı birlikte çizelim.',
            image: '/img/foto/yt-XF_rMfgUWYg.jpg', buttonText: 'İletişime Geç', link: '/iletisim', order: 3
        }
    ]);

    // --- Duyurular (url alanı hook ile başlıktan otomatik üretilir) ---
    await Announcement.create({
        title: 'Aralık Dönemi Birebir Ders Kayıtları Başladı',
        summary: 'Aralık dönemi için birebir online darbuka dersi kontenjanları açıldı.',
        content: '<p>Aralık dönemi için birebir online darbuka dersi kayıtlarımız başladı. Kontenjan sınırlıdır.</p><p>Kayıt öncesi <strong>ücretsiz tanışma görüşmesi</strong> ile seviyenizi belirliyoruz.</p>',
        image: '/img/foto/afis-egitim-modeli.jpg'
    });
    await Announcement.create({
        title: 'Yeni Video: Çiftetelli 2027 Versiyon – Darbuka Cover',
        summary: 'Çiftetelli 2027 Versiyon darbuka cover videosu YouTube kanalında yayında.',
        content: '<p>Yeni <em>Çiftetelli 2027 Versiyon – Darbuka Cover</em> videosu YouTube kanalımızda yayında.</p><p><a href="https://www.youtube.com/watch?v=fVtK8qybYK4" target="_blank" rel="noopener">Videoyu YouTube’da izleyin</a> ve kanala abone olmayı unutmayın!</p>',
        image: '/img/foto/yt-fVtK8qybYK4.jpg'
    });
    await Announcement.create({
        title: 'Başlangıç Seviyesi İçin Ritim Çalışma Önerileri',
        summary: 'Darbukaya yeni başlayanlar için günlük 15 dakikalık çalışma rutini.',
        content: '<p>Yeni başlayanlar için önerimiz: her gün 15 dakika <strong>düm-tek</strong> temel vuruşları metronomla çalışmak.</p><ul><li>5 dk ısınma</li><li>5 dk temel vuruşlar</li><li>5 dk ritim kalıbı</li></ul>',
        image: '/img/foto/yt-bNGrw_LjPmQ.jpg'
    });

    // --- Galeri ---
    // Albüm 1: YouTube'daki en popüler videoların kapakları, Albüm 2: eğitmen fotoğrafları ve ders afişleri
    const album1 = await GalleryAlbum.create({ name: 'Stüdyo Kayıtları', description: 'YouTube kanalındaki en çok izlenen darbuka cover çekimlerinden' });
    const album2 = await GalleryAlbum.create({ name: 'Fotoğraflar', description: 'Eğitmen fotoğrafları ve ders afişleri' });
    const site = require('../helpers/site-info');
    await GalleryImage.bulkCreate([
        ...site.popularVideos.map(v => ({ image: v.image, caption: v.title, albumId: album1.id })),
        { image: '/img/foto/yusuf-renkli.jpg', caption: 'Yusuf Yıldız ve darbukası', albumId: album2.id },
        { image: '/img/foto/yusuf-siyah-beyaz.jpg', caption: 'Yusuf Yıldız', albumId: album2.id },
        { image: '/img/foto/yusuf-cerceve.jpg', caption: 'Online Darbuka Dersleri', albumId: album2.id },
        { image: '/img/foto/afis-yusuf-yildiz.jpg', caption: 'Online Darbuka Dersleri – Yusuf Yıldız', albumId: album2.id },
        { image: '/img/foto/afis-egitim-modeli.jpg', caption: 'Online Darbuka Dersleri – Eğitim Modeli', albumId: album2.id }
    ]);

    // --- Öğrenci materyalleri ---
    await LessonMaterial.bulkCreate([
        { title: 'Ders 1: Darbuka Tutuşu ve Duruş', level: 'Başlangıç', description: 'Doğru oturuş, darbukanın bacağa yerleşimi ve el pozisyonu. Örnek: Para Bizde cover’ında duruşu inceleyin.', youtubeUrl: 'https://www.youtube.com/watch?v=XF_rMfgUWYg' },
        { title: 'Ders 2: Düm, Tek ve Ka Vuruşları', level: 'Başlangıç', description: 'Üç temel vuruş ve metronomla çalışma. Örnek: Allah Allah cover’ındaki temel vuruşları dinleyin.', youtubeUrl: 'https://www.youtube.com/watch?v=18VLYQjrvkU' },
        { title: 'Ders 3: Çiftetelli Ritmi', level: 'Orta', description: '8/4 çiftetelli kalıbı ve süslemeler. Örnek: Çiftetelli – Darbuka Cover.', youtubeUrl: 'https://www.youtube.com/watch?v=bNGrw_LjPmQ' },
        { title: 'Ders 4: Roll ve Parmak Teknikleri', level: 'İleri', description: 'Split-hand ve roll teknikleri. Örnek: Bana Göresin & Gül Belalıdır cover’ındaki hızlı geçişler.', youtubeUrl: 'https://www.youtube.com/watch?v=nxhu-JOyW8Y' }
    ]);

    // --- İlgilenenler için örnek iletişim mesajları (aynı kişi iki kez yazmış) ---
    await ContactMessage.bulkCreate([
        { name: 'Deniz Kaya', email: 'deniz.kaya@ornek.test', phone: '0532 111 22 33', message: 'Merhaba, hiç darbuka çalmadım. Sıfırdan başlayabilir miyim? Ücretleri öğrenmek istiyorum.' },
        { name: 'Deniz Kaya', email: 'deniz.kaya@ornek.test', phone: '0532 111 22 33', message: 'Tekrar merhaba, tanışma görüşmesi için hafta sonu uygun musunuz?' }
    ]);

    // --- Örnek ödev: hedef öğrenci seçilmediği için TÜM öğrencilere görünür, 3 şarkı ---
    await Assignment.create({
        title: '1. Hafta – Temel Ritimler',
        description: 'Her şarkıyı önce yavaş tempoda, metronomla çal. Düm ve tek vuruşlarının net duyulmasına dikkat et.',
        songs: ['Para Bizde', 'Allah Allah', 'Çiftetelli ritmi (yavaş tempo)'].join('\n'),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
    });

    console.log('Örnek veriler eklendi.');
}

module.exports = populate;
