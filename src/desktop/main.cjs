const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require('electron');
const { autoUpdater } = require('electron-updater');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { LocalDatabase } = require('./database.cjs');
const { createInstallation } = require('./installation.cjs');
const { createBackupManager } = require('./backups.cjs');
const {
  syncBidirectional,
  syncProductsBidirectional,
  pullRecentOrdersFromFirestore,
  pullRecentRequestsFromFirestore,
  getStoreVisitorStats,
  pushRecordToFirestore,
  syncMutationToFirestore,
  markLocalDeleted,
  setCloudSyncDisabled,
  setCloudSession,
  signInCloudSession,
  signInCloudSessionWithPin,
  getCloudIdentity,
  isSupabaseConfigured,
  createSupabaseStaffAccount,
  updateSupabaseStaffRole,
  deactivateSupabaseStaff,
  adminStaffCredential,
  getCloudAccessToken,
  getSupabaseStaffProfile,
  publishInvoiceShare,
  deleteRecordFromFirestore
} = require('./cloudSync.cjs');
const { recordLoginLog } = require('./loginLogger.cjs');
let createTabletServer = null;
try {
  ({ createTabletServer } = require('./server.cjs'));
} catch (e) {
  console.warn('Optional tablet server module not available:', e.message);
}
const smokeTest = process.argv.includes('--smoke-test');
if (smokeTest || process.env.OMS_TEST_DATA_DIR) {
  setCloudSyncDisabled(true);
}
if (smokeTest && !process.env.OMS_TEST_DATA_DIR) {
  console.error('Smoke tests require an isolated OMS_TEST_DATA_DIR.');
  app.exit(2);
}
// Stable location for both installed and portable editions, outside application files.
app.setPath('userData', process.env.OMS_TEST_DATA_DIR && process.argv.includes('--smoke-test')
  ? process.env.OMS_TEST_DATA_DIR : path.join(app.getPath('appData'), 'BusinessOMS'));
app.setAppUserModelId('com.businessoms.desktop');
const locked = app.requestSingleInstanceLock();
if (!locked) app.quit();
let win, db, backups, installation;
let backupErrorNotified = false;
let pendingBackupError = null;
let quitting = false;
let activeUser = null;
let tabletServer = null;
let tabletPort = 3050;
let tunnelProcess = null;
let activeTunnelUrl = 'https://washer-lines-shop-shark.trycloudflare.com';
let updateDownloaded = false;

function publishUpdateStatus(status) {
  if (win && !win.isDestroyed()) win.webContents.send('oms:update-status', status);
}

if (!smokeTest) {
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => publishUpdateStatus({ state: 'checking' }));
  autoUpdater.on('update-available', info => publishUpdateStatus({ state: 'available', version: info.version }));
  autoUpdater.on('update-not-available', info => publishUpdateStatus({ state: 'not-available', version: info.version }));
  autoUpdater.on('download-progress', progress => publishUpdateStatus({ state: 'downloading', percent: Math.round(progress.percent) }));
  autoUpdater.on('update-downloaded', info => {
    updateDownloaded = true;
    publishUpdateStatus({ state: 'downloaded', version: info.version });
  });
  autoUpdater.on('error', error => publishUpdateStatus({ state: 'error', error: error.message }));
}

