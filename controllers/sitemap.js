// SITE MAP
// 1) /sitemap.xml   -> arama motorları (Google) için XML
// 2) /site-haritasi -> insanlar için HTML sayfası
// İkisinde de sabit sayfalar + veritabanındaki her duyuru ve albümün SLUG'lı linki vardır.
const { Announcement, GalleryAlbum } = require('../models');

const staticPages = [
    { loc: '/', title: 'Ana Sayfa' },
    { loc: '/egitmen', title: 'Eğitmen' },
    { loc: '/online-egitim', title: 'Online Darbuka Eğitimi' },
    { loc: '/duyurular', title: 'Duyurular & Haberler' },
    { loc: '/galeri', title: 'Galeri' },
    { loc: '/yorumlar', title: 'Öğrenci Yorumları' },
    { loc: '/iletisim', title: 'İletişim' }
];

const getAnnouncements = () => Announcement.findAll({ order: [['createdAt', 'DESC']] });
const getAlbums = () => GalleryAlbum.findAll({ order: [['createdAt', 'ASC']] });

exports.xml = async (req, res) => {   // GET /sitemap.xml
    const base = `${req.protocol}://${req.get('host')}`;   // ör. https://site.com
    const day = date => date.toISOString().slice(0, 10);   // 2026-12-23

    const urls = staticPages.map(p => `  <url><loc>${base}${p.loc}</loc></url>`);
    for (const a of await getAnnouncements()) {
        urls.push(`  <url><loc>${base}/duyurular/${a.url}</loc><lastmod>${day(a.updatedAt)}</lastmod></url>`);
    }
    for (const a of await getAlbums()) {
        urls.push(`  <url><loc>${base}/galeri/${a.url}</loc><lastmod>${day(a.updatedAt)}</lastmod></url>`);
    }

    res.type('application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
};

exports.html = async (req, res) => {   // GET /site-haritasi
    res.render('sitemap', {
        title: 'Site Haritası', staticPages,
        announcements: await getAnnouncements(), albums: await getAlbums()
    });
};
