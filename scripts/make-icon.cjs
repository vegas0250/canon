// Renders build/icon.png (512×512) from the SVG below. Usage: npm run icon
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
<rect width="512" height="512" rx="112" fill="#1d2228"/>
<g fill="none" stroke="#8fa3bd" stroke-width="14" stroke-linecap="round"><path d="M176 256 C236 256 236 148 296 148"/><path d="M176 256 H296"/><path d="M176 256 C236 256 236 364 296 364"/></g>
<path d="M352 148 Q420 256 352 364" fill="none" stroke="#2f6fed" stroke-width="12" stroke-dasharray="22 16" stroke-linecap="round"/>
<rect x="84" y="216" width="100" height="80" rx="22" fill="#fff"/>
<rect x="288" y="112" width="100" height="72" rx="20" fill="#fff"/><rect x="288" y="220" width="100" height="72" rx="20" fill="#fff"/><rect x="288" y="328" width="100" height="72" rx="20" fill="#fff"/>
</svg>`;
app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  await win.loadURL('data:text/html,' + encodeURIComponent(`<body style="margin:0;background:transparent;overflow:hidden">${svg}</body>`));
  await new Promise((r) => setTimeout(r, 400));
  const img = (await win.webContents.capturePage()).resize({ width: 512, height: 512 });
  fs.mkdirSync(path.join(__dirname, '..', 'build'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.png'), img.toPNG());
  app.exit(0);
});
