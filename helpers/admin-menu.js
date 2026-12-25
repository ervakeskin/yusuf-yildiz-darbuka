// YÖNETİM PANELİNİN SOL MENÜSÜ
// Eğitmen kullanmadığı bölümleri Ayarlar sayfasından kapatabilir (controllers/admin/setting.js).
// Kapatmak hiçbir veriyi silmez, bölüm sadece menüden kalkar. locked: kapatılamaz
const { Setting } = require('../models');

const menu = [
    { href: '/admin', icon: 'speedometer2', text: 'Panel', locked: true },
    { href: '/admin/students', icon: 'folder2-open', text: 'Öğrenciler', locked: true },
    { href: '/admin/assignments', icon: 'music-note-list', text: 'Ödev Ver' },
    { href: '/admin/materials', icon: 'journal-text', text: 'Materyaller' },
    { href: '/admin/requests', icon: 'calendar-check', text: 'Ders Talepleri' },
    { href: '/admin/sliders', icon: 'images', text: 'Slider' },
    { href: '/admin/announcements', icon: 'megaphone', text: 'Duyurular' },
    { href: '/admin/gallery', icon: 'grid-3x3-gap', text: 'Galeri' },
    { href: '/admin/reviews', icon: 'star', text: 'Öğrenci Yorumları' },
    { href: '/admin/leads', icon: 'person-lines-fill', text: 'İlgilenenler' },
    { href: '/admin/messages', icon: 'envelope', text: 'Mesajlar' },
    { href: '/admin/users', icon: 'people', text: 'Kullanıcılar', locked: true },
    { href: '/admin/roles', icon: 'shield-lock', text: 'Roller' },
    { href: '/admin/settings', icon: 'gear', text: 'Ayarlar', locked: true }
];

// Kapalı bölümlerin adresleri. Ayar hiç kaydedilmemişse sadece "Ödev Ver" kapalıdır.
async function hiddenMenus() {
    const row = await Setting.findOne({ where: { key: 'hiddenMenus' } });
    return row ? row.value.split(',') : ['/admin/assignments'];
}

async function isMenuOpen(href) {
    return !(await hiddenMenus()).includes(href);
}

// openMenus: Ayarlar formunda işaretli kutuların adresleri. İşaretsiz olanlar kapatılır.
async function saveMenus(openMenus) {
    const hidden = menu.filter(m => !m.locked && !openMenus.includes(m.href)).map(m => m.href);
    const [row] = await Setting.findOrCreate({ where: { key: 'hiddenMenus' } });
    await row.update({ value: hidden.join(',') });
}

module.exports = { menu, hiddenMenus, isMenuOpen, saveMenus };
