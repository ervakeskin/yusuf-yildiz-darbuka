// ADMIN: AYARLAR (/admin/settings) - menüde hangi bölümler görünsün
const { menu, hiddenMenus, saveMenus } = require('../../helpers/admin-menu');

// MIDDLEWARE: bütün admin sayfalarından önce çalışır, sol menüyü hazırlar (routes/admin.js)
exports.loadMenu = async (req, res, next) => {
    const hidden = await hiddenMenus();
    res.locals.adminMenu = menu.filter(m => !hidden.includes(m.href));
    next();
};

exports.get_settings = async (req, res) => {   // GET /admin/settings
    res.render('admin/settings', {
        title: 'Ayarlar', sections: menu.filter(m => !m.locked), hidden: await hiddenMenus()
    });
};

exports.post_settings = async (req, res) => {   // POST /admin/settings
    // Tek kutu seçilince metin, çok seçilince dizi gelir; concat ikisini de diziye çevirir
    await saveMenus([].concat(req.body.menus || []));
    req.session.message = { text: 'Menü güncellendi.', class: 'success' };
    res.redirect('/admin/settings');
};
