// ADMIN - KULLANICI ve ROL YÖNETİMİ
// Bir kullanıcıya admin yetkisi SADECE buradan (admin tarafından) verilebilir.
const { User, Role, LessonRequest, ContactMessage, Homework } = require('../../models');
const subscription = require('../../helpers/subscription');
const storage = require('../../helpers/video-storage');

const isDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '');

exports.list = async (req, res, next) => {
    try {
        const users = await User.findAll({ include: Role, order: [['createdAt', 'ASC']] });
        res.render('admin/user-list', {
            title: 'Kullanıcılar',
            users: users.map(u => Object.assign(u, { sub: subscription.status(u) }))
        });
    } catch (err) { next(err); }
};

exports.get_edit = async (req, res, next) => {
    try {
        const user = await User.findByPk(req.params.id, { include: Role });
        if (!user) return res.redirect('/admin/users');
        const roles = await Role.findAll();
        // Bu kişinin daha önceki iletişim formu mesajları (aynı e-posta) -> "ilgilenen" geçmişi
        const contacts = await ContactMessage.findAll({ where: { email: user.email.toLowerCase() }, order: [['createdAt', 'DESC']] });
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
        user.email = req.body.email;
        user.phone = req.body.phone || null;

        // ABONELİK: boş bırakılırsa abonelik yok demektir
        const { subscriptionStart, subscriptionEnd } = req.body;
        if ((subscriptionStart && !isDate(subscriptionStart)) || (subscriptionEnd && !isDate(subscriptionEnd))) {
            req.session.message = { text: 'Abonelik tarihleri geçersiz.', class: 'danger' };
            return res.redirect('/admin/users/' + user.id);
        }
        if (subscriptionStart && subscriptionEnd && subscriptionEnd < subscriptionStart) {
            req.session.message = { text: 'Abonelik bitişi başlangıçtan önce olamaz.', class: 'danger' };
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
