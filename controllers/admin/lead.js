// ADMIN: İLGİLENENLER (/admin/leads)
// Siteyle temas etmiş herkes e-posta adresine göre TEK satırda toplanır:
//  - iletişim formu dolduranlar (ContactMessage)
//  - kayıt olan öğrenciler (User) ve ders talepleri (LessonRequest)
// Böylece eğitmen "bu kişi daha önce yazmış mıydı, kayıt olmuş mu, aboneliği var mı?" sorusunu tek ekranda görür.
const { ContactMessage, User, Role, LessonRequest } = require('../../models');
const subscription = require('../../helpers/subscription');

exports.list = async (req, res, next) => {
    try {
        const [messages, users] = await Promise.all([
            ContactMessage.findAll({ order: [['createdAt', 'ASC']] }),
            User.findAll({ include: [Role, LessonRequest] })
        ]);
        const leads = new Map();
        const get = email => {
            if (!leads.has(email)) leads.set(email, { email, name: '', phone: '', messages: 0, requests: 0, first: null, last: null, user: null });
            return leads.get(email);
        };
        const touch = (l, date) => {
            if (!l.first || date < l.first) l.first = date;
            if (!l.last || date > l.last) l.last = date;
        };

        messages.forEach(m => {
            const l = get(m.email);
            l.name = m.name; l.phone = m.phone || l.phone; l.messages++;
            touch(l, m.createdAt);
        });
        users.filter(u => !subscription.isAdminUser(u)).forEach(u => {
            // E-postası olmayan öğrenci kullanıcı adıyla listelenir
            const l = get(u.email || u.username);
            l.user = u; l.name = u.fullname; l.phone = u.phone || l.phone; l.requests = u.lessonRequests.length;
            touch(l, u.createdAt);
            u.lessonRequests.forEach(r => touch(l, r.createdAt));
        });

        const list = [...leads.values()].map(l => {
            const sub = l.user ? subscription.status(l.user) : null;
            l.stage = !l.user ? 'İlgilendi' : sub.active ? 'Aktif öğrenci' : sub.never ? 'Kayıtlı, abone değil' : 'Eski öğrenci';
            l.stageClass = { 'İlgilendi': 'bg-info text-dark', 'Aktif öğrenci': 'bg-success', 'Kayıtlı, abone değil': 'bg-warning text-dark', 'Eski öğrenci': 'bg-secondary' }[l.stage];
            l.sub = sub;
            return l;
        }).sort((a, b) => b.last - a.last);

        res.render('admin/lead-list', { title: 'İlgilenenler', leads: list });
    } catch (err) { next(err); }
};
