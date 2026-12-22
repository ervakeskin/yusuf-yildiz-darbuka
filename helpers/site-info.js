// Sitede birden fazla yerde kullanılan sabit tanıtım bilgileri. Kullanan: controllers/home.js ve contact.js
// Kaynak: youtube.com/@yusufyildizmusic (Hakkında + Popüler videolar) ve instagram.com/yusufyildizmusic
// (Aralık 2026 itibarıyla). Video kapakları i.ytimg.com'dan, fotoğraflar Instagram'dan alınıp
// public/img/foto klasörüne kaydedildi.
module.exports = {
    brand: 'Online Darbuka Dersleri',   // sitenin adı (logo, sekme başlığı)
    name: 'Yusuf Yıldız',               // eğitmen
    title: 'Grafik Tasarımcı | Darbuka Eğitmeni',
    channelMotto: 'Kendince yazar, söyler veya yorumlar.',
    businessEmail: 'yusufyildizinfo@gmail.com',      // YouTube "Reklam ve iş birliği için"
    eduEmail: 'onlinedarbukadersleri@gmail.com',       // ders / kayıt iletişimi
    location: 'Türkiye',
    youtubeSince: '26 Ekim 2014',
    whatsapp: '905376887699',
    whatsappText: '0537 688 76 99',
    instagram: 'https://www.instagram.com/yusufyildizmusic/',
    instagramEdu: 'https://www.instagram.com/onlinedarbukadersleri/',
    youtube: 'https://www.youtube.com/@yusufyildizmusic',
    tiktok: 'https://www.tiktok.com/@yusufyildizmusic',
    stats: [
        { value: '48,6 B', label: 'YouTube abonesi', icon: 'youtube' },
        { value: '21,3 Mn', label: 'YouTube görüntülenme', icon: 'eye' },
        { value: '108 B', label: 'Instagram takipçisi', icon: 'instagram' },
        { value: '190', label: 'Video', icon: 'play-btn' }
    ],
    // Instagram öne çıkan hikayelerindeki enstrümanlar
    instruments: [
        ['Darbuka', 'bi-vinyl'], ['Gitar', 'bi-music-note-beamed'], ['Klarnet', 'bi-soundwave'],
        ['Piyano', 'bi-piano'], ['Ney', 'bi-wind'], ['Yan Flüt', 'bi-music-note'],
        ['Saksafon', 'bi-boombox'], ['Bağlama', 'bi-music-note-list']
    ],
    // Kanalın "Popüler" sıralamasındaki ilk 8 video
    popularVideos: [
        { id: 'XF_rMfgUWYg', title: 'Para Bizde – Darbuka Cover', views: '3,4 Mn', duration: '2:59' },
        { id: 'nxhu-JOyW8Y', title: 'Bana Göresin & Gül Belalıdır – Darbuka Cover', views: '1,5 Mn', duration: '6:23' },
        { id: '18VLYQjrvkU', title: 'Allah Allah (Versiyon 1) – Darbuka Cover', views: '1,1 Mn', duration: '3:38' },
        { id: 'd4_cqSmcghM', title: 'Kandıramazsın Beni & Yürü Anca Gidersin – Darbuka Cover', views: '866 B', duration: '6:04' },
        { id: 'bNGrw_LjPmQ', title: 'Çiftetelli – Darbuka Cover', views: '799 B', duration: '4:35' },
        { id: 'DHsdLm1GDx0', title: 'Bursa Çiftetelli – Darbuka Cover', views: '788 B', duration: '2:50' },
        { id: 'UJEqAyGPDWU', title: 'Çılgın Poz – Darbuka Cover', views: '632 B', duration: '2:40' },
        { id: 'egjGM_BOyMo', title: 'Dillere Düşeceğiz – Darbuka Cover', views: '627 B', duration: '2:47' }
    ].map(v => ({
        ...v,
        image: `/img/foto/yt-${v.id}.jpg`,
        url: `https://www.youtube.com/watch?v=${v.id}`
    }))
};
