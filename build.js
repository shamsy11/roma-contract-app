const fs = require('fs');
const path = require('path');
const https = require('https');

const distDir = path.join(__dirname, 'dist');
const libDir = path.join(__dirname, 'lib');
const filesToCopy = [
    'index.html',
    'app.js',
    'manifest.json',
    'sw.js',
    'template.jpg',
    'template2.jpg',
    'template2_old.jpg',
    'template_old.jpg'
];

if (!fs.existsSync(distDir)){
    fs.mkdirSync(distDir);
}
if (!fs.existsSync(libDir)){
    fs.mkdirSync(libDir);
}

// Copy lib folder to dist/lib
const distLibDir = path.join(distDir, 'lib');
if (!fs.existsSync(distLibDir)){
    fs.mkdirSync(distLibDir);
}

filesToCopy.forEach(file => {
    const srcPath = path.join(__dirname, file);
    const destPath = path.join(distDir, file);
    if (fs.existsSync(srcPath)) {
        try {
            fs.copyFileSync(srcPath, destPath);
            console.log(`Copied ${file} to dist/`);
        } catch (e) {
            console.warn(`Warning: failed to copy ${file}: ${e.message}`);
        }
    } else {
        console.warn(`Warning: ${file} not found.`);
    }
});

const libs = [
    { url: 'https://unpkg.com/react@18/umd/react.development.js', file: 'react.development.js' },
    { url: 'https://unpkg.com/react-dom@18/umd/react-dom.development.js', file: 'react-dom.development.js' },
    { url: 'https://unpkg.com/@babel/standalone/babel.min.js', file: 'babel.min.js' },
    { url: 'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.js', file: 'html-to-image.js' },
    { url: 'https://cdnjs.cloudflare.com/ajax/libs/downloadjs/1.4.7/download.min.js', file: 'download.min.js' },
    { url: 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', file: 'jspdf.umd.min.js' },
    { url: 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js', file: 'qrcode.min.js' },
    { url: 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js', file: 'firebase-app-compat.js' },
    { url: 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore-compat.js', file: 'firebase-firestore-compat.js' },
];

function download(url, dest) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(dest);
        const doGet = (u) => {
            https.get(u, (response) => {
                if (response.statusCode === 302 || response.statusCode === 301) {
                    const loc = response.headers.location;
                    if (!loc) {
                        file.close();
                        fs.unlink(dest, () => {});
                        return reject(new Error(`Redirect without location for ${u}`));
                    }
                    const absolute = new URL(loc, u).toString();
                    return doGet(absolute);
                }
                if (response.statusCode !== 200) {
                    file.close();
                    fs.unlink(dest, () => {});
                    return reject(new Error(`HTTP ${response.statusCode} for ${u}`));
                }
                response.pipe(file);
                file.on('finish', () => file.close(resolve));
            }).on('error', (err) => {
                file.close();
                fs.unlink(dest, () => {});
                reject(err);
            });
        };
        doGet(url);
    });
}

(async () => {
    for (const lib of libs) {
        const dest = path.join(libDir, lib.file);
        try {
            await download(lib.url, dest);
            console.log(`Downloaded ${lib.file}`);
        } catch (e) {
            console.warn(`Failed to download ${lib.file}: ${e.message}`);
        }
    }

    // Copy downloaded libs to dist/lib
    libs.forEach(lib => {
         const src = path.join(libDir, lib.file);
         const dest = path.join(distDir, 'lib', lib.file);
         if (fs.existsSync(src)) {
             fs.copyFileSync(src, dest);
             console.log(`Copied ${lib.file} to dist/lib/`);
         }
    });
})();
