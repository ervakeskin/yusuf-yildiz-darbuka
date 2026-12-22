// OTOMATİK VİDEO SIKIŞTIRMA (ffmpeg)
// Büyük videolar önce öğrencinin tarayıcısında küçültülür (public/js/video-shrink.js).
// Tarayıcı küçültemediyse iş burada yapılır: 15 MB üstü video arka planda 720p MP4'e çevrilir (genelde 5-10 kat küçülür).
// Öğrenci beklemez; sıkıştırma bitene kadar orijinal video izlenir.
// ffmpeg ayrı bir programdır, "ffmpeg-static" npm paketiyle birlikte gelir.
const path = require('path');
const fs = require('fs/promises');
const { execFile } = require('child_process');   // dışarıdan program çalıştırır
const ffmpegPath = require('ffmpeg-static');
const { Homework } = require('../models');
const { videoPath, deleteVideo } = require('./video');

const enabled = process.env.VIDEO_SIKISTIR !== 'false';
const maxSide = Number(process.env.VIDEO_MAX_KENAR) || 1280;      // en uzun kenar (piksel)
const quality = Number(process.env.VIDEO_CRF) || 28;              // büyüdükçe dosya küçülür, kalite düşer
const minMb = Number(process.env.VIDEO_SIKISTIR_MIN_MB) || 15;    // bundan küçük videolara dokunulmaz
const threads = Number(process.env.VIDEO_SIKISTIR_CEKIRDEK) || 2; // sunucuyu yormamak için

// ffmpeg'i komut satırındaki gibi çalıştırır: ffmpeg -i giriş ...ayarlar... çıkış
// Promise döner: ffmpeg başarıyla biterse resolve, hata verirse reject çalışır. Böylece await ile beklenebilir.
function runFfmpeg(input, output) {
    const settings = [
        // Oran bozulmadan, en uzun kenar maxSide olacak şekilde küçült (küçük videoyu büyütme)
        '-vf', `scale=w='min(${maxSide},iw)':h='min(${maxSide},ih)':force_original_aspect_ratio=decrease:force_divisible_by=2`,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(quality), '-pix_fmt', 'yuv420p',   // görüntü: H.264
        '-c:a', 'aac', '-b:a', '128k',      // ses: AAC
        '-movflags', '+faststart',          // tamamı inmeden oynasın
        '-threads', String(threads)
    ];
    const threeHours = 3 * 60 * 60 * 1000;   // takılırsa 3 saat sonra bırak
    const args = ['-loglevel', 'error', '-y', '-i', input, ...settings, output];
    return new Promise((resolve, reject) => {
        execFile(ffmpegPath, args, { timeout: threeHours }, (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
}

// Tek bir videoyu küçültür. Yeni dosya en az %10 küçükse eskisinin yerine geçer.
async function compressOne(hw) {
    if (!enabled || hw.size < minMb * 1024 * 1024) return;

    const oldName = hw.fileName;
    const newName = path.parse(oldName).name + '-720p.mp4';
    try {
        await runFfmpeg(videoPath(oldName), videoPath(newName));
        const newSize = (await fs.stat(videoPath(newName))).size;

        // Sıkıştırma sürerken öğrenci videoyu silmiş olabilir
        const stillExists = await Homework.findByPk(hw.id);
        if (!stillExists || newSize >= hw.size * 0.9) return await deleteVideo(newName);

        await hw.update({ fileName: newName, mimeType: 'video/mp4', originalSize: hw.size, size: newSize });
        await deleteVideo(oldName);
    } catch (err) {
        // Sıkıştırılamazsa orijinal video kalır
        console.error(`Sıkıştırma hatası #${hw.id}:`, err.message);
        await deleteVideo(newName);
    }
}

// Sırada bekleyen ilk video
function nextVideo() {
    return Homework.findOne({ where: { videoStatus: 'İşleniyor' }, order: [['id', 'ASC']] });
}

// SIRA: bekleyen videolar tek tek işlenir, aynı anda sadece bir video sıkıştırılır.
// Sıra veritabanında durduğu için sunucu kapanıp açılsa da yarım kalan video unutulmaz.
// Çağrıldığı yerler: video yüklenince (controller'lar) ve sunucu açılınca (app.js)
let working = false;
async function compressVideos() {
    if (working) return;   // zaten çalışıyor, yeni videoyu da o alacak
    working = true;
    try {
        let hw = await nextVideo();
        while (hw) {
            await compressOne(hw);
            await Homework.update({ videoStatus: 'Hazır' }, { where: { id: hw.id } });
            hw = await nextVideo();
        }
    } catch (err) {
        console.error('Sıkıştırma sırası hatası:', err);
    }
    working = false;
}

module.exports = compressVideos;
