// ADMIN - KULLANICI ve ROL YÖNETİMİ
// Öğrenci hesabını eğitmen buradan açar. Admin yetkisi de SADECE buradan verilebilir.
const bcrypt = require('bcrypt');
const { User, Role, LessonRequest, ContactMessage, Homework } = require('../../models');
const subscription = require('../../helpers/subscription');
const formErrors = require('../../helpers/form-errors');
const { deleteHomeworks } = require('../../helpers/video');
const { joinPhone } = require('../../helpers/phone');

const MIN_PASSWORD = 6;

// Abonelik tarihleri hatalıysa mesaj, doğruysa null döner
function dateError(start, end) {
    const isValid = date => !date || /^\d{4}-\d{2}-\d{2}$/.test(date);   // boş ya da 2026-12-23 biçiminde
    if (!isValid(start) || !isValid(end)) return 'Abonelik tarihleri geçersiz.';
    if (start && end && end < start) return 'Abonelik bitişi başlangıçtan önce olamaz.';
    return null;
}

exports.list = async (req, res) => {   // GET /admin/users
    const users = await User.findAll({ include: Role, order: [['createdAt', 'ASC']] });
    users.forEach((u) => { u.sub = subscription.status(u); });
    res.render('admin/user-list', { title: 'Kullanıcılar', users });
};

// ---------------- ÖĞRENCİ HESABI AÇMA ----------------
// GET /admin/users/create  (İlgilenenler sayfasından gelinirse ad, e-posta, telefon dolu gelir)
exports.get_create = (req, res) => {
    const { fullname, email, phone } = req.query;
    res.render('admin/user-create', { title: 'Öğrenci Ekle', values: { fullname, email, phone }, errors: [], created: null });
};

exports.post_create = async (req, res) => {   // POST /admin/users/create
    const { fullname, username, email, password, subscriptionStart, subscriptionEnd } = req.body;
    const phone = joinPhone(req.body.phoneCode, req.body.phone);   // ülke kodu + numara
    const showErrors = errors =>
        res.status(422).render('admin/user-create', { title: 'Öğrenci Ekle', values: { ...req.body, phone }, errors, created: null });

    const errors = [];
    if (!(username || '').trim()) errors.push('Kullanıcı adı boş bırakılamaz.');
    if ((password || '').length < MIN_PASSWORD) errors.push(`Şifre en az ${MIN_PASSWORD} karakter olmalıdır.`);
    const badDate = dateError(subscriptionStart, subscriptionEnd);
    if (badDate) errors.push(badDate);
    if (errors.length) return showErrors(errors);

    let user;
    try {
        user = await User.create({
            fullname, username, email,
            phone: phone || null,
            password: await bcrypt.hash(password, 10),   // şifre hash'lenerek saklanır
            subscriptionStart: subscriptionStart || null,
            subscriptionEnd: subscriptionEnd || null
        });
    } catch (err) {
        return showErrors(formErrors(err));              // ör. "Bu kullanıcı adı zaten kullanılıyor."
    }
    const studentRole = await Role.findOne({ where: { rolename: 'ogrenci' } });
    await user.addRole(studentRole);

    // Hash geri çevrilemez, şifre bir daha görülemez. Bu yüzden SADECE bu cevapta bir kez gösterilir.
    res.set('Cache-Control', 'no-store');                // tarayıcı bu sayfayı saklamasın
    res.render('admin/user-create', {
        title: 'Öğrenci Eklendi', values: {}, errors: [],
        created: {
            id: user.id, fullname: user.fullname, username: user.username, password,
            loginUrl: `${req.protocol}://${req.get('host')}/auth/login`
        }
    });
};

// ---------------- DÜZENLEME ----------------
exports.get_edit = async (req, res) => {   // GET /admin/users/:id
    const user = await User.findByPk(req.params.id, { include: Role });
    if (!user) return res.redirect('/admin/users');

    // Bu kişinin iletişim formundan gönderdiği mesajlar (e-posta ile eşleşir)
    let contacts = [];
    if (user.email) contacts = await ContactMessage.findAll({ where: { email: user.email }, order: [['createdAt', 'DESC']] });

    res.render('admin/user-edit', {
        title: 'Kullanıcı Düzenle', user, contacts,
        roles: await Role.findAll(), userRoleIds: user.roles.map(r => r.id),
        homeworkCount: await Homework.count({ where: { userId: user.id } }),
        sub: subscription.status(user), config: subscription.config
    });
};

exports.post_edit = async (req, res) => {   // POST /admin/users/:id
    const { fullname, username, email, newPassword, subscriptionStart, subscriptionEnd } = req.body;
    const phone = joinPhone(req.body.phoneCode, req.body.phone);
    const user = await User.findByPk(req.params.id);
    if (!user) return res.redirect('/admin/users');

    const showError = (text) => {
        req.session.message = { text, class: 'danger' };
        res.redirect('/admin/users/' + user.id);
    };

    user.set({
        fullname, username, email,
        phone: phone || null,
        subscriptionStart: subscriptionStart || null,    // boş = abonelik yok
        subscriptionEnd: subscriptionEnd || null
    });
    if (!user.username && !user.email) return showError('Kullanıcı adı ya da e-postadan en az biri dolu olmalı (giriş için gerekir).');

    // Öğrenci şifresini unuttuysa eğitmen yenisini verir (boş bırakılırsa değişmez)
    if (newPassword) {
        if (newPassword.length < MIN_PASSWORD) return showError(`Yeni şifre en az ${MIN_PASSWORD} karakter olmalıdır.`);
        user.password = await bcrypt.hash(newPassword, 10);
    }
    const badDate = dateError(subscriptionStart, subscriptionEnd);
    if (badDate) return showError(badDate);
    try {
        await user.save();
    } catch (err) {
        return showError(formErrors(err).join(' '));
    }

    // ROLLER: işaretli kutuların id'leri (tek kutuda metin, çoklu seçimde dizi gelir; concat hep dizi yapar)
    const roleIds = [].concat(req.body.roles || []).map(Number);
    if (user.id === req.session.userId) {
        // Admin kendi admin yetkisini yanlışlıkla kaldıramasın
        const adminRole = await Role.findOne({ where: { rolename: 'admin' } });
        if (!roleIds.includes(adminRole.id)) roleIds.push(adminRole.id);
    }
    await user.setRoles(roleIds);   // userRoles ara tablosunu günceller

    req.session.message = { text: 'Kullanıcı güncellendi. (Rol değişikliği kullanıcının bir sonraki girişinde geçerli olur.)', class: 'success' };
    res.redirect('/admin/users');
};

exports.post_delete = async (req, res) => {   // POST /admin/users/:id/delete
    const userId = Number(req.params.id);
    if (userId === req.session.userId) {
        req.session.message = { text: 'Kendi hesabınızı silemezsiniz.', class: 'danger' };
        return res.redirect('/admin/users');
    }
    await deleteHomeworks({ userId });                     // videoları (dosyalarıyla birlikte)
    await LessonRequest.destroy({ where: { userId } });    // ders talepleri
    await User.destroy({ where: { id: userId } });         // hesap (yorumları CASCADE ile silinir)
    req.session.message = { text: 'Kullanıcı silindi.', class: 'warning' };
    res.redirect('/admin/users');
};

exports.roles = async (req, res) => {   // GET /admin/roles
    const roles = await Role.findAll({ include: User });
    res.render('admin/role-list', { title: 'Roller', roles });
};
