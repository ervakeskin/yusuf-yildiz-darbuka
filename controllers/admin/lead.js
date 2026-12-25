// ADMIN: İLGİLENENLER (/admin/leads)
// İletişim formunu dolduranlar ve öğrenciler e-posta adresine göre TEK satırda birleştirilir.
// Böylece eğitmen "bu kişi daha önce yazmış mı, hesabı var mı, aboneliği sürüyor mu?" sorusunu tek ekranda görür.
const { ContactMessage, User, Role, LessonRequest } = require('../../models');
const subscription = require('../../helpers/subscription');
const whatsappLink = require('../../helpers/whatsapp');

// Kişinin durumunu ve rozet rengini belirler. sub: abonelik durumu (hesabı yoksa null)
function setStage(person, sub) {
    if (!sub) {
        person.stage = 'İlgilendi';
        person.stageClass = 'bg-info text-dark';
    } else if (sub.active) {
        person.stage = 'Aktif öğrenci';
        person.stageClass = 'bg-success';
    } else if (sub.never) {
        person.stage = 'Kayıtlı, abone değil';
        person.stageClass = 'bg-warning text-dark';
    } else {
        person.stage = 'Eski öğrenci';
        person.stageClass = 'bg-secondary';
    }
}

exports.list = async (req, res) => {   // GET /admin/leads
    // Anahtarı e-posta olan bir nesne: { 'can@example.com': { name, phone, messages, ... } }
    const people = {};
    function findPerson(email) {
        if (!people[email]) people[email] = { email, name: '', phone: '', messages: 0, requests: 0, user: null, dates: [] };
        return people[email];
    }

    // 1) İletişim formunu dolduranlar
    const messages = await ContactMessage.findAll({ order: [['createdAt', 'ASC']] });
    for (const message of messages) {
        const person = findPerson(message.email);
        person.name = message.name;
        person.phone = message.phone || person.phone;
        person.messages++;
        person.dates.push(message.createdAt);
    }

    // 2) Hesabı olanlar (e-postası yoksa kullanıcı adıyla listelenir)
    const users = await User.findAll({ include: [Role, LessonRequest] });
    for (const user of users) {
        if (subscription.isAdminUser(user)) continue;
        const person = findPerson(user.email || user.username);
        person.user = user;
        person.name = user.fullname;
        person.phone = user.phone || person.phone;
        person.requests = user.lessonRequests.length;
        person.dates.push(user.createdAt);
        for (const request of user.lessonRequests) person.dates.push(request.createdAt);
    }

    // 3) Durum, ilk ve son temas tarihi
    const leads = Object.values(people);   // nesneyi diziye çevirir
    for (const person of leads) {
        person.sub = person.user ? subscription.status(person.user) : null;
        setStage(person, person.sub);
        person.whatsapp = whatsappLink(person.phone);
        person.first = new Date(Math.min(...person.dates));
        person.last = new Date(Math.max(...person.dates));
    }
    leads.sort((a, b) => b.last - a.last);   // en son temas eden en üstte

    res.render('admin/lead-list', { title: 'İlgilenenler', leads });
};
