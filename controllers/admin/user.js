// ADMIN - KULLANICI ve ROL YÖNETİMİ
// Bir kullanıcıya admin yetkisi SADECE buradan (admin tarafından) verilebilir.
const bcrypt = require('bcrypt');
const { User, Role, LessonRequest, ContactMessage, Homework } = require('../../models');
const subscription = require('../../helpers/subscription');
const storage = require('../../helpers/video-storage');

const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
const MIN_PASSWORD = 6;

// Abonelik tarihleri geçerli mi? Hata metni ya da null döner.
function dateError(start, end) {
    if ((start && !isDate(start)) || (end && !isDate(end))) return 'Abonelik tarihleri geçersiz.';
    if (start && end && end < start) return 'Abonelik bitişi başlangıçtan önce olamaz.';
    return null;
}

exports.list = async (req, res, next) => {
    try {
        const users = await User.findAll({ include: Role, order: [['createdAt', 'ASC']] });
        res.render('admin/user-list', {
            title: 'Kullanıcılar',
            users: users.map(u => Object.assign(u, { sub: subscription.status(u) }))
        });
    } catch (err) { next(err); }
};

// ---------------- ÖĞRENCİ HESABI AÇMA ----------------
// Öğrenci kendi kayıt olamaz; kullanıcı adı ve şifreyi eğitmen belirleyip öğrenciye iletir.
// GET /admin/users/create (İlgilenenler sayfasından ad, e-posta ve telefon dolu gelebilir)
exports.get_create = (req, res) => {
    const { fullname, email, phone } = req.query;
    res.render('admin/user-create', { title: 'Öğrenci Ekle', values: { fullname, email, phone }, errors: [], created: null });
};

exports.post_create = async (req, res, next) => {
    const { fullname, username, email, phone, password, subscriptionStart, subscriptionEnd } = req.body;
    const values = { fullname, username, email, phone, password, subscriptionStart, subscriptionEnd };
    const fail = errors => res.status(422).render('admin/user-create', { title: 'Öğrenci Ekle', values, errors, created: null });
    const errors = [];
    if (!String(username || '').trim()) errors.push('Kullanıcı adı boş bırakılamaz.');
    if (!password || password.length < MIN_PASSWORD) errors.push(`Şifre en az ${MIN_PASSWORD} karakter olmalıdır.`);
    const badDate = dateError(subscriptionStart, subscriptionEnd);
    if (badDate) errors.push(badDate);
    if (errors.length) return fail(errors);

    try {
        const user = await User.create({
            fullname, username, email, phone: phone || null, password: await bcrypt.hash(password, 10),
            subscriptionStart: subscriptionStart || null, subscriptionEnd: subscriptionEnd || null
        });
        await user.addRole(await Role.findOne({ where: { rolename: 'ogrenci' } }));
        // Şifre veritabanında hash'li durur, sonradan görülemez. Bu yüzden yönlendirme yapılmaz:
        // bilgiler eğitmene SADECE bu cevapta bir kez gösterilir, hiçbir yere kaydedilmez.
        res.set('Cache-Control', 'no-store');
        res.render('admin/user-create', {
            title: 'Öğrenci Eklendi', values: {}, errors: [],
            created: { id: user.id, fullname: user.fullname, username: user.username, password, loginUrl: `${req.protocol}://${req.get('host')}/auth/login` }
        });
    } catch (err) {
        if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') return fail(err.errors.map(e => e.message));
        next(err);
    }
};

exports.get_edit = async (req, res, next) => {
    try {
        const user = await User.findByPk(req.params.id, { include: Role });
        if (!user) return res.redirect('/admin/users');
        const roles = await Role.findAll();
        // Bu kişinin daha önceki iletişim formu mesajları (aynı e-posta) -> "ilgilenen" geçmişi
        const contacts = user.email ? await ContactMessage.findAll({ where: { email: user.email }, order: [['createdAt', 'DESC']] }) : [];
        res.render('admin/user-edit', {
            title: 'Kullanıcı Düzenle', user, roles, contacts,
            sub: subscription.status(user), config: subscription.config,
            homeworkCount: await Homework.count({ where: { userId: user.id } }),
            userRoleIds: user.roles.map(r => r.id)
        });
    } catch (err) { next(err); }
};

