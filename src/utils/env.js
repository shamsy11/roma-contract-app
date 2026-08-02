export const __ENV = (() => {
    try {
        if (typeof require === 'function') {
            const fs   = require('fs');
            const path = require('path');
            // __dirname هنا ستكون في مسار البناء (لكن في Electron يمكننا قراءة من المسار الأساسي)
            // لحل مشكلة المسار في Vite + Electron
            const appPath = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
            // البحث عن .env في الجذر أو في app/
            let envPath = path.join(appPath, '.env');
            if (!fs.existsSync(envPath)) {
                envPath = path.join(appPath, '../../.env');
            }
            if (fs.existsSync(envPath)) {
                const cfg = {};
                fs.readFileSync(envPath, 'utf8').split('\n').forEach(line => {
                    const t = line.trim();
                    if (!t || t.startsWith('#')) return;
                    const idx = t.indexOf('=');
                    if (idx > 0) cfg[t.substring(0, idx).trim()] = t.substring(idx + 1).trim();
                });
                return cfg;
            }
        }
    } catch {}
    return {};
})();
