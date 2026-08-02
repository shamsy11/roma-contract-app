const { app, BrowserWindow, dialog } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');
const pkg = require('./package.json');

function createWindow() {
    const win = new BrowserWindow({
        width: 1200,
        height: 800,
        backgroundColor: '#f3f4f6',
        webPreferences: {
            nodeIntegration: true,
            contextIsolation: false
        },
        icon: path.join(__dirname, 'public', 'Logo.ico')
    });

    win.loadFile('dist/index.html');
    win.setMenuBarVisibility(false);
    win.webContents.once('dom-ready', () => {
        win.webContents.executeJavaScript(`window.appVersion = '${pkg.version}';`);
    });
}

app.whenReady().then(() => {
    createWindow();

    // إعداد المحدث التلقائي
    autoUpdater.checkForUpdatesAndNotify();

    // مستمعات التحديث
    autoUpdater.on('update-available', (info) => {
        dialog.showMessageBox({
            type: 'info',
            title: 'تحديث جديد',
            message: `يوجد تحديث جديد (الإصدار ${info.version}). جاري التحميل في الخلفية...`
        });
    });

    autoUpdater.on('update-downloaded', () => {
        dialog.showMessageBox({
            type: 'question',
            buttons: ['إعادة التشغيل الآن', 'لاحقاً'],
            defaultId: 0,
            title: 'تم التحميل',
            message: 'تم تحميل التحديث بنجاح. هل تريد إعادة تشغيل التطبيق لتثبيته الآن؟'
        }).then(({ response }) => {
            if (response === 0) {
                autoUpdater.quitAndInstall();
            }
        });
    });

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
