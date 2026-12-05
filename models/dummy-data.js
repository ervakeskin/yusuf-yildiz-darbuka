// ÖRNEK (SEED) VERİLER
// Veritabanı boşsa ilk çalıştırmada roller, admin + öğrenci hesabı ve örnek içerikler eklenir.
// Hesap bilgileri .env dosyasından okunur (ADMIN_EMAIL / ADMIN_PASSWORD ...).
const bcrypt = require('bcrypt');
const {
    User, Role, Slider, Announcement, GalleryAlbum, GalleryImage, LessonMaterial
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
        email: process.env.ADMIN_EMAIL,
        password: await bcrypt.hash(process.env.ADMIN_PASSWORD, 10)
    });
    await admin.addRole(adminRole);

    const student = await User.create({
        fullname: 'Örnek Öğrenci',
        email: process.env.STUDENT_EMAIL,
        password: await bcrypt.hash(process.env.STUDENT_PASSWORD, 10)
    });
    await student.addRole(studentRole);

    // --- Slider ---
    await Slider.bulkCreate([
        {
            title: 'Online Darbuka Dersleri',
            subtitle: 'Sıfırdan ileri seviyeye, kişiye özel birebir online darbuka eğitimi.',
            image: '/img/slider-1.svg', buttonText: 'Eğitimi İncele', link: '/online-egitim', order: 1
        },
        {
            title: 'Ritmi Ezberleme, Hisset',
            subtitle: 'Doğru teknikle ve keyif alarak çalmayı öğren.',
            image: '/img/slider-2.svg', buttonText: 'Hakkımda', link: '/hakkinda', order: 2
        },
        {
            title: 'Ücretsiz Tanışma Görüşmesi',
            subtitle: 'Kayıt öncesi seviyeni belirleyelim, yol haritanı birlikte çizelim.',
            image: '/img/slider-3.svg', buttonText: 'İletişime Geç', link: '/iletisim', order: 3
        }
    ]);

    // --- Duyurular (url alanı hook ile başlıktan otomatik üretilir) ---
    await Announcement.create({
        title: 'Aralık Dönemi Birebir Ders Kayıtları Başladı',
        summary: 'Aralık dönemi için birebir online darbuka dersi kontenjanları açıldı.',
        content: '<p>Aralık dönemi için birebir online darbuka dersi kayıtlarımız başladı. Kontenjan sınırlıdır.</p><p>Kayıt öncesi <strong>ücretsiz tanışma görüşmesi</strong> ile seviyenizi belirliyoruz.</p>',
        image: '/img/duyuru-1.svg'
    });
    await Announcement.create({
        title: 'Yeni Cover: Çiftetelli Darbuka Cover Yayında',
        summary: 'YouTube kanalımızda yeni çiftetelli darbuka cover videosu yayınlandı.',
        content: '<p>Yeni <em>Çiftetelli Darbuka Cover</em> videomuz YouTube kanalımızda yayında. İzlemeyi ve abone olmayı unutmayın!</p>',
        image: '/img/duyuru-2.svg'
    });
    await Announcement.create({
        title: 'Başlangıç Seviyesi İçin Ritim Çalışma Önerileri',
        summary: 'Darbukaya yeni başlayanlar için günlük 15 dakikalık çalışma rutini.',
        content: '<p>Yeni başlayanlar için önerimiz: her gün 15 dakika <strong>düm-tek</strong> temel vuruşları metronomla çalışmak.</p><ul><li>5 dk ısınma</li><li>5 dk temel vuruşlar</li><li>5 dk ritim kalıbı</li></ul>',
        image: '/img/duyuru-3.svg'
    });

    // --- Galeri ---
    const album1 = await GalleryAlbum.create({ name: 'Stüdyo Kayıtları', description: 'Cover çekimlerinden kareler' });
    const album2 = await GalleryAlbum.create({ name: 'Fotoğraflar', description: 'Yusuf Yıldız fotoğrafları' });
    await GalleryImage.bulkCreate([
        { image: '/img/foto/video-1.jpg', caption: 'Para Bizde - Darbuka Cover', albumId: album1.id },
        { image: '/img/foto/video-2.jpg', caption: 'Bana Göresin & Gül Belalıdır', albumId: album1.id },
        { image: '/img/foto/video-3.jpg', caption: 'Allah Allah - Darbuka', albumId: album1.id },
        { image: '/img/foto/video-4.jpg', caption: 'Kandıramazsın Beni & Yürü Anca Gidersin', albumId: album1.id },
        { image: '/img/foto/video-5.jpg', caption: 'Çiftetelli Darbuka Cover', albumId: album1.id },
        { image: '/img/foto/profil-buyuk.jpg', caption: 'Yusuf Yıldız', albumId: album2.id },
        { image: '/img/foto/profil-renkli.jpg', caption: 'Darbuka ile', albumId: album2.id },
        { image: '/img/foto/profil-yuvarlak.jpg', caption: 'Portre', albumId: album2.id }
    ]);

    // --- Öğrenci materyalleri ---
    await LessonMaterial.bulkCreate([
        { title: 'Ders 1: Darbuka Tutuşu ve Duruş', level: 'Başlangıç', description: 'Doğru oturuş, darbukanın bacağa yerleşimi ve el pozisyonu.', youtubeUrl: 'https://www.youtube.com/@yusufyildizmusic' },
        { title: 'Ders 2: Düm, Tek ve Ka Vuruşları', level: 'Başlangıç', description: 'Üç temel vuruş ve metronomla çalışma.', youtubeUrl: 'https://www.youtube.com/@yusufyildizmusic' },
        { title: 'Ders 3: Çiftetelli Ritmi', level: 'Orta', description: '8/4 çiftetelli kalıbı ve süslemeler.', youtubeUrl: 'https://www.youtube.com/@yusufyildizmusic' },
        { title: 'Ders 4: Roll ve Parmak Teknikleri', level: 'İleri', description: 'Split-hand ve roll teknikleri.', youtubeUrl: 'https://www.youtube.com/@yusufyildizmusic' }
    ]);

    console.log('Örnek veriler eklendi.');
}

module.exports = populate;