exports.post_edit = async (req, res, next) => {
    try {
        const user = await User.findByPk(req.params.id);
        if (!user) return res.redirect('/admin/users');
        user.fullname = req.body.fullname;
        user.username = req.body.username;
        user.email = req.body.email;
        if (!user.username && !user.email) {
            req.session.message = { text: 'Kullanıcı adı ya da e-postadan en az biri dolu olmalı (giriş için gerekir).', class: 'danger' };
            return res.redirect('/admin/users/' + user.id);
        }
        // Öğrenci şifresini unutursa eğitmen buradan yenisini verir (boşsa şifre değişmez)
        if (req.body.newPassword) {
            if (req.body.newPassword.length < MIN_PASSWORD) {
                req.session.message = { text: `Yeni şifre en az ${MIN_PASSWORD} karakter olmalıdır.`, class: 'danger' };
                return res.redirect('/admin/users/' + user.id);
            }
            user.password = await bcrypt.hash(req.body.newPassword, 10);
        }
        user.phone = req.body.phone || null;

        // ABONELİK: boş bırakılırsa abonelik yok demektir
        const { subscriptionStart, subscriptionEnd } = req.body;
        const badDate = dateError(subscriptionStart, subscriptionEnd);
        if (badDate) {
            req.session.message = { text: badDate, class: 'danger' };
            return res.redirect('/admin/users/' + user.id);
        }
        user.subscriptionStart = subscriptionStart || null;
        user.subscriptionEnd = subscriptionEnd || null;
        await user.save();

        // Checkbox'lardan gelen rol id'leri (tek seçimde string, çoklu seçimde dizi gelir)
        let roleIds = req.body.roles || [];
        if (!Array.isArray(roleIds)) roleIds = [roleIds];
        // Admin kendi admin yetkisini yanlışlıkla kaldıramasın
        if (user.id === req.session.userId) {
            const adminRole = await Role.findOne({ where: { rolename: 'admin' } });
            if (!roleIds.includes(String(adminRole.id))) roleIds.push(String(adminRole.id));
        }
        await user.setRoles(roleIds); // userRoles ara tablosunu günceller

        req.session.message = { text: 'Kullanıcı güncellendi. (Rol değişikliği kullanıcının bir sonraki girişinde geçerli olur.)', class: 'success' };
        res.redirect('/admin/users');
    } catch (err) {
        if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
            req.session.message = { text: err.errors.map(e => e.message).join(' '), class: 'danger' };
            return res.redirect('/admin/users/' + req.params.id);
        }
        next(err);
    }
};

exports.post_delete = async (req, res, next) => {
    try {
        if (Number(req.params.id) === req.session.userId) {
            req.session.message = { text: 'Kendi hesabınızı silemezsiniz.', class: 'danger' };
            return res.redirect('/admin/users');
        }
        await LessonRequest.destroy({ where: { userId: req.params.id } });
        // Öğrencinin ödev videoları depodan da silinir (kayıtlar CASCADE ile gider)
        const homeworks = await Homework.findAll({ where: { userId: req.params.id } });
        for (const h of homeworks) await storage.deleteVideo(h.fileName);
        await Homework.destroy({ where: { userId: req.params.id } });
        await User.destroy({ where: { id: req.params.id } });
        req.session.message = { text: 'Kullanıcı silindi.', class: 'warning' };
        res.redirect('/admin/users');
    } catch (err) { next(err); }
};

exports.roles = async (req, res, next) => {
    try {
        const roles = await Role.findAll({ include: User });
        res.render('admin/role-list', { title: 'Roller', roles });
    } catch (err) { next(err); }
};
