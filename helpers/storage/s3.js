// BULUT DEPOLAMA (STORAGE_DRIVER=s3)
// Amazon S3 ve S3 uyumlu servisler: Cloudflare R2, Backblaze B2, DigitalOcean Spaces, MinIO.
// Videolar uygulama sunucusunun diskinde DEĞİL, bulutta "bucket" içinde durur:
//  - disk dolma derdi yok (onlarca/yüzlerce öğrenci), ödediğin kadar alan
//  - sunucu değişse / yeniden kurulsa da videolar kaybolmaz
//  - video izlenirken trafik bizim sunucumuzdan değil doğrudan buluttan akar
// Güvenlik: bucket HERKESE KAPALI kalır. Video isteğinde önce bizim controller yetkiyi kontrol eder,
// sonra 10 dakika geçerli, imzalı (presigned) bir adres üretip tarayıcıyı oraya yönlendirir.
const fs = require('fs');
const { S3Client, GetObjectCommand, DeleteObjectCommand, ListObjectsV2Command } = require('@aws-sdk/client-s3');
const { Upload } = require('@aws-sdk/lib-storage');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const required = ['S3_BUCKET', 'S3_ACCESS_KEY_ID', 'S3_SECRET_ACCESS_KEY'];
const missing = required.filter(k => !process.env[k]);
if (missing.length) {
    throw new Error(`STORAGE_DRIVER=s3 için .env'de eksik ayar: ${missing.join(', ')}`);
}

const Bucket = process.env.S3_BUCKET;
const prefix = 'odevler/';
const SIGNED_URL_SECONDS = 10 * 60;

const client = new S3Client({
    region: process.env.S3_REGION || 'auto',                 // R2 için "auto"
    endpoint: process.env.S3_ENDPOINT || undefined,           // R2: https://<hesap-id>.r2.cloudflarestorage.com
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
    credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY
    }
});

module.exports = {
    name: 's3',

    // Geçici dosyayı parça parça (multipart upload) buluta yükler, sonra geçici dosyayı siler
    async save(tmpPath, name, mimeType) {
        try {
            await new Upload({
                client,
                params: { Bucket, Key: prefix + name, Body: fs.createReadStream(tmpPath), ContentType: mimeType }
            }).done();
        } finally {
            fs.promises.unlink(tmpPath).catch(() => {});
        }
    },

    // Yetki kontrolü controller'da yapıldıktan sonra çağrılır -> kısa süreli imzalı adrese yönlendirir
    async serve(res, name, mimeType, next) {
        try {
            const url = await getSignedUrl(client, new GetObjectCommand({
                Bucket, Key: prefix + name, ResponseContentType: mimeType || 'video/mp4'
            }), { expiresIn: SIGNED_URL_SECONDS });
            res.set('Cache-Control', 'private, no-store');
            res.redirect(302, url);
        } catch (err) {
            next(err);
        }
    },

    async remove(name) {
        await client.send(new DeleteObjectCommand({ Bucket, Key: prefix + name }));
    },

    async list() {
        const items = [];
        let ContinuationToken;
        do {
            const page = await client.send(new ListObjectsV2Command({ Bucket, Prefix: prefix, ContinuationToken }));
            (page.Contents || []).forEach(o => items.push({ name: o.Key.slice(prefix.length), modified: o.LastModified }));
            ContinuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
        } while (ContinuationToken);
        return items.filter(i => i.name);
    }
};
