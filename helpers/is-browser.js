// İstek gerçek bir tarayıcıdan gelen SAYFA isteği mi? (botlar ve resim/video istekleri sayaçlara katılmaz) Kullanan: middlewares/visitor-counter.js, online-users.js
module.exports = function isBrowser(req) {
    const agent = req.get('user-agent') || '';     // tarayıcı kendini burada tanıtır
    const accept = req.get('accept') || '';        // istenen içerik türü
    return req.method === 'GET' && accept.includes('text/html')
        && agent.includes('Mozilla') && !/bot|crawl|spider/i.test(agent);
};
