// locatube for Windows: one window, your folders, no network at all.
// Produced by Jack Orville Rose Jr
const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, session, shell, screen } = require('electron');
const fs = require('fs'), path = require('path'), { Readable } = require('stream'), { spawn, execFile } = require('child_process');

const WEB = path.join(__dirname, 'web');
const DATA = path.join(app.getPath('appData'), 'locatube');
app.setPath('userData', DATA);
fs.mkdirSync(DATA, { recursive: true });
process.on('uncaughtException', (error) => { try { fs.appendFileSync(path.join(DATA, 'error.txt'), `${new Date().toISOString()} ${error.stack || error}\n`); } catch { } });
if (!app.requestSingleInstanceLock()) app.exit(0);

// Nothing leaves this computer: background services are off, every name lookup fails, and web requests are refused below.
for (const name of ['disable-background-networking', 'disable-component-update', 'disable-domain-reliability', 'disable-sync', 'no-first-run', 'no-pings']) app.commandLine.appendSwitch(name);
app.commandLine.appendSwitch('disable-features', 'OptimizationHints,MediaRouter,Translate');
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
Menu.setApplicationMenu(null);

/* ---------- small files that remember things: write a new one, keep the last good one, then swap ---------- */
const store = (name) => path.join(DATA, name + '.json');
function save(name, data) {
  const file = store(name);
  fs.writeFileSync(file + '.new', JSON.stringify(data));
  if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak');
  fs.renameSync(file + '.new', file);
}
function load(name) {
  for (const file of [store(name), store(name) + '.bak']) try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { }
  return null;
}

/* ---------- finding videos ---------- */
const MEDIA = /\.(mp4|avi|flv|mkv|mp3|iso)$/i, SKIP = /^(\$RECYCLE\.BIN|System Volume Information|\$WinREAgent)$/i;
const TYPES = { mp4: 'video/mp4', mkv: 'video/x-matroska', mp3: 'audio/mpeg', avi: 'video/x-msvideo', flv: 'video/x-flv', iso: 'application/octet-stream' };
const served = [], known = new Map();   // the page may only open files that were found here
function entryFor(full, relative, stat) {
  let id = known.get(full);
  if (id === undefined) { id = served.push(full) - 1; known.set(full, id); }
  return { file: { name: path.basename(full), size: stat.size, lastModified: Math.trunc(stat.mtimeMs), url: `app://locatube/media/${id}`, localPath: full }, path: relative };
}
const nameOf = (full) => path.basename(full) || `${path.parse(full).root.replace(/[\\/:]/g, '')} drive`;
async function look(full) {
  const item = { path: full, name: nameOf(full), kind: 'file', entries: [], missing: false };
  let stat;
  try { stat = await fs.promises.stat(full); } catch { item.missing = true; return item; }
  if (stat.isFile()) { if (MEDIA.test(full)) item.entries.push(entryFor(full, path.basename(full), stat)); return item; }
  item.kind = 'directory';
  const waiting = [{ folder: full, relative: item.name }], seen = new Set();
  while (waiting.length) {
    await Promise.all(waiting.splice(-12).map(async ({ folder, relative }) => {
      let real, children;
      try { real = await fs.promises.realpath(folder); } catch { real = folder; }   // some drives can't answer this; the folder still opens
      if (seen.has(real)) return;
      seen.add(real);
      try { children = await fs.promises.readdir(folder, { withFileTypes: true }); } catch { return; }   // a folder Windows won't open is passed over
      for (const child of children) {
        const at = path.join(folder, child.name), inside = `${relative}/${child.name}`;
        if (child.isDirectory()) { if (!SKIP.test(child.name)) waiting.push({ folder: at, relative: inside }); }
        else if (MEDIA.test(child.name)) try { const found = await fs.promises.stat(at); if (found.isFile()) item.entries.push(entryFor(at, inside, found)); } catch { }
      }
    }));
  }
  return item;
}

/* ---------- handing files to the page ---------- */
const PAGE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2' };
async function answer(request) {
  const where = decodeURIComponent(new URL(request.url).pathname);
  const media = /^\/media\/(\d+)$/.exec(where);
  if (!media) {
    const file = path.normalize(path.join(WEB, where === '/' ? 'index.html' : where));
    if (!file.startsWith(WEB + path.sep) || !PAGE[path.extname(file)]) return new Response('', { status: 404 });
    try { return new Response(await fs.promises.readFile(file), { headers: { 'content-type': PAGE[path.extname(file)] } }); } catch { return new Response('', { status: 404 }); }
  }
  const file = served[Number(media[1])];
  let size;
  try { size = (await fs.promises.stat(file)).size; } catch { return new Response('', { status: 404 }); }
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') || '');
  let start = 0, end = size - 1;
  if (range) {
    if (range[1]) { start = Number(range[1]); if (range[2]) end = Math.min(end, Number(range[2])); }
    else if (range[2]) start = Math.max(0, size - Number(range[2]));
    if (start > end) return new Response('', { status: 416, headers: { 'content-range': `bytes */${size}` } });
  }
  const headers = { 'content-type': TYPES[path.extname(file).slice(1).toLowerCase()], 'content-length': String(Math.max(0, end - start + 1)), 'accept-ranges': 'bytes', 'cache-control': 'no-store' };
  if (range) headers['content-range'] = `bytes ${start}-${end}/${size}`;
  if (!size) return new Response('', { headers });
  const stream = fs.createReadStream(file, { start, end, highWaterMark: 1 << 18 });
  request.signal?.addEventListener('abort', () => stream.destroy());
  return new Response(Readable.toWeb(stream), { status: range ? 206 : 200, headers });
}

