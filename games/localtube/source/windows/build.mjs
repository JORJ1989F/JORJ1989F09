// Packs locatube as a Windows program. Run: npm i, then node build.mjs win32 (or linux, for testing)
// Produced by Jack Orville Rose Jr
import { packager } from '@electron/packager'; import fs from 'fs'; import path from 'path';
const here = import.meta.dirname, platform = process.argv[2] || 'win32', web = process.env.LOCATUBE_WEB || path.join(here, '../..'), stage = path.join(here, 'stage');
fs.rmSync(stage, { recursive: true, force: true }); fs.mkdirSync(path.join(stage, 'web/fonts'), { recursive: true });
for (const f of ['main.js', 'preload.js', 'package.json']) fs.copyFileSync(path.join(here, f), path.join(stage, f));
fs.copyFileSync(path.join(here, 'icon512.png'), path.join(stage, 'icon.png'));
for (const f of ['style.css', 'favorites.js', 'views.js', 'sources.js', 'player.js', 'app.js', 'icon.png', 'CREDITS.md']) fs.copyFileSync(path.join(web, f), path.join(stage, 'web', f));
for (const f of fs.readdirSync(path.join(web, 'fonts'))) fs.copyFileSync(path.join(web, 'fonts', f), path.join(stage, 'web/fonts', f));
fs.copyFileSync(path.join(web, '../shared/hubpad.js'), path.join(stage, 'web/hubpad.js'));
// The website's own helpers (offline copies, the date stamp) have no use in a program.
let html = fs.readFileSync(path.join(web, 'index.html'), 'utf8').replace('../shared/hubpad.js', 'hubpad.js').replace(/<script src="\.\.\/shared\/stamp\.js"[^>]*><\/script>/, '').replace(/<!-- speed: made by[\s\S]*?<!-- \/speed -->\n?/, '');
if (/\.\.\/|serviceWorker/.test(html)) throw new Error('something from the website was left in the page');
fs.writeFileSync(path.join(stage, 'web/index.html'), html);
const out = await packager({ dir: stage, name: 'locatube', platform, arch: 'x64', out: path.join(here, 'packed'), overwrite: true, asar: false, prune: false, icon: path.join(here, 'icon'), electronVersion: '45.8.2', appVersion: '2.0.0', appCopyright: 'Produced by Jack Orville Rose Jr', win32metadata: { CompanyName: 'Jack Orville Rose Jr', FileDescription: 'locatube', ProductName: 'locatube', OriginalFilename: 'locatube.exe', InternalName: 'locatube' } });
for (const d of out) { const l = path.join(d, 'locales'); if (fs.existsSync(l)) for (const f of fs.readdirSync(l)) if (f !== 'en-US.pak') fs.rmSync(path.join(l, f)); }
console.log(out.join('\n'));
