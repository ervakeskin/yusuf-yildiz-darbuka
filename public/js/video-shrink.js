// VİDEOYU YÜKLEMEDEN ÖNCE KÜÇÜLTME - tarayıcıda, öğrencinin telefonunda çalışır
// Beklemenin asıl sebebi büyük dosyanın internetten gitmesidir. Video önce burada 720p'ye küçültülür,
// sonra küçük hali yüklenir. İşi "Mediabunny" kütüphanesi yapar (telefonun video donanımını kullanır).
// Tarayıcı desteklemezse ya da hata olursa ORİJİNAL video yüklenir, onu sunucu küçültür (helpers/video-compress.js).
const MEDIABUNNY = 'https://cdn.jsdelivr.net/npm/mediabunny@1.66.8/dist/bundles/mediabunny.min.mjs';
const MIN_SIZE = 10 * 1024 * 1024;   // 10 MB altı zaten hızlı yüklenir
const MAX_SIDE = 1280;               // en uzun kenar (720p)
const BITRATE = 2500000;             // saniyede 2,5 megabit: 1 dakika video yaklaşık 20 MB
const STUCK_TIME = 20000;            // 20 saniye ilerleme yoksa vazgeç

// Uzun kenar 1280'i geçmesin, oran bozulmasın. Kenarlar çift sayı olmalıdır.
async function newSize(track) {
    const width = await track.getDisplayWidth();
    const height = await track.getDisplayHeight();
    const ratio = Math.min(1, MAX_SIDE / Math.max(width, height));   // küçük videoyu büyütme
    return {
        width: Math.round(width * ratio / 2) * 2,
        height: Math.round(height * ratio / 2) * 2
    };
}

async function convert(file, onProgress) {
    const lib = await import(MEDIABUNNY);   // kütüphane sadece gerekince indirilir
    const input = new lib.Input({ source: new lib.BlobSource(file), formats: lib.ALL_FORMATS });
    const output = new lib.Output({ format: new lib.Mp4OutputFormat(), target: new lib.BufferTarget() });

    const conversion = await lib.Conversion.init({
        input, output,
        video: async (track) => ({
            ...await newSize(track), fit: 'contain', codec: 'avc', quality: new lib.Quality({ bitrate: BITRATE })
        })
    });

    // Görüntü ya da ses çevrilemiyorsa hata ver, orijinal video yüklensin
    const types = conversion.utilizedTracks.map(track => track.type);
    const hasSound = await input.getPrimaryAudioTrack();
    if (!types.includes('video')) throw new Error('Görüntü çevrilemiyor');
    if (hasSound && !types.includes('audio')) throw new Error('Ses çevrilemiyor');

    // İlerlemeyi bildir, takılırsa iptal et (iptal edilince execute hata verir)
    let lastTime = Date.now();
    conversion.onProgress = (progress) => {
        lastTime = Date.now();
        onProgress(Math.round(progress * 100));
    };
    const timer = setInterval(() => {
        if (Date.now() - lastTime > STUCK_TIME) conversion.cancel();
    }, 1000);

    try {
        await conversion.execute();
    } finally {
        clearInterval(timer);
    }
    const name = file.name.replace(/\.\w+$/, '') + '.mp4';
    return new File([output.target.buffer], name, { type: 'video/mp4' });
}

// Bir Promise döner: küçük video hazır olunca .then çalışır. Hiçbir zaman hata vermez, en kötü orijinali döner.
function shrinkVideo(file, onProgress) {
    if (file.size < MIN_SIZE) return Promise.resolve(file);
    return convert(file, onProgress)
        .then(small => small.size < file.size ? small : file)
        .catch((err) => {
            console.warn('Video tarayıcıda küçültülemedi, orijinali yükleniyor:', err.message);
            return file;
        });
}
