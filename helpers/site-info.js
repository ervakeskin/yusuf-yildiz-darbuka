// Sitede birden fazla yerde kullanılan sabit tanıtım bilgileri
module.exports = {
    name: 'Yusuf Yıldız',
    whatsapp: '905376887699',
    whatsappText: '0537 688 76 99',
    instagram: 'https://www.instagram.com/yusufyildizmusic/',
    instagramEdu: 'https://www.instagram.com/onlinedarbukadersleri/',
    youtube: 'https://www.youtube.com/@yusufyildizmusic',
    tiktok: 'https://www.tiktok.com/@yusufyildizmusic',
    stats: [
        { value: '48,6 B', label: 'YouTube abonesi', icon: 'youtube' },
        { value: '108 B', label: 'Instagram takipçisi', icon: 'instagram' },
        { value: '190+', label: 'Video', icon: 'play-btn' },
        { value: '1-1', label: 'Birebir online ders', icon: 'person-video3' }
    ],
    // Kapak resimleri YouTube kanalının ekran görüntüsünden kırpıldı (public/img/foto).
    // Link, kanal içinde o videonun adıyla arama yapar.
    popularVideos: [
        { title: 'Para Bizde - Darbuka Cover', image: '/img/foto/video-1.jpg' },
        { title: 'Bana Göresin & Gül Belalıdır', image: '/img/foto/video-2.jpg' },
        { title: 'Allah Allah - Darbuka', image: '/img/foto/video-3.jpg' },
        { title: 'Kandıramazsın Beni & Yürü Anca Gidersin', image: '/img/foto/video-4.jpg' },
        { title: 'Çiftetelli Darbuka Cover', image: '/img/foto/video-5.jpg' }
    ].map(v => ({ ...v, url: 'https://www.youtube.com/@yusufyildizmusic/search?query=' + encodeURIComponent(v.title) }))
};
