// OTOMATİK VİDEO SIKIŞTIRMA (ffmpeg)
// Telefon videoları çok büyüktür. Yüklenen video arka planda 720p MP4'e çevrilir (genelde 5-10 kat küçülür).
// Öğrenci beklemez; sıkıştırma bitene kadar orijinal video izlenir.
// ffmpeg ayrı bir programdır, "ffmpeg-static" npm paketiyle birlikte gelir.
const path = require('path');
const fs = require('fs/promises');
const { promisify } = require('util');
const execFile = promisify(require('child_process').execFile);   // dışarıdan program çalıştırır
const ffmpegPath = require('ffmpeg-static');
const { Homework } = require('../models');
const storage = require('./video-storage');

const MB = 1024 * 1024;
const enabled = process.env.VIDEO_SIKISTIR !== 'false';
const maxSide = Number(process.env.VIDEO_MAX_KENAR) || 1280;     // en uzun kenar (piksel)
const quality = Number(process.env.VIDEO_CRF) || 28;             // büyüdükçe dosya küçülür, kalite düşer
const minMb = Number(process.env.VIDEO_SIKISTIR_MIN_MB) || 15;   // bundan küçük videolara dokunulmaz
const threads = Number(process.env.VIDEO_SIKISTIR_CEKIRDEK) || 2; // sunucuyu yormamak için

function runFfmpeg(input, output) {
    // Oran bozulmadan, en uzun kenar maxSide olacak şekilde küçült (küçük videoyu büyütme)
    const scale = `scale=w='min(${maxSide},iw)':h='min(${maxSide},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`;
    return execFile(ffmpegPath, [
        '-loglevel', 'error', '-y', '-i', input,
        '-vf', scale,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', quality, '-pix_fmt', 'yuv420p',   // görüntü: H.264
        '-c:a', 'aac', '-b:a', '128k',                                                       // ses: AAC
        '-movflags', '+faststart',                                                           // tamamı inmeden oynasın
        '-threads', threads, output
    ].map(String), { timeout: 3 * 60 * 60 * 1000 });   // takılırsa 3 saat sonra bırak
}

// Tek bir videoyu küçültür. Yeni dosya en az %10 küçükse eskisinin yerine geçer.
async function compressOne(id) {
    const hw = await Homework.findByPk(id);
    if (!hw) return;
    if (enabled && hw.size >= minMb * MB) {
        const newName = path.parse(hw.fileName).name + '-720p.mp4';
        const output = path.join(storage.workDir, newName);
        const source = await storage.driver.fetchToTemp(hw.fileName, storage.workDir);   // bulutta: indirir
        await runFfmpeg(source.path, output);
        const newSize = (await fs.stat(output)).size;

        // Sıkıştırma sürerken öğrenci videoyu silmiş olabilir
        const stillExists = await Homework.findByPk(id);
        if (stillExists && newSize < hw.size * 0.9) {
            const oldName = hw.fileName;
            await storage.driver.save(output, newName, 'video/mp4');
            await hw.update({ fileName: newName, mimeType: 'video/mp4', originalSize: hw.size, size: newSize });
            await storage.deleteVideo(oldName);
        }
    }
    await Homework.update({ videoStatus: 'Hazır' }, { where: { id } });
}

// SIRA: her video bir öncekinin bitmesini bekler, böylece aynı anda tek video işlenir
let queue = Promise.resolve();
function enqueue(id) {
    queue = queue
        .then(() => compressOne(id))
        .catch(async err => {
            // Sıkıştırılamazsa orijinal video kalır
            console.error(`Sıkıştırma hatası #${id}:`, err.message);
            await Homework.update({ videoStatus: 'Hazır' }, { where: { id } });
        })
        .then(clearWorkDir);
}

// Ara dosyaları siler
async function clearWorkDir() {
    for (const name of await fs.readdir(storage.workDir)) {
        if (name !== '.gitkeep') await fs.unlink(path.join(storage.workDir, name)).catch(() => {});
    }
}

// Sunucu açılınca: yarım kalan videolar yeniden sıraya alınır
async function resumeCompression() {
    await clearWorkDir();
    const waiting = await Homework.findAll({ where: { videoStatus: 'İşleniyor' } });
    waiting.forEach(hw => enqueue(hw.id));
}

module.exports = { enqueue, resumeCompression };
