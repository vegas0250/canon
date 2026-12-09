// Canon — desktop canvas over a folder of md files. Main process: window, folder choice, menu, IPC to the graph store.
import { app, BrowserWindow, dialog, ipcMain, Menu, shell } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openStore, OPS, Fail } from './store.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const smoke = process.env.CANON_SMOKE_DIR ? { dir: process.env.CANON_SMOKE_DIR, out: process.env.CANON_SMOKE_OUT } : null; // self-check run, see scripts/smoke.mjs
const cfgFile = () => path.join(app.getPath('userData'), 'config.json');
let cfg = {}, store = null, win = null;

const M = {
  ru: { file: 'Файл', open: 'Открыть папку…', recent: 'Недавние', reveal: 'Показать папку в проводнике', reload: 'Перечитать папку', quit: 'Выход', view: 'Вид', lang: 'Язык', pick: 'Папка с узлами (*.md)', edit: 'Правка', devtools: 'Инструменты разработчика' },
  en: { file: 'File', open: 'Open Folder…', recent: 'Recent', reveal: 'Show Folder in File Manager', reload: 'Reload Folder', quit: 'Quit', view: 'View', lang: 'Language', pick: 'Folder with nodes (*.md)', edit: 'Edit', devtools: 'Developer Tools' },
};
const lang = () => cfg.lang || (app.getLocale().startsWith('ru') ? 'ru' : 'en');
const saveCfg = () => { try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg, null, 1)); } catch {} };
const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };

function openDir(dir) {
  if (!isDir(dir)) return false;
  store = openStore(dir, lang());
  if (!smoke) { cfg.lastDir = store.dir; cfg.recent = [store.dir, ...(cfg.recent || []).filter((d) => d !== store.dir)].slice(0, 8); saveCfg(); }
  buildMenu(); win?.setTitle(`Canon — ${store.dir}`); win?.reload();
  return true;
}
async function pickDir() {
  const r = await dialog.showOpenDialog(win, { title: M[lang()].pick, properties: ['openDirectory', 'createDirectory'], defaultPath: store?.dir });
  return !r.canceled && r.filePaths[0] ? openDir(r.filePaths[0]) : false;
}
function buildMenu() {
  const m = M[lang()], recent = (cfg.recent || []).filter(isDir);
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: m.file, submenu: [
      { label: m.open, accelerator: 'CmdOrCtrl+O', click: pickDir },
      { label: m.recent, enabled: recent.length > 0, submenu: recent.map((d) => ({ label: d, click: () => openDir(d) })) },
      { type: 'separator' },
      { label: m.reveal, enabled: !!store, click: () => shell.openPath(store.dir) },
      { label: m.reload, accelerator: 'F5', enabled: !!store, click: () => win.reload() },
      { type: 'separator' },
      { label: m.quit, role: 'quit' },
    ] },
    { label: m.edit, submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: m.view, submenu: [
      { label: m.lang, submenu: [['ru', 'Русский'], ['en', 'English']].map(([id, label]) => ({ label, type: 'radio', checked: lang() === id, click: () => { cfg.lang = id; saveCfg(); if (store) store = openStore(store.dir, id); buildMenu(); win.reload(); } })) },
      { type: 'separator' }, { role: 'togglefullscreen' }, { label: m.devtools, role: 'toggleDevTools' },
    ] },
  ]));
}

ipcMain.handle('canon:state', () => ({ dir: store?.dir || null, recent: (cfg.recent || []).filter(isDir), lang: lang(), version: app.getVersion() }));
ipcMain.handle('canon:pick', () => pickDir());
ipcMain.handle('canon:openDir', (e, dir) => openDir(String(dir)));
ipcMain.handle('canon:openFile', (e, id) => (store ? shell.openPath(store.pathOf(id)) : '')); // node file in the system's md editor
ipcMain.handle('canon:call', (e, op, args) => {
  if (!store || !OPS.includes(op)) return { error: 'bad call' };
  try { return { ok: store[op](args || {}) }; } catch (err) { if (!(err instanceof Fail)) console.error(err); return { error: String(err.message || err) }; }
});

app.whenReady().then(() => {
  try { cfg = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); } catch {}
  win = new BrowserWindow({ width: 1400, height: 900, minWidth: 700, minHeight: 500, show: !smoke, backgroundColor: '#f3f4f6', title: 'Canon',
    webPreferences: { preload: path.join(here, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); // the page never navigates anywhere
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('page-title-updated', (e) => e.preventDefault());
  buildMenu();
  const start = smoke?.dir || process.argv.slice(1).find((a) => !a.startsWith('-') && a !== '.' && isDir(a)) || cfg.lastDir;
  if (start && isDir(start)) { store = openStore(start, lang()); win.setTitle(`Canon — ${store.dir}`); buildMenu(); }
  win.loadFile(path.join(here, 'renderer', 'index.html'));
  if (smoke) win.webContents.on('console-message', (e) => console.log(`[page] ${e.message} (${e.sourceId}:${e.lineNumber})`));
  if (smoke) win.webContents.once('did-finish-load', async () => {
    let res;
    try { res = await win.webContents.executeJavaScript('window.__smoke()'); fs.writeFileSync(smoke.out + '.png', (await win.webContents.capturePage()).toPNG()); }
    catch (err) { res = { error: String(err.stack || err) }; }
    fs.writeFileSync(smoke.out + '.json', JSON.stringify(res, null, 1)); app.exit(res?.error ? 1 : 0);
  });
});
app.on('window-all-closed', () => app.quit());