/* ---------- VLC, or whatever Windows uses for the file ---------- */
function registryFolder(key) {
  return new Promise((done) => execFile('reg', ['query', key, '/v', 'InstallDir'], { windowsHide: true }, (error, out) => done(error ? null : /REG_SZ\s+(.+)/.exec(out)?.[1].trim() || null)));
}
async function findVLC() {
  if (process.platform !== 'win32') return null;
  const folders = [await registryFolder('HKLM\\SOFTWARE\\VideoLAN\\VLC'), await registryFolder('HKLM\\SOFTWARE\\WOW6432Node\\VideoLAN\\VLC')];
  for (const base of [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Programs')]) if (base) folders.push(path.join(base, 'VideoLAN', 'VLC'));
  return folders.filter(Boolean).map((folder) => path.join(folder, 'vlc.exe')).find((file) => fs.existsSync(file)) || null;
}
async function openOutside(file, seconds) {
  if (!known.has(file) || !fs.existsSync(file)) return 'failed';
  const vlc = await findVLC();
  if (vlc) try { spawn(vlc, [`--start-time=${Math.max(0, Math.floor(seconds) || 0)}`, file], { detached: true, stdio: 'ignore' }).unref(); return 'vlc'; } catch { }
  return await shell.openPath(file) ? 'failed' : 'default';
}

/* ---------- the window ---------- */
let win = null;
function place() {
  const kept = load('window'), wide = screen.getPrimaryDisplay().workAreaSize;
  const normal = { width: Math.min(1440, wide.width), height: Math.min(900, wide.height) };
  if (!kept?.bounds) return normal;
  const { x, y, width, height } = kept.bounds;
  const seen = screen.getAllDisplays().some(({ workArea: area }) => x < area.x + area.width - 80 && x + width > area.x + 80 && y >= area.y - 10 && y < area.y + area.height - 60);
  return seen ? kept.bounds : normal;
}
app.whenReady().then(() => {
  protocol.handle('app', answer);
  const own = session.defaultSession;
  own.setSpellCheckerEnabled(false);
  own.webRequest.onBeforeRequest((details, done) => done({ cancel: !/^(app|blob|data|devtools):/.test(details.url) }));
  const allowed = ['fullscreen', 'clipboard-sanitized-write'];
  own.setPermissionRequestHandler((_, permission, done) => done(allowed.includes(permission)));
  own.setPermissionCheckHandler((_, permission) => allowed.includes(permission));
  win = new BrowserWindow({ ...place(), minWidth: 420, minHeight: 480, title: 'locatube', backgroundColor: '#18264D', show: false, icon: path.join(__dirname, 'icon.png'), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false } });
  if (load('window')?.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { try { save('window', { bounds: win.getNormalBounds(), maximized: win.isMaximized() }); } catch { } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, url) => { if (!url.startsWith('app://locatube/')) event.preventDefault(); });
  win.webContents.on('before-input-event', (event, input) => { if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); } });
  win.loadURL('app://locatube/');
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

/* ---------- what the page may ask for ---------- */
ipcMain.handle('pick', async (_, what) => {
  const folder = what === 'folder';
  const result = await dialog.showOpenDialog(win, { title: folder ? 'Add folder' : 'Add videos', buttonLabel: 'Add', properties: [folder ? 'openDirectory' : 'openFile', 'multiSelections'], filters: folder ? [] : [{ name: 'Videos and music', extensions: Object.keys(TYPES) }] });
  return result.canceled ? [] : result.filePaths;
});
ipcMain.handle('scan', async (_, paths) => { const found = []; for (const full of paths) if (typeof full === 'string' && path.isAbsolute(full)) found.push(await look(path.normalize(full))); else found.push({ path: String(full), name: String(full), kind: 'directory', entries: [], missing: true }); return found; });
ipcMain.handle('library', () => { const kept = load('library'); return Array.isArray(kept) ? kept.filter((item) => item && typeof item.path === 'string') : []; });
ipcMain.handle('save-library', (_, list) => { if (Array.isArray(list)) save('library', list.map(({ path: full, kind, separate }) => ({ path: String(full), kind: kind === 'file' ? 'file' : 'directory', separate: Boolean(separate) }))); });
ipcMain.handle('outside', (_, file, seconds) => openOutside(file, seconds));
