// Abre o aplicativo com um MakerWorld de mentira e confere o caminho principal e a atualização.
const http = require('http'), assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto');
const { _electron } = require('playwright-core');
const exe = Buffer.from('instalador de teste'), sha = crypto.createHash('sha512').update(exe).digest('base64');
const novas = JSON.parse(fs.readFileSync('tarifas.json')); novas.consulta = '2099-01-02'; novas.estados.PA.d[0][1] = 2;
const modelo = id => ({ id, title: 'Suporte', license: 'BY', defaultInstanceId: 1, instances: [{ id: 1, title: '0.2mm', extention: { modelInfo: { compatibility: { devProductName: 'A1' }, plates: [{ index: 1, prediction: 5808, weight: 52, filaments: [{ type: 'PLA', color: '#ff8800', usedG: '52' }] }] } } }] });
let liberar; const liberado = new Promise(r => liberar = r);
let assina;
const srv = http.createServer((q, r) => {
  const m = q.url.match(/design\/(\d+)$/), json = x => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify(x)) };
  if (m) return m[1] === '404404' ? (r.statusCode = 404, r.end()) : json(modelo(+m[1]));
  if (q.url === '/ativar') { let b = ''; q.on('data', d => b += d).on('end', () => { const j = JSON.parse(b); j.email === 'ana@a.com' ? json({ chave: assina({ n: 'Ana', c: j.codigo }) }) : (r.statusCode = 404, json({ erro: 'nao_achei' })) }); return }
  if (q.url.startsWith('/tarifas')) return void liberado.then(() => json(novas)); // só responde quando o teste mandar
  if (/^\/feed\/latest(-linux)?\.yml/.test(q.url)) return r.end(`version: 9.9.9\nfiles:\n  - url: i.exe\n    sha512: ${sha}\n    size: ${exe.length}\npath: i.exe\nsha512: ${sha}\nreleaseDate: '2099-01-01T00:00:00.000Z'\n`);
  if (q.url.startsWith('/feed/i.exe')) return r.end(exe);
  if (q.url.startsWith('/feed')) return r.statusCode = 404, r.end();
  r.setHeader('content-type', 'text/html'); r.end('<h1>pagina</h1>');
}).listen(0, async () => {
  const u = 'http://localhost:' + srv.address().port, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'calc-')); let a;
  // chave de teste: o programa instalado só aceita a chave pública verdadeira
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' }), chave = d => { const t = 'PYL1.' + Buffer.from(JSON.stringify(d)).toString('base64url'); return t + '.' + crypto.sign('sha256', Buffer.from(t), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url') };
  assina = chave;
  const feed = path.join(dir, 'feed.yml'); fs.writeFileSync(feed, `provider: generic\nurl: ${u}/feed\nupdaterCacheDirName: calc-teste\n`);
  try {
    a = await _electron.launch({ executablePath: require('electron'), args: ['--no-sandbox', '--user-data-dir=' + dir, '.'], env: { ...process.env, CALC_TESTE: u, CALC_TARIFAS: u + '/tarifas.json', CALC_FEED: feed, CALC_SERVIDOR: u, CALC_CHAVE: JSON.stringify(publicKey.export({ format: 'jwk' })) } });
    const p = await a.firstWindow(), erros = []; a.process().stderr.on('data', d => /atualiza/.test(d) && console.error(String(d))); p.on('pageerror', e => erros.push(e.message));
    // sem licença não abre; chave de outro computador, vencida ou adulterada não serve
    await p.waitForSelector('#ativacao:not([hidden])'); assert.equal(await p.isVisible('#menu'), false); assert.ok(!await p.evaluate(() => app3d.gravar('{"pedidos":[]}')));
    const cod = await p.innerText('#aCod'), boa = chave({ n: 'Teste', c: cod, u: '2099-01-01' }); assert.match(cod, /^[2-9A-Z]{5}-[2-9A-Z]{5}$/);
    // ativação pelo e-mail: erro do servidor aparece explicado
    await p.fill('#aEmail', 'nada@x.com'); await p.click('#aIr'); await p.waitForFunction(() => /Não achei/.test(document.getElementById('aErro').textContent)); await p.click('#aOutro');
    const tenta = async (t, re) => { await p.fill('#aChave', t); await p.click('#aIr'); await p.waitForFunction(r => new RegExp(r).test(document.getElementById('aErro').textContent), re) };
    await tenta('qualquer coisa', 'não reconhecida'); await tenta(chave({ n: 'X', c: 'AAAAA-AAAAA' }), 'outro computador'); await tenta(chave({ n: 'X', c: cod, v: '2020-01-01' }), 'venceu');
    await tenta(boa.replace('PYL1.', 'PYL1.' + 'A'), 'não reconhecida');
    await p.fill('#aChave', 'Olá! Sua chave:\n\n' + boa.replace(/(.{60})/g, '$1\n') + '\n\nEla vale para este computador.'); await p.click('#aIr'); await p.waitForSelector('#painel:not([hidden]) .num');
    const calcular = async l => { await p.click('[data-aba=calc]'); await p.click('[data-modo=link]'); await p.fill('#link', l); await p.click('#ir'); await p.waitForFunction(() => !document.getElementById('ir').disabled); return p.innerText('#total') };
    await p.waitForFunction(() => document.getElementById('versao').textContent);
    assert.match(await calcular('https://makerworld.com/pt/models/1723186-x#profileId-1'), /6,84/);
    const grava = async () => { await p.waitForTimeout(60); await p.evaluate('guardar()'); return JSON.parse(fs.readFileSync(path.join(dir, 'dados.json'))) }; // espera terminar de gravar
    // filamento cadastrado muda o preço do cálculo
    await p.click('[data-aba=filamentos]'); await p.click('[data-novo-fil]');
    await p.fill('#fMarca', 'Voolt3D'); await p.fill('#fCor', 'Laranja <b>'); await p.fill('#fHex', '#ff8800'); await p.fill('#fPreco', '200'); await p.fill('#fResta', '300'); await p.click('#fFil .pri');
    await p.click('[data-aba=calc]'); assert.match(await p.innerText('#partes'), /R\$\s10,40/);
    // pedido a partir do cálculo
    await p.click('#pedir'); assert.equal(await p.inputValue('#pProduto'), 'Suporte'); await p.fill('#pCliente', 'Ana'); await p.fill('#pQtd', '2'); await p.click('#fPedido .pri');
    await p.click('[data-aba=pedidos]'); assert.equal((await grava()).filamentos[0].resta, 300);
    await p.click('[data-vai=fazendo]'); assert.equal(Math.round((await grava()).filamentos[0].resta), 196);
    await p.click('[data-vai=pronto]'); await p.click('[data-vai=entregue]'); assert.equal(Math.round((await grava()).filamentos[0].resta), 196);
    await p.selectOption('#pVer', 'lista'); await p.selectOption('[data-st]', 'novo'); assert.equal((await grava()).filamentos[0].resta, 300);
    await p.selectOption('#pVer', 'quadro'); await p.dragAndDrop('.ped', '[data-col=fazendo]'); assert.equal((await grava()).pedidos[0].status, 'fazendo');
    await p.click('[data-aba=painel]'); assert.deepEqual(await p.$$eval('.num', l => l.map(x => x.textContent)), ['1', '1', '1', '0']);
    // cliente entra na lista só quando o pedido está entregue e pago
    await p.click('[data-aba=pedidos]'); assert.equal((await grava()).clientes.length, 0);
    await p.click('.abre'); await p.fill('#pContato', '(94) 99123-4567'); await p.click('#fPedido .pri');
    await p.click('[data-vai=pronto]'); await p.click('[data-vai=entregue]'); assert.equal((await grava()).clientes.length, 0);
    await p.click('[data-pagou]'); assert.equal((await grava()).clientes[0].telefone, '(94) 99123-4567');
    // o mesmo telefone escrito de outro jeito não duplica; Instagram completa; outra pessoa vira outro cliente
    const pedido = async (nome, contato) => { await p.click('[data-novo-pedido]:visible'); await p.fill('#pCliente', nome); await p.press('#pCliente', 'Tab'); await p.waitForTimeout(80); await p.keyboard.type(contato); await p.fill('#pProduto', 'Vaso'); await p.fill('#pValor', '30'); await p.selectOption('#pStatus', 'entregue'); await p.check('#pPago'); await p.click('#fPedido .pri') };
    await pedido('Ana S.', '+55 94 99123 4567'); await pedido('ana', '@ana.lab'); await pedido('Ana', '94 98888-0000'); await pedido('Bia <i>', 'https://instagram.com/Bia_3D/');
    assert.deepEqual((await grava()).clientes.map(c => [c.nome, c.telefone, c.instagram]), [['Ana', '(94) 99123-4567', '@ana.lab'], ['Ana', '94 98888-0000', ''], ['Bia <i>', '', '@bia_3d']]);
    await p.click('[data-aba=clientes]'); assert.match(await p.innerText('#cResumo'), /3 clientes\. 1 já/); await p.fill('#cBusca', '99123'); assert.equal(await p.locator('#cLista tbody tr').count(), 1);
    await p.click('[data-cli]'); assert.equal(await p.locator('#cHist p').count(), 3); await p.click('#cApagar'); await p.click('#sOk'); assert.equal((await grava()).clientes.length, 2);
    await p.click('[data-aba=calc]'); await p.selectOption('[data-uso]', '');
    // dados digitados: metros viram gramas, e o cálculo do link continua lá quando volta
    await p.click('[data-modo=dados]'); await p.fill('#mNome', 'Vaso'); await p.fill('#mH', '1'); await p.fill('#mMin', '30'); await p.fill('[data-k=m]', '10');
    assert.equal(await p.inputValue('[data-k=g]'), '29.83'); assert.match(await p.innerText('#partes'), /R\$\s2,98/); assert.match(await p.innerText('#fatos'), /29,8 g de filamento \(10 m\), 1 h 30 min/);
    await p.fill('[data-k=g]', '100'); assert.equal(await p.inputValue('[data-k=m]'), '33.53'); assert.match(await p.innerText('#partes'), /R\$\s10,00/);
    await p.selectOption('[data-k=q]', { index: 0 }); assert.match(await p.innerText('#partes'), /R\$\s20,00/);
    await p.click('#mMais'); await p.fill('.fio3:nth-child(2) [data-k=g]', '50'); assert.match(await p.innerText('#partes'), /R\$\s25,00/);
    await p.click('#salvar'); await p.click('#pedir'); assert.equal(await p.inputValue('#pProduto'), 'Vaso'); await p.click('#dPedido [data-fecha]');
    await p.click('[data-modo=link]'); assert.equal(await p.innerText('#nome'), 'Suporte');
    await p.click('[data-aba=hist]'); await p.click('[data-abrir="0"]'); assert.equal(await p.inputValue('#mMin'), '30'); assert.match(await p.innerText('#partes'), /R\$\s25,00/);
    await calcular('https://makerworld.com/pt/models/1723186-x#profileId-1');
    await calcular('https://makerworld.com/en/models/404404'); assert.match(await p.innerText('#msg'), /não existe mais/);
    await p.waitForSelector('#nova:not([hidden])', { timeout: 20000 }); assert.match(await p.innerText('#novaTxt'), /9\.9\.9/);
    liberar();
    await p.waitForFunction(() => document.getElementById('consulta').textContent === '02/01/2099', null, { timeout: 15000 });
    assert.match(await p.innerText('#partes'), /R\$\s2,63/); // tarifa nova já entrou na conta
    if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
    assert.deepEqual(erros, []); console.log('Tudo certo.');
  } catch (e) { console.error(e); process.exitCode = 1 } finally { await a?.close(); process.exit() }
});
