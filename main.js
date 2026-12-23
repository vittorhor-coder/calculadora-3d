const { app, BrowserWindow, ipcMain, clipboard, Menu, net, dialog, shell } = require('electron');
const path = require('path'), fs = require('fs');
const { autoUpdater, NsisUpdater } = require('electron-updater');
const licenca = require('./licenca');
const TESTE = app.isPackaged ? {} : process.env; // endereços de teste só valem fora do programa instalado
const REPO = 'vittorhor-coder/calculadora-3d';
const SITE = TESTE.CALC_TESTE || 'https://makerworld.com';
// Os dados continuam na pasta da antiga Calculadora 3D, para ninguém perder nada na mudança de nome.
if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'Calculadora 3D'));
app.commandLine.appendSwitch('lang', 'pt-BR'); // datas e números no formato brasileiro
let win, vez = 0;

/* ---------- dados do sistema: um arquivo, com uma cópia por dia ---------- */
const arq = () => path.join(app.getPath('userData'), 'dados.json'), copias = () => path.join(app.getPath('userData'), 'copias');
const lerJson = a => { const d = JSON.parse(fs.readFileSync(a, 'utf8')); if (!d || !Array.isArray(d.pedidos)) throw Error('formato'); return d };
const listaCopias = () => { try { return fs.readdirSync(copias()).filter(f => /^dados-\d{4}-\d\d-\d\d\.json$/.test(f)).sort() } catch { return [] } };
function lerDados() {
  if (!fs.existsSync(arq()) && !listaCopias().length) return { dados: null };
  try {
    const dados = lerJson(arq()), d = new Date(), nome = `dados-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    try { fs.mkdirSync(copias(), { recursive: true }); if (!listaCopias().includes(nome)) fs.copyFileSync(arq(), path.join(copias(), nome)); for (const f of listaCopias().slice(0, -14)) fs.unlinkSync(path.join(copias(), f)) } catch {}
    return { dados };
  } catch {
    try { fs.renameSync(arq(), arq() + '.com-problema-' + Date.now()) } catch {}
    for (const f of listaCopias().reverse()) try { const dados = lerJson(path.join(copias(), f)); gravar(JSON.stringify(dados)); return { dados, recuperado: true } } catch {}
    return { dados: null };
  }
}
// Grava em um arquivo ao lado e troca, para nunca ficar pela metade.
function gravar(t) {
  try { const d = JSON.parse(t); if (!Array.isArray(d.pedidos)) return false; const n = arq() + '.novo', f = fs.openSync(n, 'w'); try { fs.writeSync(f, t); fs.fsyncSync(f) } finally { fs.closeSync(f) } fs.renameSync(n, arq()); return true } catch (e) { console.error('gravar:', e.message); return false }
}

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

/* ---------- licença ---------- */
const arqLic = () => path.join(app.getPath('userData'), 'licenca.txt'), PUB = TESTE.CALC_CHAVE ? JSON.parse(TESTE.CALC_CHAVE) : undefined;
const checar = t => licenca.verificar(t, app.getPath('userData'), PUB);
let lic = { motivo: 'falta' };
function lerLicenca() { try { lic = checar(fs.readFileSync(arqLic(), 'utf8')) } catch { lic = { motivo: 'falta' } } return lic }
function ativar(t) { const l = checar(t); if (l.ok) { fs.writeFileSync(arqLic(), l.chave); lic = l; setTimeout(() => win?.webContents.reload(), 50) } return { ok: !!l.ok, motivo: l.motivo } }

// Chave curta da compra (PYL-XXXXX-XXXXX-XXXXX): o servidor confere e devolve a licença deste computador.
const SERVIDOR = TESTE.CALC_SERVIDOR || 'https://licenca.proyoulab.workers.dev'; // servidor de licenças (Cloudflare)
async function ativarTexto(t) {
  if (/PYL1\./.test(t.replace(/\s+/g, ''))) return ativar(t);
  const m = t.toUpperCase().match(/PYL[\s-]*((?:[2-9A-HJ-NP-Z][\s-]*){15})(?![0-9A-Z])/); if (!m) return { motivo: 'invalida' }; if (!SERVIDOR) return { motivo: 'servidor' };
  try {
    const r = await net.fetch(SERVIDOR + '/ativar', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ chave: 'PYL' + m[1].replace(/[\s-]/g, ''), codigo: licenca.maquina(app.getPath('userData')).codigo }), signal: AbortSignal.timeout(20000) });
    const j = await r.json(); return j.chave ? ativar(j.chave) : { motivo: String(j.erro || 'servidor') };
  } catch { return { motivo: 'rede' } }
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
  if (lic.atualiza && licenca.hoje() > lic.atualiza) return fase('fim', { ate: lic.atualiza });
  if ((!app.isPackaged && !TESTE.CALC_FEED) || ['procurando', 'baixando', 'pronta'].includes(estado.fase)) return;
  up.checkForUpdates().then(r => r?.downloadPromise).catch(() => {});
}

function abrir() {
  win = new BrowserWindow({ width: 1400, height: 900, minWidth: 420, minHeight: 560, show: false, title: 'ProYou Lab', icon: path.join(__dirname, 'icone.png'), backgroundColor: '#0a111b',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  // botão direito: copiar e colar
  win.webContents.on('context-menu', (_e, p) => { if (p.isEditable || p.selectionText) Menu.buildFromTemplate([{ role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar', enabled: p.isEditable }, { role: 'selectAll', label: 'Selecionar tudo' }]).popup() });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; app.quit() });
  win.loadFile('index.html');
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]) : null);
    lerLicenca();
    const minha = e => e.sender === win?.webContents, pode = e => minha(e) && lic.ok;
    ipcMain.handle('ler', (e, id) => pode(e) && /^\d{3,12}$/.test(id) ? ler(id, () => win?.webContents.send('verificar')) : null);
    // só devolve o que foi copiado se for link de modelo do MakerWorld
    ipcMain.handle('copiado', async e => { const t = minha(e) ? String(await clipboard.readText()).trim() : ''; return /^https:\/\/(www\.)?makerworld\.com\/\S*models\/\d+\S*$/.test(t) ? t : '' });
    ipcMain.handle('copiar', async (e, t) => { if (minha(e)) await clipboard.writeText(String(t)) });
    ipcMain.handle('inicio', e => !minha(e) ? null : !lic.ok ? { bloqueado: true, online: !!SERVIDOR, motivo: lic.motivo, ate: lic.ate, codigo: licenca.maquina(app.getPath('userData')).codigo, versao: app.getVersion(), estado } : { versao: app.getVersion(), licenca: { nome: lic.nome, ate: lic.ate, atualiza: lic.atualiza }, tarifas: tarifas(), estado, ...lerDados() });
    ipcMain.handle('ativar', (e, t) => minha(e) && typeof t === 'string' && t.length < 5000 ? ativarTexto(t) : { motivo: 'invalida' });
    // abre só WhatsApp e Instagram, no navegador da pessoa
    ipcMain.handle('contato', (e, q, v) => {
      if (!minha(e) || typeof v !== 'string') return;
      if (q === 'zap' && /^\d{8,15}$/.test(v)) shell.openExternal('https://wa.me/' + (v.length === 10 || v.length === 11 ? '55' + v : v));
      if (q === 'insta' && /^[a-z0-9._]{1,30}$/.test(v)) shell.openExternal('https://www.instagram.com/' + v + '/');
    });
    ipcMain.handle('gravar', (e, t) => pode(e) && typeof t === 'string' && gravar(t));
    ipcMain.handle('exportar', async (e, t) => {
      if (!minha(e)) return; const r = await dialog.showSaveDialog(win, { title: 'Salvar backup', defaultPath: path.join(app.getPath('documents'), `ProYou Lab ${new Date().toLocaleDateString('sv')}.json`), filters: [{ name: 'Backup', extensions: ['json'] }] });
      if (r.canceled || !r.filePath) return ''; try { fs.writeFileSync(r.filePath, String(t)); return 'ok' } catch { return 'erro' }
    });
    ipcMain.handle('importar', async e => {
      if (!minha(e)) return; const r = await dialog.showOpenDialog(win, { title: 'Escolha o backup', properties: ['openFile'], filters: [{ name: 'Backup', extensions: ['json'] }] });
      try { return r.canceled ? '' : fs.readFileSync(r.filePaths[0], 'utf8') } catch { return 'erro' }
    });
    ipcMain.handle('procurar', e => { if (minha(e)) { procurar(); buscarTarifas() } });
    ipcMain.handle('atualizar', e => { if (minha(e) && estado.fase === 'pronta') up.quitAndInstall(true, true) });
    abrir();
    win.webContents.once('did-finish-load', () => { procurar(); buscarTarifas() });
    setInterval(() => { if (lic.ok && lic.ate && !lerLicenca().ok) win?.webContents.reload() }, 3600e3);
    setInterval(() => { procurar(); buscarTarifas() }, 6 * 3600e3);
  });
}
