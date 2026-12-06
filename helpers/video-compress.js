// OTOMATİK VİDEO SIKIŞTIRMA (ffmpeg)
// Telefon videoları çok büyük (1 dakika 4K ≈ 400 MB). Video yüklenince bu kuyruğa eklenir ve
// arka planda, SIRAYLA (aynı anda tek video) küçültülür:
//   - en uzun kenar en fazla 1280 piksel (720p), dikey videolar dikey kalır
//   - H.264 + AAC, MP4 (her tarayıcı oynatır), "faststart" (video tamamı inmeden oynar)
//   - CRF 28: ders videosu için yeterli kalite, genelde 5-10 kat küçülür
// Sonuç orijinalden belirgin küçük değilse orijinal korunur. Sıkıştırma sürerken orijinal izlenebilir.
// Disk ve bulut (S3/R2) sürücüleriyle çalışır: bulutta video indirilir, sıkıştırılır, geri yüklenir.
// ffmpeg programı "ffmpeg-static" npm paketiyle gelir (ayrı kurulum gerekmez).
const path = require('path');
const fs = require('fs/promises');
const { execFile } = require('child_process');
const ffmpegPath = require('ffmpeg-static');
const { Homework } = require('../models');
const storage = require('./video-storage');

const MB = 1024 * 1024;
const config = {
    enabled: process.env.VIDEO_SIKISTIR !== 'false',
    maxSide: Number(process.env.VIDEO_MAX_KENAR) || 1280,
    crf: Number(process.env.VIDEO_CRF) || 28,
    minMb: Number(process.env.VIDEO_SIKISTIR_MIN_MB) || 15,     // bundan küçükler olduğu gibi kalır
    threads: Number(process.env.VIDEO_SIKISTIR_CEKIRDEK) || 2   // sunucuyu kilitlememek için
};

const workDir = storage.workDir;   // storage/islem

const queue = [];
let running = false;

function runFfmpeg(input, output) {
    const S = config.maxSide;
    // Yatay videoda genişlik, dikeyde yükseklik en fazla S olur; diğer kenar orana göre (çift sayı)
    const scale = `scale='if(gte(iw,ih),min(${S},trunc(iw/2)*2),-2)':'if(gte(iw,ih),-2,min(${S},trunc(ih/2)*2))'`;
    const args = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input,
        '-vf', scale, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(config.crf), '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-threads', String(config.threads), output];
    return new Promise((resolve, reject) => {
        execFile(ffmpegPath, args, { timeout: 3 * 60 * 60 * 1000, maxBuffer: 10 * MB }, (err, stdout, stderr) =>
            err ? reject(new Error(stderr || err.message)) : resolve());
    });
}

async function processOne(id) {
    const hw = await Homework.findByPk(id);
    if (!hw || hw.videoStatus === 'Hazır') return;

    if (!config.enabled || hw.size < config.minMb * MB) {
        hw.videoStatus = 'Hazır';
        return hw.save();
    }

    const outName = hw.fileName.replace(/\.[^.]+$/, '') + '-720p.mp4';
    const outPath = path.join(workDir, outName);
    let src;
    const started = Date.now();
    try {
        src = await storage.fetchToTemp(hw.fileName);     // disk: kendi yolu, bulut: indirilir
        await runFfmpeg(src.path, outPath);
        const newSize = (await fs.stat(outPath)).size;

        const fresh = await Homework.findByPk(id);         // bu arada silinmiş olabilir
        if (!fresh) return;
        if (newSize < fresh.size * 0.9) {
            const oldName = fresh.fileName;
            await storage.putFile(outPath, outName, 'video/mp4');
            Object.assign(fresh, {
                fileName: outName, mimeType: 'video/mp4',
                originalSize: fresh.originalSize || fresh.size, size: newSize, videoStatus: 'Hazır'
            });
            await fresh.save();
            await storage.deleteVideo(oldName);
            console.log(`Sıkıştırıldı #${id}: ${(fresh.originalSize / MB).toFixed(1)} MB -> ${(newSize / MB).toFixed(1)} MB (${Math.round((Date.now() - started) / 1000)} sn)`);
        } else {
            fresh.videoStatus = 'Hazır';                    // küçülmedi: orijinal kalsın
            await fresh.save();
        }
    } catch (err) {
        console.error(`Sıkıştırma hatası #${id} (orijinal video korunuyor):`, err.message.slice(0, 300));
        await Homework.update({ videoStatus: 'Hazır' }, { where: { id } });
    } finally {
        await fs.unlink(outPath).catch(() => {});
        if (src && src.temporary) await fs.unlink(src.path).catch(() => {});
    }
}

async function run() {
    if (running) return;
    running = true;
    while (queue.length) {
        const id = queue.shift();
        await processOne(id).catch(err => console.error('Sıkıştırma kuyruğu:', err));
    }
    running = false;
}

// Yeni yüklenen videoyu kuyruğa ekler (cevabı beklemez, arka planda çalışır)
function enqueue(id) {
    if (!queue.includes(id)) queue.push(id);
    setImmediate(run);
}

// Sunucu açılışında: yarım kalan işleri tekrar kuyruğa al, eski ara dosyaları sil
async function resumeCompression() {
    for (const name of await fs.readdir(workDir)) {
        if (name !== '.gitkeep') await fs.unlink(path.join(workDir, name)).catch(() => {});
    }
    const pending = await Homework.findAll({ where: { videoStatus: 'İşleniyor' }, attributes: ['id'] });
    pending.forEach(h => enqueue(h.id));
}

module.exports = { config, enqueue, resumeCompression, processOne, isBusy: () => running || queue.length > 0 };