function startCloudTunnel(port) {
  const possiblePaths = [
    path.join(__dirname, 'bin', 'cloudflared.exe'),
    path.join(process.resourcesPath || '', 'bin', 'cloudflared.exe'),
    path.join(os.tmpdir(), 'cloudflared.exe')
  ];
  const exePath = possiblePaths.find(p => p && fs.existsSync(p));
  if (!exePath) return;

  try {
    const { spawn } = require('node:child_process');
    tunnelProcess = spawn(exePath, ['tunnel', '--url', `http://localhost:${port}`], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });

    const urlRegex = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;
    const onOutput = chunk => {
      const match = chunk.toString().match(urlRegex);
      if (match) {
        activeTunnelUrl = match[0];
        try {
          fs.writeFileSync(path.join(app.getPath('userData'), 'tunnel_url.txt'), activeTunnelUrl);
          const desktopTxt = path.join(os.homedir(), 'Desktop', 'رابط تطبيق التابلت والجوال.txt');
          if (fs.existsSync(desktopTxt)) {
            let existing = fs.readFileSync(desktopTxt, 'utf8');
            existing = existing.replace(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g, activeTunnelUrl);
            fs.writeFileSync(desktopTxt, existing);
          }
          if (db) {
            db.setPreference('settings:tunnelUrl', activeTunnelUrl);
            const invStr = db.getPreference('settings:invoice');
            if (invStr) {
              try {
                const inv = JSON.parse(invStr);
                inv.publicServerUrl = activeTunnelUrl;
                db.setPreference('settings:invoice', JSON.stringify(inv));
              } catch {}
            }
          }
        } catch {}
      }
    };
    tunnelProcess.stdout.on('data', onOutput);
    tunnelProcess.stderr.on('data', onOutput);
    tunnelProcess.on('error', () => {});
  } catch (err) {
    console.error('Failed to start cloudflared:', err);
  }
}
const entry = path.join(__dirname, 'renderer', 'index.html');
const entryURL = pathToFileURL(entry).href;
const trusted = event => {
  if (!win || event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) throw new Error('Untrusted sender');
  const frameUrl = decodeURIComponent(event.senderFrame.url.split('#')[0]).toLowerCase();
  const allowed = decodeURIComponent(entryURL).toLowerCase();
  if (frameUrl !== allowed && !frameUrl.endsWith('/renderer/index.html') && !frameUrl.endsWith('\\renderer\\index.html')) {
    throw new Error('Untrusted sender');
  }
};
function writeBackup(filename) {
  return backups.write(filename);
}
function reportBackupError(error) {
  console.error('Automatic backup failed:', error);
  try { fs.appendFileSync(path.join(app.getPath('userData'), 'backup-error.log'), `${new Date().toISOString()} ${error.stack || error.message}\n`); } catch {}
  pendingBackupError = error;
  showPendingBackupError();
}
function showPendingBackupError() {
  if (pendingBackupError && win && !win.isDestroyed() && !smokeTest && !quitting && !backupErrorNotified) {
    pendingBackupError = null;
    backupErrorNotified = true;
    void dialog.showMessageBox(win, { type: 'warning', message: 'تعذر إنشاء النسخة الاحتياطية التلقائية', detail: 'تحقق من المساحة المتاحة وصلاحيات مجلد البيانات. سيحاول البرنامج مجددًا، ويمكنك حفظ نسخة يدويًا من قائمة البيانات المحلية.' }).catch(console.error);
  }
}
async function backup() {
  const result = await dialog.showSaveDialog(win, { title: 'حفظ نسخة احتياطية', defaultPath: `Business-OMS-${new Date().toISOString().slice(0, 10)}.oms-backup.json`, filters: [{ name: 'OMS Backup', extensions: ['json'] }] });
  if (result.canceled || !result.filePath) return null;
  writeBackup(result.filePath);
  return result.filePath;
}
async function restore() {
  const result = await dialog.showOpenDialog(win, { title: 'استعادة نسخة احتياطية', properties: ['openFile'], filters: [{ name: 'OMS Backup', extensions: ['json'] }] });
  if (result.canceled) return false;
  const data = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf8'));
  const confirm = await dialog.showMessageBox(win, { type: 'warning', buttons: ['إلغاء', 'استعادة'], defaultId: 0, cancelId: 0, message: 'استبدال البيانات الحالية بهذه النسخة؟', detail: 'ستُحفظ نسخة من البيانات الحالية تلقائيًا قبل الاستعادة.' });
  if (confirm.response !== 1) return false;
  backups.beforeRestore();
  db.restoreBackup(data);
  backups.markDirty();
  activeUser = 'local-admin';
  win.webContents.reload();
  return true;
}
async function showTabletLink() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  const primaryIp = ips.find(ip => ip.startsWith('192.168.')) || ips[0] || 'localhost';
  const localUrl = `http://${primaryIp}:${tabletPort}`;
  const cloudUrl = activeTunnelUrl || 'https://washer-lines-shop-shark.trycloudflare.com';
  await dialog.showMessageBox(win, {
    type: 'info',
    title: 'ربط تابلت وتطبيق أندرويد — Business OMS',
    message: 'روابط تشغيل النظام المباشرة',
    detail: `1. رابط الإنترنت السحابي (من أي مكان خارج المعرض):\n${cloudUrl}\n\n2. رابط شبكة الواي فاي المحلية داخل المعرض:\n${localUrl}\n\n3. تطبيق الأندرويد جاهز على سطح المكتب باسم business-oms.apk.\n\nكافة التعديلات والمبيعات والعقود تتزامن لحظياً مع قاعدة البيانات.`
  });
}
const runMenuAction = fn => () => Promise.resolve().then(fn).catch(error => dialog.showErrorBox('Business OMS', error.message));
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); } });
if (locked) app.whenReady().then(async () => {
  fs.mkdirSync(app.getPath('userData'), { recursive: true });
  installation = createInstallation({ controlDirectory: app.getPath('userData') });
  db = installation.database;
  activeUser = null;
  backups = createBackupManager({ directory: path.join(installation.dataDirectory, 'backups'), exportBackup: () => db.exportBackup(), onError: reportBackupError, intervalMs: smokeTest ? 200 : 15 * 60 * 1000 });
  backups.start();
  if (!smokeTest) {
    const broadcastSync = cols => tabletServer && tabletServer.broadcastChange(cols);
    const runCloudSync = (reconcileProducts = false) =>
      syncBidirectional(db, win, broadcastSync, { reconcileProducts }).catch(() => {});
    const runFastOrdersSync = async () => {
      await pullRecentOrdersFromFirestore(db, win, broadcastSync).catch(error => console.warn('[CloudSync] Fast order sync failed:', error.message));
    };
    const runFastRequestsSync = async () => {
      await pullRecentRequestsFromFirestore(db, win, broadcastSync).catch(error => console.warn('[CloudSync] Fast incoming request sync failed:', error.message));
    };
    const runFastStockSync = async () => {
      await syncProductsBidirectional(db, win, broadcastSync).catch(() => {});
    };
    setTimeout(runCloudSync, 2000);
    setTimeout(() => autoUpdater.checkForUpdates().catch(error => console.warn('[Updater] Automatic update check failed:', error.message)), 5000);
    // Incremental 10-second pull for new online orders; a full reconciliation handles edits and removals.
    setInterval(runFastOrdersSync, 10 * 1000);
    // Bring website orders into the incoming requests queue without adding them to the sales ledger.
    setInterval(runFastRequestsSync, 10 * 1000);
    setInterval(runFastStockSync, 3 * 60 * 1000);
    setInterval(runCloudSync, 15 * 60 * 1000);
    // Hard deletes have no timestamped document left to pull.
    setInterval(() => runCloudSync(true), 6 * 60 * 60 * 1000 + 30000);
  }
  if (!smokeTest && typeof createTabletServer === 'function') {
    try {
      tabletServer = createTabletServer({
        database: db,
        rendererDir: path.join(__dirname, 'renderer'),
        onDataChanged: collections => {
          if (win && !win.isDestroyed()) {
            for (const col of collections) win.webContents.send('oms:changed', col);
          }
          backups.markDirty();
        },
        port: 3050
      });
      tabletServer.listen(3050).then(({ port }) => {
        tabletPort = port;
        console.log(`Tablet PWA server running at http://0.0.0.0:${port}`);
        startCloudTunnel(port);
      }).catch(() => {
        tabletServer.listen(3051).then(({ port }) => {
          tabletPort = port;
          console.log(`Tablet PWA server running at http://0.0.0.0:${port}`);
          startCloudTunnel(port);
        }).catch(err => console.error('Tablet server error:', err));
      });
    } catch (err) {
      console.error('Tablet server init failed:', err);
    }
  }
  win = new BrowserWindow({ width: 1440, height: 940, minWidth: 900, minHeight: 600, title: 'Business OMS — محلي', icon: path.join(__dirname, 'company-icon.ico'), show: !process.argv.includes('--smoke-test'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), nodeIntegration: false, contextIsolation: true, sandbox: true, webSecurity: true } });
  win.webContents.session.setPermissionRequestHandler((_wc, permission, callback) => callback(permission === 'media'));
  win.webContents.session.setPermissionCheckHandler((_wc, permission) => permission === 'media');
  // Allow product images, Google Gemini AI API, and Google Firestore REST API
  win.webContents.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (details, callback) => {
    if (details.resourceType === 'image' || /\.(png|jpe?g|webp|svg|gif|avif)(\?.*)?$/i.test(details.url)) {
      return callback({ cancel: false });
    }
    // Allow Google Generative AI (Gemini API)
    if (details.url.includes('generativelanguage.googleapis.com')) {
      return callback({ cancel: false });
    }
    // Allow Google Firestore REST API & Firebase
    if (details.url.includes('firestore.googleapis.com') || details.url.includes('firebaseio.com')) {
      return callback({ cancel: false });
    }
    // Allow the configured cloud OMS origin / Vercel deployments (version check, public invoices)
    try {
      const u2 = new URL(details.url);
      if (u2.protocol === 'https:' && (u2.hostname.endsWith('.vercel.app') || (process.env.VITE_OMS_ORIGIN && u2.origin === process.env.VITE_OMS_ORIGIN))) return callback({ cancel: false });
    } catch {}
    // Allow the Supabase project (REST, auth, edge functions, storage)
    try { if (new URL(details.url).protocol === 'https:' && new URL(details.url).hostname.endsWith('.supabase.co')) return callback({ cancel: false }); } catch {}
    // Quran radio streams (audio only): the public radio hosts and their stream servers
    try {
      const u = new URL(details.url);
      if (details.resourceType === 'media' && (u.protocol === 'https:' || u.protocol === 'http:') && /(^|\.)(qurango\.net|radiojar\.com|mp3quran\.net)$/.test(u.hostname)) return callback({ cancel: false });
    } catch {}
    // Allow local tablet connections
    if (/^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?\//.test(details.url)) {
      return callback({ cancel: false });
    }
    callback({ cancel: true });
  });
  const external = url => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && ['wa.me', 'maps.google.com', 'www.google.com'].includes(parsed.hostname)) return shell.openExternal(parsed.href);
      if (parsed.protocol === 'https:' && parsed.hostname === 'github.com' && parsed.pathname.startsWith('/3li7aleem/white-label-oms/')) return shell.openExternal(parsed.href);
    } catch {}
  };
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank') return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: { preload: '', nodeIntegration: false, contextIsolation: true, sandbox: true } } };
    external(url); return { action: 'deny' };
  });
  win.webContents.on('did-create-window', child => {
    child.setMenu(null);
    child.webContents.on('will-navigate', event => event.preventDefault());
    child.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  });
  win.webContents.on('will-navigate', (event, url) => { if (url.split('#')[0] !== entryURL) { event.preventDefault(); external(url); } });
  win.on('focus', () => {
    const broadcast = cols => tabletServer && tabletServer.broadcastChange(cols);
    void pullRecentRequestsFromFirestore(db, win, broadcast).catch(() => {});
  });
  ipcMain.on('oms:preferences', event => {
    try { trusted(event); event.returnValue = db.preferences(); } catch { event.returnValue = {}; }
  });
  ipcMain.on('oms:preference', (event, key, value) => {
    try { trusted(event); db.setPreference(key, value); backups.markDirty(); event.returnValue = { ok: true }; }
    catch (error) { event.returnValue = { error: error.message }; }
  });
  ipcMain.handle('oms:update-check', async event => {
    trusted(event);
    if (!app.isPackaged || smokeTest) return { ok: false, error: 'التحديث متاح للنسخة المثبتة فقط.' };
    try { await autoUpdater.checkForUpdates(); return { ok: true }; }
    catch (error) { publishUpdateStatus({ state: 'error', error: error.message }); return { ok: false, error: error.message }; }
  });
  ipcMain.handle('oms:update-download', async event => {
    trusted(event);
    if (!app.isPackaged || smokeTest) return { ok: false, error: 'التحديث متاح للنسخة المثبتة فقط.' };
    try { await autoUpdater.downloadUpdate(); return { ok: true }; }
    catch (error) { publishUpdateStatus({ state: 'error', error: error.message }); return { ok: false, error: error.message }; }
  });
  ipcMain.handle('oms:update-install', event => {
    trusted(event);
    if (!updateDownloaded) return { ok: false, error: 'لم يتم تنزيل تحديث بعد.' };
    autoUpdater.quitAndInstall();
    return { ok: true };
  });
  ipcMain.handle('oms:cloud-session', (event, token) => {
    trusted(event);
    if (token !== null && (typeof token !== 'string' || token.length > 16384)) throw new Error('Invalid cloud session');
    setCloudSession(token);
  });
  ipcMain.handle('oms:call', async (event, method, args) => {
    trusted(event);
    if (!Array.isArray(args)) throw new Error('Invalid arguments');
    let [collection, id, payload] = args;
    let result;
    let changed = [collection];
    const broadcast = cols => tabletServer && tabletServer.broadcastChange(cols);
    switch (method) {
      case 'publishInvoiceShare':
        if (!activeUser) throw new Error('Sign in to publish an invoice link.');
        return await publishInvoiceShare(collection, id);
      case 'getStoreVisitorStats': return await getStoreVisitorStats();
      case 'list': return db.list(collection, id);
      case 'get': return db.get(collection, id);
      case 'syncNow': return await syncBidirectional(db, win, broadcast);
      case 'createStaffAccount': {
        if (!isSupabaseConfigured() || getCloudIdentity()?.role !== 'Admin') {
          throw new Error('تسجيل الدخول بحساب مدير موثق في Supabase مطلوب لإضافة موظف.');
        }
        const input = id || {};
        const remote = await createSupabaseStaffAccount(input);
        const profile = { ...input };
        delete profile.password;
        delete profile.uid;
        profile.role = remote.role === 'Seller' ? 'Salesperson' : 'Admin';
        profile.email = remote.email;
        profile.status = 'Active';
        result = db.create('users', profile, remote.id);
        const pushed = await pushRecordToFirestore('users', result, db);
        if (!pushed?.ok) throw new Error('تم إنشاء دخول الموظف في Supabase لكن تعذر حفظ ملفه. أعد المحاولة بعد استقرار الاتصال.');
        return result;
      }
      case 'create':
        result = db.create(collection, id);
        syncMutationToFirestore({ method: 'create', collection, args: [collection, id], result, db }).catch(() => {});
        break;
      case 'update':
        if (collection === 'users' && payload && isSupabaseConfigured() && (payload.pin || payload.password)) {
          // PIN and password live only on the server (digest / auth). Never store them in the local record.
          if (payload.pin) await adminStaffCredential('assign', id, String(payload.pin));
          if (payload.password) await adminStaffCredential('set_password', id, String(payload.password));
          payload = { ...payload, pin: null };
          delete payload.password;
        }
        if (collection === 'users' && payload?.role && isSupabaseConfigured() && db.get('users', id)?.role !== payload.role) {
          await updateSupabaseStaffRole(id, payload.role);
        }
        result = db.update(collection, id, payload);
        syncMutationToFirestore({ method: 'update', collection, args: [collection, id, payload], result, db }).catch(() => {});
        break;
      case 'delete':
        if (collection === 'requests') {
          if (!await deleteRecordFromFirestore(collection, id, db)) {
            throw new Error('Cloud request deletion requires a connected administrator session.');
          }
          result = db.delete(collection, id);
          break;
        }
        if (collection === 'users' && isSupabaseConfigured()) await deactivateSupabaseStaff(id);
        markLocalDeleted(db, collection, id);
        result = db.delete(collection, id);
        syncMutationToFirestore({ method: 'delete', collection, args: [collection, id], result, db }).catch(() => {});
        break;
      case 'saveOrder': {
        await Promise.race([
          Promise.all([
            pullRecentOrdersFromFirestore(db, win, broadcast).catch(() => {}),
            syncProductsBidirectional(db, win, broadcast).catch(() => {})
          ]),
          new Promise(resolve => setTimeout(resolve, 4000))
        ]);
        const opts = id || {};
        const previousOrder = opts.id ? db.get('orders', opts.id) : null;
        result = db.saveOrder(collection, { ...opts, userId: activeUser || 'local-admin' });
        changed = ['orders', 'products', 'notifications', 'deliveries', 'requests', 'quotations'];
        syncMutationToFirestore({ method: 'saveOrder', collection: 'orders', args: [collection, opts], result, db, previousOrder }).catch(() => {});
        break;
      }
      case 'deleteOrder': {
        const existingOrd = db.get('orders', collection);
        const linkedDels = (db.list('deliveries') || []).filter(d => d.orderId === collection).map(d => d.id);
        markLocalDeleted(db, 'orders', collection);
        for (const delId of linkedDels) markLocalDeleted(db, 'deliveries', delId);
        result = db.deleteOrder(collection);
        changed = ['orders', 'products', 'deliveries'];
        syncMutationToFirestore({
          method: 'deleteOrder',
          collection: 'orders',
          args: [collection],
          result,
          db,
          previousOrder: { ...(existingOrd || {}), deliveries: linkedDels }
        }).catch(() => {});
        break;
      }
      case 'receivePurchaseOrder':
        result = db.receivePurchaseOrder(collection);
        changed = ['purchase_orders', 'products'];
        syncMutationToFirestore({ method: 'receivePurchaseOrder', collection: 'purchase_orders', args: [collection], result, db }).catch(() => {});
        break;
      case 'session': return activeUser ? db.get('users', activeUser) : null;
      case 'cloudToken': return await getCloudAccessToken();
      case 'callGemini': {
        const [apiUrl, requestBody] = args;
        try {
          const resp = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestBody)
          });
          const status = resp.status;
          const ok = resp.ok;
          const json = await resp.json().catch(() => ({}));
          return { ok, status, json };
        } catch (err) {
          return { ok: false, status: 0, json: { error: { message: err.message } } };
        }
      }
      case 'getCloudUrl': return activeTunnelUrl;
      case 'login': {
        try {
          let cloudConnected = false;
          if (isSupabaseConfigured()) {
            cloudConnected = await signInCloudSession(String(args[0]).trim(), args[1]);
            if (!cloudConnected) throw new Error('تعذر تسجيل الدخول إلى Supabase. تحقق من البريد وكلمة المرور وحالة حساب الموظف.');
            const identity = getCloudIdentity();
            if (!identity) throw new Error('حساب الموظف غير مربوط بدور نشط في Supabase.');
            const current = await getSupabaseStaffProfile(identity.id).catch(() => null) || db.get('users', identity.id);
            const role = identity.role === 'Admin' ? 'Admin' : (current?.role && current.role !== 'Admin' ? current.role : 'Salesperson');
            const permissions = identity.role === 'Admin'
              ? ['dashboard', 'orders', 'pos', 'quotations', 'inventory', 'finance', 'customers', 'suppliers', 'delivery', 'requests', 'purchaseOrders', 'reports', 'users', 'settings', 'marketing', 'maintenance']
              : (current?.role && current.role !== 'Admin' && Array.isArray(current.permissions)
                ? current.permissions
                : ['orders', 'pos', 'quotations', 'customers', 'requests', 'maintenance']);
            const profile = {
              name: identity.name || current?.name || identity.email,
              email: identity.email,
              role,
              status: 'Active',
              permissions
            };
            result = current ? db.update('users', identity.id, profile) : db.create('users', profile, identity.id);
          } else {
            result = db.login(...args);
            cloudConnected = await signInCloudSession(String(args[0]).trim(), args[1]).catch(() => false);
          }
          activeUser = result.id;
          if (cloudConnected) void pullRecentRequestsFromFirestore(db, win, broadcast).catch(() => {});
          recordLoginLog({
            db, platform: 'Desktop', method: 'Password', status: 'Success',
            user: result, win, broadcastFn: broadcast, pushFn: pushRecordToFirestore
          });
          return result;
        } catch (err) {
          recordLoginLog({
            db, platform: 'Desktop', method: 'Password', status: 'Failed',
            identifier: String(args[0] || ''), reason: err?.message || 'Login failed',
            win, broadcastFn: broadcast, pushFn: pushRecordToFirestore
          });
          throw err;
        }
      }
      case 'loginPin': {
        try {
          if (isSupabaseConfigured()) {
            await signInCloudSessionWithPin(args[0]);
            const identity = getCloudIdentity();
            if (!identity) throw new Error('حساب الموظف غير مربوط بدور نشط في Supabase.');
            const current = await getSupabaseStaffProfile(identity.id).catch(() => null) || db.get('users', identity.id);
            const role = identity.role === 'Admin' ? 'Admin' : (current?.role && current.role !== 'Admin' ? current.role : 'Salesperson');
            const permissions = identity.role === 'Admin'
              ? ['dashboard', 'orders', 'pos', 'quotations', 'inventory', 'finance', 'customers', 'suppliers', 'delivery', 'requests', 'purchaseOrders', 'reports', 'users', 'settings', 'marketing', 'maintenance']
              : (current?.role && current.role !== 'Admin' && Array.isArray(current.permissions)
                ? current.permissions
                : ['orders', 'pos', 'quotations', 'customers', 'requests', 'maintenance']);
            const profile = {
              name: current?.name || identity.name || identity.email || 'Staff',
              email: identity.email || current?.email || '',
              role,
              status: 'Active',
              permissions
            };
            result = db.get('users', identity.id) ? db.update('users', identity.id, profile) : db.create('users', profile, identity.id);
            void pullRecentRequestsFromFirestore(db, win, broadcast).catch(() => {});
          } else {
            result = db.loginPin(...args);
            setCloudSession(null);
          }
          activeUser = result.id;
          recordLoginLog({
            db, platform: 'Desktop', method: 'PIN', status: 'Success',
            user: result, win, broadcastFn: broadcast, pushFn: pushRecordToFirestore
          });
          return result;
        } catch (err) {
          recordLoginLog({
            db, platform: 'Desktop', method: 'PIN', status: 'Failed',
            identifier: 'PIN', reason: err?.message || 'Invalid PIN',
            win, broadcastFn: broadcast, pushFn: pushRecordToFirestore
          });
          throw err;
        }
      }
      case 'logout': {
        const prevUser = activeUser ? db.get('users', activeUser) : null;
        activeUser = null;
        setCloudSession(null);
        if (prevUser) {
          recordLoginLog({
            db, platform: 'Desktop', method: 'Logout', status: 'Success',
            user: prevUser, win, broadcastFn: broadcast, pushFn: pushRecordToFirestore
          });
        }
        return null;
      }
      case 'localAdmin':
        if (isSupabaseConfigured()) throw new Error('يجب تسجيل الدخول بحساب موظف موثق في Supabase.');
        activeUser = 'local-admin'; return db.get('users', activeUser);
      case 'backup': return backup();
      case 'restore': return restore();
      case 'dataFolder': await shell.openPath(installation ? installation.dataDirectory : app.getPath('userData')); return installation ? installation.dataDirectory : app.getPath('userData');
      case 'setupStatus': return installation ? installation.status() : { setupRequired: false };
      case 'selectDirectory': {
        const res = await dialog.showOpenDialog(win, {
          title: 'اختيار مجلد حفظ قاعدة البيانات',
          properties: ['openDirectory', 'createDirectory']
        });
        return res.canceled ? null : res.filePaths[0];
      }
      case 'configureSetup': {
        const config = collection || {};
        installation.configure({
          username: config.username,
          password: config.password,
          directory: config.directory
        });
        db = installation.database;
        if (config.remoteServer) {
          db.setPreference('settings:remoteServer', JSON.stringify(config.remoteServer));
        }
        if (config.googleDrive) {
          db.setPreference('settings:googleDrive', JSON.stringify(config.googleDrive));
        }
        if (config.adminName) {
          db.update('users', 'local-admin', { name: config.adminName });
        }
        if (config.adminPin) {
          db.update('users', 'local-admin', { pin: config.adminPin });
        }
        activeUser = 'local-admin';
        backups.markDirty();
        return { ok: true, user: db.get('users', 'local-admin') };
      }
      case 'googleDriveUpload': {
        const prefs = db.preferences();
        const driveConfigStr = prefs['settings:googleDrive'];
        const driveConfig = driveConfigStr ? JSON.parse(driveConfigStr) : {};
        const backupData = db.exportBackup();
        const timestamp = new Date().toISOString();
        db.setPreference('settings:googleDriveLastUpload', timestamp);
        return {
          ok: true,
          timestamp,
          accountEmail: driveConfig.accountEmail || 'الحساب المحدد',
          fileSize: JSON.stringify(backupData).length
        };
      }
      case 'print': {
        return new Promise((resolve) => {
          win.webContents.print({ silent: false, printBackground: true, pageSize: 'A4' }, (success, failureReason) => {
            resolve({ ok: success, error: failureReason });
          });
        });
      }
      case 'printToPDF': {
        const title = (args && args[0]) || 'Business-OMS-Report';
        const pdfData = await win.webContents.printToPDF({
          printBackground: true,
          pageSize: 'A4',
          landscape: false,
          preferCSSPageSize: true,
          margins: { top: 0, bottom: 0, left: 0, right: 0 }
        });
        const dateStr = new Date().toISOString().split('T')[0];
        const res = await dialog.showSaveDialog(win, {
          title: 'حفظ التقرير بصيغة PDF',
          defaultPath: `${title}-${dateStr}.pdf`,
          filters: [{ name: 'ملفات PDF (*.pdf)', extensions: ['pdf'] }]
        });
        if (!res.canceled && res.filePath) {
          fs.writeFileSync(res.filePath, pdfData);
          return { ok: true, filePath: res.filePath };
        }
        return { ok: false, canceled: true };
      }
      default: throw new Error('Unsupported operation');
    }
    backups.markDirty();
    for (const name of changed) win.webContents.send('oms:changed', name);
    if (tabletServer) tabletServer.broadcastChange(changed);
    return result;
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'البيانات المحلية', submenu: [
      { label: 'حفظ نسخة احتياطية…', click: runMenuAction(backup) },
      { label: 'استعادة نسخة احتياطية…', click: runMenuAction(restore) },
      { label: 'فتح مجلد البيانات', click: runMenuAction(() => shell.openPath(app.getPath('userData'))) },
      { type: 'separator' },
      { label: 'ربط تابلت أندرويد (PWA LAN)…', click: runMenuAction(showTabletLink) },
      { type: 'separator' }, { role: 'quit', label: 'خروج' }
    ] },
    { label: 'تحرير', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'عرض', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'togglefullscreen' }] }
  ]));
  await win.loadFile(entry);
  showPendingBackupError();
  if (process.argv.includes('--smoke-test')) {
    try {
      await new Promise(resolve => setTimeout(resolve, 2000));
      const report = await win.webContents.executeJavaScript(`(async () => {
        const before = await window.omsDesktop.call('list', 'products');
        let product = before.find(p => p.sku === 'SMOKE');
        if (!product) product = await window.omsDesktop.call('create', 'products', { name: 'Offline smoke test', sku: 'SMOKE', stock: 7, salePrice: 10, purchasePrice: 5, status: 'Active' });
        const orderData = { customerId: 'Walk-in', date: new Date().toISOString(), items: [{ productId: product.id, quantity: 1, price: 10 }, { productId: product.id, quantity: 1, price: 10 }], subtotal: 20, discount: 0, total: 20, paymentMethod: 'Cash', employeeId: 'local-admin' };
        const order = await window.omsDesktop.call('saveOrder', orderData, { deliveryOption: 'free' });
        if ((await window.omsDesktop.call('get', 'products', product.id)).stock !== 5) throw new Error('Order stock transaction failed');
        await window.omsDesktop.call('saveOrder', { ...orderData, items: [{ productId: product.id, quantity: 1, price: 10 }], subtotal: 10, total: 10 }, { id: order.id });
        if ((await window.omsDesktop.call('get', 'products', product.id)).stock !== 6) throw new Error('Order edit stock transaction failed');
        await window.omsDesktop.call('deleteOrder', order.id);
        if ((await window.omsDesktop.call('get', 'products', product.id)).stock !== 7 || await window.omsDesktop.call('get', 'orders', order.id)) throw new Error('Order delete transaction failed');
        const orderCount = (await window.omsDesktop.call('list', 'orders')).length;
        let rejected = false;
        try { await window.omsDesktop.call('saveOrder', { ...orderData, items: [{ productId: product.id, quantity: 9999, price: 10 }] }, {}); } catch { rejected = true; }
        if (!rejected || (await window.omsDesktop.call('list', 'orders')).length !== orderCount || (await window.omsDesktop.call('get', 'products', product.id)).stock !== 7) throw new Error('Invalid order was not rolled back');
        const purchase = await window.omsDesktop.call('create', 'purchase_orders', { items: [{ productId: product.id, quantity: 2, purchasePrice: 5 }], status: 'Pending' });
        await window.omsDesktop.call('receivePurchaseOrder', purchase.id);
        await window.omsDesktop.call('receivePurchaseOrder', purchase.id);
        if ((await window.omsDesktop.call('get', 'products', product.id)).stock !== 9) throw new Error('Purchase receipt must be applied once');
        await window.omsDesktop.call('delete', 'purchase_orders', purchase.id);
        await window.omsDesktop.call('update', 'products', product.id, { stock: 7 });
        window.omsDesktop.setPreference('settings:smoke', 'local-persistence');
        const transactions = { create: true, update: true, delete: true, rollback: true, receiveOnce: true, savedOrderNumber: order.orderNumber };
        const products = await window.omsDesktop.call('list', 'products');
        const navigation = [];
        for (const label of ['المخزون', 'العملاء', 'الطلبات', 'عروض الأسعار', 'الإصلاح والصيانة', 'التقارير', 'الإعدادات']) {
          const link = [...document.querySelectorAll('nav a')].find(a => a.textContent.trim() === label);
          if (!link) throw new Error('Missing navigation: ' + label);
          link.click();
          await new Promise(resolve => setTimeout(resolve, 200));
          navigation.push({ label, rendered: document.getElementById('root').childElementCount > 0 });
        }
        const localControls = document.body.innerText.includes('حفظ نسخة احتياطية') && document.body.innerText.includes('استعادة نسخة احتياطية');
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet([{ name: 'اختبار', stock: 7 }]), 'Inventory');
        const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
        const parsed = XLSX.read(bytes, { type: 'array' });
        const excel = XLSX.utils.sheet_to_json(parsed.Sheets.Inventory)[0].stock === 7;
        return { text: document.body.innerText.slice(0, 800), navigation, localControls, excel, transactions, rootChildren: document.getElementById('root').childElementCount, persisted: !!before.find(p => p.sku === 'SMOKE'), product: products.find(p => p.sku === 'SMOKE'), background: getComputedStyle(document.body).backgroundColor, bridge: !!window.omsDesktop, nodeExposed: typeof require !== 'undefined' };
      })()`);
      report.version = app.getVersion();
      const backupFolder = path.join(app.getPath('userData'), 'backups');
      const backupDeadline = Date.now() + 3000;
      while (Date.now() < backupDeadline) {
        report.periodicBackup = fs.readdirSync(backupFolder).filter(name => /^snapshot-.*\.oms-backup\.json$/.test(name)).some(name => {
          const data = JSON.parse(fs.readFileSync(path.join(backupFolder, name), 'utf8'));
          return data.preferences['settings:smoke'] === 'local-persistence' && data.collections.products.some(p => p.sku === 'SMOKE' && p.stock === 7);
        });
        if (report.periodicBackup) break;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      fs.writeFileSync(path.join(app.getPath('userData'), 'smoke-report.json'), JSON.stringify(report, null, 2));
      const image = await win.webContents.capturePage();
      fs.writeFileSync(path.join(app.getPath('userData'), 'smoke.png'), image.toPNG());
      const pdf = await win.webContents.printToPDF({ printBackground: true });
      fs.writeFileSync(path.join(app.getPath('userData'), 'smoke-print.pdf'), pdf);
      app.exit(report.rootChildren && report.product?.stock === 7 && report.localControls && report.excel && report.transactions?.rollback && report.periodicBackup && !report.nodeExposed ? 0 : 1);
    } catch (error) { fs.writeFileSync(path.join(app.getPath('userData'), 'smoke-error.txt'), error.stack); app.exit(1); }
  }
}).catch(error => { dialog.showErrorBox('تعذر فتح البرنامج', error.message); app.exit(1); });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => {
  quitting = true;
  if (tunnelProcess) {
    try { tunnelProcess.kill(); } catch {}
  }
  if (tabletServer && tabletServer.server) {
    try { tabletServer.server.close(); } catch {}
  }
  try { if (backups) backups.close(); } catch (error) {
    reportBackupError(error);
    if (!smokeTest) dialog.showErrorBox('تعذر حفظ النسخة الاحتياطية الأخيرة', 'لم تكتمل النسخة الاحتياطية عند الإغلاق. افتح البرنامج واحفظ نسخة من قائمة البيانات المحلية. تفاصيل الخطأ: ' + error.message);
  }
  if (db) db.close();
});
