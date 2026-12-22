// VİDEO YÜKLEME (ilerleme çubuğu) – <form data-video-upload> olan her formda çalışır:
// öğrencinin ödev videosu ve eğitmenin öğrenciye gönderdiği video.
// data-direct dolu  -> BULUT: izin al, videoyu doğrudan buluta PUT et, sunucuya "bitti" de
// data-direct boş   -> DİSK: formu sunucuya gönder. Sunucu JSON cevap verir: { redirect } ya da { error }
document.querySelectorAll('form[data-video-upload]').forEach(form => {
    const maxBytes = Number(form.dataset.maxMb) * 1024 * 1024;
    const input = form.querySelector('input[type="file"]');
    const info = form.querySelector('[data-file-info]');
    const wrap = form.querySelector('[data-progress]');
    const bar = wrap.querySelector('.progress-bar');
    const text = form.querySelector('[data-progress-text]');
    const errBox = form.querySelector('[data-error]');
    const button = form.querySelector('[data-submit]');
    const fmt = b => b > 1024 ** 3 ? (b / 1024 ** 3).toFixed(2) + ' GB' : (b / 1024 ** 2).toFixed(1) + ' MB';
    let started = 0;

    input.addEventListener('change', () => {
        const f = input.files[0];
        const big = f && f.size > maxBytes;
        info.textContent = !f ? '' : big ? `Seçilen dosya ${fmt(f.size)} – sınırı aşıyor!` : `Seçilen dosya: ${fmt(f.size)}`;
        info.classList.toggle('text-danger', !!big);
    });

    function busy(on) {
        button.disabled = on;
        wrap.classList.toggle('d-none', !on);
        text.classList.toggle('d-none', !on);
    }
    function fail(msg) {
        busy(false);
        errBox.textContent = msg;
        errBox.classList.remove('d-none');
        errBox.scrollIntoView({ block: 'center' });
    }
    function progress(ev) {
        if (!ev.lengthComputable) return;
        const p = Math.round(ev.loaded / ev.total * 100);
        bar.style.width = bar.textContent = p + '%';
        const speed = ev.loaded / ((Date.now() - started) / 1000 || 1);
        const left = speed ? Math.round((ev.total - ev.loaded) / speed / 60) : 0;
        text.textContent = `${fmt(ev.loaded)} / ${fmt(ev.total)} · yaklaşık ${left < 1 ? '1 dakikadan az' : left + ' dk'} kaldı. Sayfayı kapatma…`;
    }
    function send(method, url, body, headers) {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.upload.onprogress = progress;
            xhr.onload = () => resolve(xhr);
            xhr.onerror = () => reject(new Error('Bağlantı hatası, tekrar deneyin.'));
            xhr.open(method, url);
            Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
            xhr.send(body);
        });
    }
    function parse(status, body) {
        let json;
        try { json = JSON.parse(body); } catch { json = { error: `Sunucu hatası (${status}). Sayfayı yenileyip tekrar deneyin.` }; }
        if (status < 200 || status >= 300 || json.error) throw new Error(json.error || 'Hata');
        return json;
    }
    // Uygulama JSON gövde okumaz; form gibi (URLSearchParams) gönderilir, _csrf gövdededir
    async function post(url, data) {
        const r = await fetch(url, { method: 'POST', headers: { 'X-Requested-With': 'XMLHttpRequest' }, body: new URLSearchParams({ ...data, _csrf: form.dataset.csrf }) });
        return parse(r.status, await r.text());
    }

    form.addEventListener('submit', async e => {
        e.preventDefault();
        const f = input.files[0];
        if (!f) return;
        if (f.size > maxBytes) return fail('Video boyutu sınırı aşıyor.');
        errBox.classList.add('d-none');
        started = Date.now();
        busy(true);
        try {
            let done;
            if (form.dataset.direct) {
                const type = f.type || 'video/mp4';
                const fields = Object.fromEntries([...new FormData(form)].filter(([, v]) => typeof v === 'string'));
                const { url, name } = await post(form.dataset.base + '/yukleme-izni', { ...fields, originalName: f.name, mimeType: type, size: f.size });
                const put = await send('PUT', url, f, { 'Content-Type': type });
                if (put.status < 200 || put.status >= 300) throw new Error(`Bulut yüklemesi başarısız (${put.status}).`);
                done = await post(form.dataset.base + '/tamamla', { name });
            } else {
                const xhr = await send('POST', form.action, new FormData(form), { 'X-Requested-With': 'XMLHttpRequest' });
                done = parse(xhr.status, xhr.responseText);
            }
            // Aynı sayfaya dönülüyorsa (#bölüm) tarayıcı yenilemez; elle yenilenir
            const samePage = new URL(done.redirect, location.href).pathname === location.pathname;
            location.href = done.redirect;
            if (samePage) location.reload();
        } catch (err) {
            fail(err.message);
        }
    });
});
