const { app, BrowserWindow, ipcMain, clipboard, Menu, net } = require('electron');
const path = require('path'), fs = require('fs');
const { autoUpdater, NsisUpdater } = require('electron-updater');
const TESTE = app.isPackaged ? {} : process.env; // endereços de teste só valem fora do programa instalado
const REPO = 'vittorhor-coder/calculadora-3d';
const SITE = TESTE.CALC_TESTE || 'https://makerworld.com';
let win, vez = 0;

// Roda dentro da página do MakerWorld e devolve os dados do modelo.
const LER = id => `(async()=>{
  try{const r=await fetch('/api/v1/design-service/design/${id}');if(r.status===404)return{nada:true};if(r.ok){const j=await r.json();if(j&&j.id)return{d:j}}}catch{}
  try{const d=JSON.parse(document.getElementById('__NEXT_DATA__').textContent).props.pageProps.design;if(d&&d.id)return{d}}catch{}
  return null})()`;

// Abre o modelo em uma janela escondida. Se o site pedir verificação, mostra a janela para a pessoa concluir.
async function ler(id, avisa) {
  const n = ++vez;
  const w = new BrowserWindow({ width: 1000, height: 760, show: false, parent: win, title: 'MakerWorld', autoHideMenuBar: true, webPreferences: { partition: 'persist:makerworld', sandbox: true, backgroundThrottling: false } });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.setAudioMuted(true);
  let fechou = false, erro = null; const inicio = Date.now();
  w.on('closed', () => fechou = true);
  w.webContents.on('did-fail-load', (_e, cod, _t, _u, principal) => { if (principal && cod !== -3) erro = cod });
  w.loadURL(`${SITE}/en/models/${id}`).catch(() => {});
  try {
    while (n === vez && !fechou && Date.now() - inicio < 180000) {
      await new Promise(r => setTimeout(r, 700));
      if (fechou) break;
      if (erro) return { rede: true };
      const noSite = w.webContents.getURL().startsWith(SITE + '/');
      const r = noSite ? await Promise.race([w.webContents.executeJavaScript(LER(id)).catch(() => null), new Promise(r => setTimeout(r, 8000, null))]) : null;
      if (r && (r.nada || String(r.d?.id) === id)) return r;
      if (!fechou && !w.isVisible() && Date.now() - inicio > 15000) { avisa(); w.show() }
    }
    return null;
  } finally { if (!fechou) w.destroy() }
}

/* ---------- tarifas ---------- */
// Aceita só o formato esperado, com valores plausíveis.
const texto = s => typeof s === 'string' && s.length < 80 && !/[<>&"]/.test(s), entre = (n, a, b) => typeof n === 'number' && n >= a && n <= b;
function valida(t) {
  const e = t && t.estados && Object.entries(t.estados);
  return !!e && /^\d{4}-\d\d-\d\d$/.test(t.consulta) && e.length === 27 && e.every(([u, x]) => /^[A-Z]{2}$/.test(u) && texto(x.nome) && entre(x.icms, 0, 40) && Array.isArray(x.d) && x.d.length > 0 && x.d.every(d => texto(d[0]) && entre(d[1], 0.2, 5) && (d[2] === undefined || texto(d[2]))));
}
const guardadas = () => path.join(app.getPath('userData'), 'tarifas.json');
function tarifas() {
  const l = [guardadas(), path.join(__dirname, 'tarifas.json')].map(a => { try { return JSON.parse(fs.readFileSync(a, 'utf8')) } catch { return null } }).filter(valida);
  return l.sort((a, b) => b.consulta.localeCompare(a.consulta))[0];
}
async function buscarTarifas() {
  try {
    const r = await net.fetch(TESTE.CALC_TARIFAS || `https://raw.githubusercontent.com/${REPO}/main/tarifas.json`, { cache: 'no-store' });
    const t = r.ok && await r.json();
    if (!valida(t) || t.consulta <= tarifas().consulta) return;
    fs.writeFileSync(guardadas(), JSON.stringify(t)); win?.webContents.send('tarifas', t);
  } catch {} // sem internet: segue com as que já tem
}

/* ---------- atualização do programa ---------- */
const up = TESTE.CALC_FEED ? new NsisUpdater() : autoUpdater;
if (TESTE.CALC_FEED) { up.forceDevUpdateConfig = true; up.updateConfigPath = TESTE.CALC_FEED }
let estado = { fase: 'nada' };
const fase = (f, x) => { estado = { fase: f, ...x }; win?.webContents.send('atualizacao', estado) };
up.on('checking-for-update', () => fase('procurando'));
up.on('update-not-available', () => fase('emdia'));
up.on('update-available', i => fase('baixando', { versao: i.version, pct: 0 }));
up.on('download-progress', p => fase('baixando', { versao: estado.versao, pct: Math.round(p.percent) }));
up.on('update-downloaded', i => fase('pronta', { versao: i.version }));
up.on('error', e => { console.error('atualização:', e?.message); fase('erro') });
function procurar() {
  if ((!app.isPackaged && !TESTE.CALC_FEED) || ['procurando', 'baixando', 'pronta'].includes(estado.fase)) return;
  up.checkForUpdates().then(r => r?.downloadPromise).catch(() => {});
}

function abrir() {
  win = new BrowserWindow({ width: 1180, height: 860, minWidth: 420, minHeight: 560, show: false, title: 'Calculadora 3D', icon: path.join(__dirname, 'icone.png'), backgroundColor: '#ff7a1a',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // botão direito: copiar e colar
  win.webContents.on('context-menu', (_e, p) => { if (p.isEditable || p.selectionText) Menu.buildFromTemplate([{ role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar', enabled: p.isEditable }, { role: 'selectAll', label: 'Selecionar tudo' }]).popup() });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => app.quit());
  win.loadFile('calculadora.html');
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
    const minha = e => e.sender === win?.webContents;
    ipcMain.handle('ler', (e, id) => minha(e) && /^\d{3,12}$/.test(id) ? ler(id, () => win.webContents.send('verificar')) : null);
    // só devolve o que foi copiado se for link de modelo do MakerWorld
    ipcMain.handle('copiado', async e => { const t = minha(e) ? String(await clipboard.readText()).trim() : ''; return /^https:\/\/(www\.)?makerworld\.com\/\S*models\/\d+\S*$/.test(t) ? t : '' });
    ipcMain.handle('copiar', async (e, t) => { if (minha(e)) await clipboard.writeText(String(t)) });
    ipcMain.handle('inicio', e => minha(e) ? { versao: app.getVersion(), tarifas: tarifas(), estado } : null);
    ipcMain.handle('procurar', e => { if (minha(e)) { procurar(); buscarTarifas() } });
    ipcMain.handle('atualizar', e => { if (minha(e) && estado.fase === 'pronta') up.quitAndInstall(true, true) });
    abrir();
    win.webContents.once('did-finish-load', () => { procurar(); buscarTarifas() });
    setInterval(() => { procurar(); buscarTarifas() }, 6 * 3600e3);
  });
}
