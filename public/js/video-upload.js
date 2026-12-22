// VİDEO YÜKLEME (ilerleme çubuğu) - tarayıcıda çalışır
// Kullanıldığı formlar: öğrencinin ödev videosu ve eğitmenin öğrenciye gönderdiği video.
// Form normal gönderilseydi yüzde görünmezdi. Bu yüzden XMLHttpRequest ile gönderilir;
// sunucu JSON cevap verir: { redirect: 'adres' } ya da { error: 'mesaj' }  (helpers/video.js)
const form = document.getElementById('videoForm');
const input = document.getElementById('video');
const fileInfo = document.getElementById('fileInfo');
const errorBox = document.getElementById('uploadError');
const progress = document.getElementById('progress');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const button = document.getElementById('uploadButton');

// 5242880 -> "5.0 MB"
function sizeText(bytes) {
    const mb = bytes / 1024 / 1024;
    return mb > 1024 ? (mb / 1024).toFixed(2) + ' GB' : mb.toFixed(1) + ' MB';
}

function isTooBig(file) {
    return file.size > Number(form.dataset.maxMb) * 1024 * 1024;
}

// Yükleme sürerken çubuk görünür, buton kapanır
function setUploading(uploading) {
    button.disabled = uploading;
    progress.classList.toggle('d-none', !uploading);
    progressText.classList.toggle('d-none', !uploading);
}

function showError(message) {
    setUploading(false);
    errorBox.textContent = message;
    errorBox.classList.remove('d-none');
    errorBox.scrollIntoView({ block: 'center' });
}

// Dosya seçilince boyutunu yaz
function fileSelected() {
    const file = input.files[0];
    fileInfo.textContent = '';
    if (!file) return;
    fileInfo.textContent = isTooBig(file)
        ? `Seçilen dosya ${sizeText(file.size)} – sınırı aşıyor!`
        : `Seçilen dosya: ${sizeText(file.size)}`;
    fileInfo.classList.toggle('text-danger', isTooBig(file));
}

function setProgress(percent, text) {
    progressBar.style.width = percent + '%';
    progressBar.textContent = percent + '%';
    progressText.textContent = text;
}

// Videoyu sunucuya yükler. Promise döner: sunucu kabul ederse resolve, hata olursa reject çalışır.
function uploadVideo(file) {
    return new Promise((resolve, reject) => {
        const data = new FormData(form);
        data.set('video', file, file.name);   // seçilen dosyanın yerine küçültülmüş hali
        const startTime = Date.now();

        const xhr = new XMLHttpRequest();
        xhr.open('POST', form.action);
        xhr.setRequestHeader('X-Requested-With', 'XMLHttpRequest');   // sunucuda req.xhr = true olur

        // Yüklendikçe çalışır: yüzde ve kalan süre
        xhr.upload.onprogress = (e) => {
            const seconds = (Date.now() - startTime) / 1000 || 1;
            const speed = e.loaded / seconds;                       // saniyede kaç byte
            const minutesLeft = Math.round((e.total - e.loaded) / speed / 60);
            const timeText = minutesLeft < 1 ? '1 dakikadan az' : minutesLeft + ' dk';
            setProgress(Math.round(e.loaded / e.total * 100),
                `Yükleniyor: ${sizeText(e.loaded)} / ${sizeText(e.total)} · yaklaşık ${timeText} kaldı. Sayfayı kapatma…`);
        };

        // Sunucudan cevap gelince
        xhr.onload = () => {
            let answer;
            try {
                answer = JSON.parse(xhr.responseText);
            } catch {
                answer = { error: `Sunucu hatası (${xhr.status}). Sayfayı yenileyip tekrar deneyin.` };
            }
            if (answer.error) reject(new Error(answer.error));
            else resolve(answer);
        };
        xhr.onerror = () => reject(new Error('Bağlantı hatası, tekrar deneyin.'));
        xhr.send(data);
    });
}

function sendForm(event) {
    event.preventDefault();   // tarayıcı formu kendisi göndermesin
    const file = input.files[0];
    if (!file) return;
    if (isTooBig(file)) return showError('Video boyutu sınırı aşıyor.');

    errorBox.classList.add('d-none');
    setUploading(true);
    setProgress(0, 'Video hazırlanıyor…');

    // PROMISE ZİNCİRİ: önce küçült, sonra yükle, sonra sayfaya git. Birinde hata olursa catch çalışır.
    shrinkVideo(file, percent => setProgress(percent, `Video küçültülüyor (${sizeText(file.size)}), böylece daha hızlı yüklenecek. Sayfayı kapatma…`))
        .then(smallFile => uploadVideo(smallFile))
        .then((answer) => { location.href = answer.redirect; })
        .catch(err => showError(err.message));
}

// Aboneliği bitmiş öğrencide form hiç çizilmez
if (form) {
    input.addEventListener('change', fileSelected);
    form.addEventListener('submit', sendForm);
}
