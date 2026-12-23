// Abre o aplicativo com um MakerWorld de mentira e confere o caminho principal e a atualização.
const http = require('http'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { _electron } = require('playwright-core');
const exe = Buffer.from('instalador de teste'), sha = crypto.createHash('sha512').update(exe).digest('base64');
const novas = JSON.parse(fs.readFileSync('tarifas.json')); novas.consulta = '2099-01-02'; novas.estados.PA.d[0][1] = 2;
const modelo = id => ({ id, title: 'Suporte', license: 'BY', defaultInstanceId: 1, instances: [{ id: 1, title: '0.2mm', extention: { modelInfo: { compatibility: { devProductName: 'A1' }, plates: [{ index: 1, prediction: 5808, weight: 52, filaments: [{ type: 'PLA', color: '#ff8800', usedG: '52' }] }] } } }] });
const srv = http.createServer((q, r) => {
  const m = q.url.match(/design\/(\d+)$/), json = x => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)) };
  if (m) return m[1] === '404404' ? (r.statusCode = 404, r.end()) : json(modelo(+m[1]));
  if (q.url.startsWith('/tarifas')) return setTimeout(() => json(novas), 4000);
  if (/^\/feed\/latest(-linux)?\.yml/.test(q.url)) return r.end(`version: 9.9.9\nfiles:\n  - url: i.exe\n    sha512: ${sha}\n    size: ${exe.length}\npath: i.exe\nsha512: ${sha}\nreleaseDate: '2099-01-01T00:00:00.000Z'\n`);
  if (q.url.startsWith('/feed/i.exe')) return r.end(exe);
  if (q.url.startsWith('/feed')) return r.statusCode = 404, r.end();
  r.setHeader('content-type', 'text/html'); r.end('<h1>pagina</h1>');
}).listen(0, async () => {
  const u = 'http://localhost:' + srv.address().port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calc-')); let a;
  const feed = path.join(dir, 'feed.yml'); fs.writeFileSync(feed, `provider: generic\nurl: ${u}/feed\nupdaterCacheDirName: calc-teste\n`);
  try {
    a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--user-data-dir=' + dir, '.'], env: { ...process.env, CALC_TESTE: u, CALC_TARIFAS: u + '/tarifas.json', CALC_FEED: feed } });
    const p = await a.firstWindow(), erros = []; a.process().stderr.on('data', d => /atualiza/.test(d) && console.error(String(d))); p.on('pageerror', e => erros.push(e.message));
    const calcular = async l => { await p.fill('#link', l); await p.click('#ir'); await p.waitForFunction(() => !document.getElementById('ir').disabled); return p.innerText('#total') };
    await p.waitForFunction(() => document.getElementById('versao').textContent);
    assert.match(await calcular('https://makerworld.com/pt/models/1723186-x#profileId-1'), /6,84/);
    await calcular('https://makerworld.com/en/models/404404'); assert.match(await p.innerText('#msg'), /não existe mais/);
    await p.waitForSelector('#nova:not([hidden])', { timeout: 20000 }); assert.match(await p.innerText('#novaTxt'), /9\.9\.9/);
    await p.waitForFunction(() => document.getElementById('consulta').textContent === '02/01/2099', null, { timeout: 15000 });
    assert.match(await p.innerText('#partes'), /R\$\s2,63/); // tarifa nova já entrou na conta
    if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
    assert.deepEqual(erros, []); console.log('Tudo certo.');
  } catch (e) { console.error(e); process.exitCode = 1 } finally { await a?.close(); process.exit() }
});
