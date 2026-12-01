// Emberfall desktop shell (Electron): runs the full game server in-process on a free local port with a SQLite save
// in the user's app-data folder, then opens a fullscreen-capable window on it. Friends can still join over LAN
// via the party code if the port is reachable; otherwise it is a private local server with offline solo play.
const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');
const net = require('node:net');

const freePort = () => new Promise((resolve) => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });

async function start() {
  const port = await freePort();
  process.env.PORT = String(port);
  process.env.EMBERFALL_SQLITE = path.join(app.getPath('userData'), 'emberfall.db');
  process.env.EMBERFALL_SERVER_NAME ||= 'Emberfall (desktop)';
  // app/ holds a copy of the game (server.js, server/, public/, node_modules/three + ws), made by tools/make-desktop.sh
  await import(path.join(__dirname, 'app', 'server.js'));
  const win = new BrowserWindow({ width: 1600, height: 900, minWidth: 1024, minHeight: 600, backgroundColor: '#120a08', title: 'Emberfall', icon: path.join(__dirname, 'app', 'public', 'icons', 'icon-512.png'), autoHideMenuBar: true, webPreferences: { contextIsolation: true, sandbox: true } });
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/precache.json`); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  await win.loadURL(`http://127.0.0.1:${port}/`);
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: 'Emberfall', submenu: [{ role: 'togglefullscreen' }, { role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'quit' }] }]));
}
app.whenReady().then(start);
app.on('window-all-closed', () => app.quit());
