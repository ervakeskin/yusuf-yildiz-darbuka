// SITE MAP
// 1) /sitemap.xml  -> Arama motorları (Google) için XML formatında tüm sayfa linkleri.
//    Statik sayfalar + veritabanındaki her duyuru ve albümün SLUG'lı linki dinamik eklenir.
// 2) /site-haritasi -> İnsanlar için aynı yapının HTML hali.
const { Announcement, GalleryAlbum } = require('../models');

const staticPages = [
    { loc: '/', title: 'Ana Sayfa' },
    { loc: '/hakkinda', title: 'Hakkımda' },
    { loc: '/online-egitim', title: 'Online Darbuka Eğitimi' },
    { loc: '/duyurular', title: 'Duyurular & Haberler' },
    { loc: '/galeri', title: 'Galeri' },
    { loc: '/iletisim', title: 'İletişim' },
    { loc: '/auth/login', title: 'Giriş Yap' },
    { loc: '/auth/register', title: 'Kayıt Ol' }
];

async function collect() {
    const announcements = await Announcement.findAll({ order: [['createdAt', 'DESC']] });
    const albums = await GalleryAlbum.findAll({ order: [['createdAt', 'ASC']] });
    return { announcements, albums };
}

function escapeXml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

exports.xml = async (req, res, next) => {
    try {
        const base = `${req.protocol}://${req.get('host')}`;
        const { announcements, albums } = await collect();
        const urls = [
            ...staticPages.map(p => ({ loc: p.loc })),
            ...announcements.map(a => ({ loc: '/duyurular/' + a.url, lastmod: a.updatedAt })),
            ...albums.map(a => ({ loc: '/galeri/' + a.url, lastmod: a.updatedAt }))
        ];
        const body = urls.map(u =>
            `  <url><loc>${escapeXml(base + u.loc)}</loc>` +
            (u.lastmod ? `<lastmod>${new Date(u.lastmod).toISOString().slice(0, 10)}</lastmod>` : '') +
            `</url>`
        ).join('\n');
        res.type('application/xml');
        res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>`);
    } catch (err) {
        next(err);
    }
};

exports.html = async (req, res, next) => {
    try {
        const { announcements, albums } = await collect();
        res.render('sitemap', { title: 'Site Haritası', staticPages, announcements, albums });
    } catch (err) {
        next(err);
    }
};
