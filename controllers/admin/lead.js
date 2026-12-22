// ADMIN: İLGİLENENLER (/admin/leads)
// İletişim formunu dolduranlar ve öğrenciler e-posta adresine göre TEK satırda birleştirilir.
// Böylece eğitmen "bu kişi daha önce yazmış mı, hesabı var mı, aboneliği sürüyor mu?" sorusunu tek ekranda görür.
const { ContactMessage, User, Role, LessonRequest } = require('../../models');
const subscription = require('../../helpers/subscription');

// Kişinin durumu ve rozet rengi
function stageOf(sub) {
    if (!sub) return { stage: 'İlgilendi', stageClass: 'bg-info text-dark' };   // hesabı yok
    if (sub.active) return { stage: 'Aktif öğrenci', stageClass: 'bg-success' };
    if (sub.never) return { stage: 'Kayıtlı, abone değil', stageClass: 'bg-warning text-dark' };
    return { stage: 'Eski öğrenci', stageClass: 'bg-secondary' };
}

exports.list = async (req, res) => {
    const people = {};   // { 'can@example.com': { name, phone, messages, dates, ... } }
    const find = (email) => {
        if (!people[email]) people[email] = { email, name: '', phone: '', messages: 0, requests: 0, user: null, dates: [] };
        return people[email];
    };

    // 1) İletişim formunu dolduranlar
    for (const m of await ContactMessage.findAll({ order: [['createdAt', 'ASC']] })) {
        const person = find(m.email);
        person.name = m.name;
        person.phone = m.phone || person.phone;
        person.messages++;
        person.dates.push(m.createdAt);
    }

    // 2) Hesabı olanlar (e-postası yoksa kullanıcı adıyla listelenir)
    for (const user of await User.findAll({ include: [Role, LessonRequest] })) {
        if (subscription.isAdminUser(user)) continue;
        const person = find(user.email || user.username);
        person.user = user;
        person.name = user.fullname;
        person.phone = user.phone || person.phone;
        person.requests = user.lessonRequests.length;
        person.dates.push(user.createdAt, ...user.lessonRequests.map(r => r.createdAt));
    }

    // 3) Durum, ilk ve son temas tarihi; en son temas eden en üstte
    const leads = Object.values(people).map((person) => {
        const sub = person.user ? subscription.status(person.user) : null;
        return {
            ...person, sub, ...stageOf(sub),
            first: new Date(Math.min(...person.dates)),
            last: new Date(Math.max(...person.dates))
        };
    });
    leads.sort((a, b) => b.last - a.last);

    res.render('admin/lead-list', { title: 'İlgilenenler', leads });
};
