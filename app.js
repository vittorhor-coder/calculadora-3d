// Calculadora, energia, ajustes e abertura do programa.
let C = null, escolha = {}, M = null, perfil = null, off = new Set(), linkAtual = '', R = null, vez = 0;
const PARTES = [['filamento', 'Filamento', '#4d97d8'], ['energia', 'Energia', '#c98f1f'], ['desgaste', 'Desgaste da impressora', '#8f78d8'], ['falhas', 'Reserva para falhas', '#1f9a94'], ['trabalho', 'Seu trabalho', '#d9694a'], ['extras', 'Embalagem e extras', '#6f7fe0']];
const msg = t => { $('msg').textContent = t };

/* ---------- leitura do link ---------- */
function abrirLink(t) {
  const id = t.match(/models\/(\d+)/)?.[1] || t.trim().match(/^\d{3,}$/)?.[0];
  return id && { id, perfil: t.match(/profileId[-=](\d+)/i)?.[1] };
}
async function buscar(texto) {
  aba('calc'); trocaModo('link');
  const l = abrirLink(texto), n = ++vez, vale = () => n === vez;
  if (!l) return msg('Esse link não parece ser de um modelo. Ele precisa ter "makerworld.com/…/models/" e um número.');
  $('ir').disabled = true; msg('Lendo o modelo no MakerWorld…');
  try {
    const r = await app3d.ler(l.id);
    if (!vale()) return;
    if (r?.rede) return msg('Não consegui conectar ao MakerWorld. Confira sua internet e tente de novo.');
    if (r?.barrado) { manual(''); return avisar('O MakerWorld não deixou ler esse link pelo site. Digite aqui o tempo e as gramas do modelo.') }
    if (!r || r.nada) return msg(r ? 'Esse modelo não existe mais ou é privado.' : 'Não consegui ler o MakerWorld agora. Tente de novo ou use "Digitar os dados".');
    const m = lerModelo(r.d);
    if (!m.perfis.length) { manual(m.nome); return avisar('Esse modelo não tem perfil de impressão. Fatie a peça e digite os dados aqui.') }
    M = m; linkAtual = texto.trim();
    perfil = m.perfis.find(p => String(p.id) === l.perfil) || m.perfis.find(p => p.id === m.padrao) || m.perfis[0];
    off.clear(); escolha = {}; $('pecas').value = $('vezes').value = 1; telaModelo(); msg('Pronto. Peso e tempo vieram do perfil do MakerWorld.');
  } catch (e) { console.error(e); msg('Algo deu errado ao ler esse modelo. Tente de novo.') } finally { if (vale()) $('ir').disabled = false }
}

/* ---------- dados digitados ---------- */
const fil_ = id => D.filamentos.find(f => f.id === id);
let modo = 'link', guardado = null, F = [];
const novoFio = () => ({ q: 'm:PLA', g: '', m: '' });
const tipoDe = q => q.startsWith('f:') ? fil(q.slice(2))?.material || 'PLA' : q.slice(2);
function trocaModo(n) {
  if (n === modo) return; modo = n; vez++; $('ir').disabled = false;
  if (n === 'dados') { guardado = { M, perfil, linkAtual, msg: $('msg').textContent }; M = { manual: true, nome: 'Minha peça', perfis: [] }; linkAtual = ''; if (!F.length) F = [novoFio()] }
  else { M = guardado?.M || null; perfil = guardado?.perfil || null; linkAtual = guardado?.linkAtual || ''; if (/^Lendo/.test($('msg').textContent)) msg('Cole o link do modelo e o resto é automático.') }
  document.querySelectorAll('[data-modo]').forEach(b => { b.classList.toggle('on', b.dataset.modo === n); b.setAttribute('aria-pressed', b.dataset.modo === n) });
  $('f').hidden = n !== 'link'; $('bManual').hidden = n !== 'dados'; if (n === 'dados') telaFios();
  if (M) telaModelo(); else { $('vazio').hidden = false; $('modelo').hidden = true; conta() }
}
function telaFios() {
  const op = q => D.filamentos.map(f => ['f:' + f.id, `${nomeFil(f)}, ${brl(porKg(f))} por kg`]).concat(Object.keys(C.mats).map(m => ['m:' + m, `${m}, preço médio de ${brl(num(C.mats[m]))} por kg`])).map(([v, t]) => `<option value="${esc(v)}" ${v === q ? 'selected' : ''}>${esc(t)}</option>`).join('');
  for (const f of F) if (f.q.startsWith('f:') && !fil(f.q.slice(2))) f.q = 'm:PLA';
  $('mFil').innerHTML = F.map((f, i) => `<div class="fio3" data-i="${i}"><label>Filamento<select data-k="q">${op(f.q)}</select></label><label>Gramas<input type="number" data-k="g" min="0" step="any" value="${f.g}" placeholder="0"></label><label>Comprimento (metros)<input type="number" data-k="m" min="0" step="any" value="${f.m}" placeholder="0"></label>${F.length > 1 ? `<button type="button" class="lk" data-tirafio="${i}">Tirar</button>` : ''}</div>`).join('');
}
function manual(nome, dados) {
  trocaModo('dados'); $('mNome').value = nome || ''; $('mH').value = dados?.h ?? ''; $('mMin').value = dados?.min ?? ''; F = dados?.F ? structuredClone(dados.F) : [novoFio()];
  $('pecas').value = dados?.pecas || 1; $('vezes').value = dados?.vezes || 1; telaFios(); nomeia();
}
function nomeia() { M.nome = $('mNome').value.trim() || 'Minha peça'; telaModelo() }

/* ---------- tela de cálculo ---------- */
function telaModelo() {
  $('vazio').hidden = true; $('modelo').hidden = false; $('nome').textContent = M.nome;
  $('foto').hidden = !/^https:/.test(M.foto || ''); if (!$('foto').hidden) $('foto').src = M.foto;
  $('lPerfil').hidden = $('placas').hidden = $('bUsos').hidden = !!M.manual;
  const nc = /standard digital|(^|[-\s])NC|non.?commercial/i.test(M.licenca || '');
  $('lic').hidden = !nc; $('lic').textContent = nc ? `Atenção para venda: a licença deste modelo (${M.licenca}) não permite vender a peça impressa sem autorização do criador.` : '';
  $('perfil').innerHTML = M.perfis.map(p => `<option value="${esc(p.id)}">${esc(p.nome)}, ${dec(p.placas.reduce((a, x) => a + x.g, 0))} g, ${tempo(p.placas.reduce((a, x) => a + x.s, 0))}</option>`).join('');
  if (perfil && !M.manual) $('perfil').value = perfil.id;
  telaPlacas();
}
function telaPlacas() {
  $('placas').innerHTML = M.manual ? '' : perfil.placas.map((p, i) => `<label class="pl"><input type="checkbox" data-i="${i}" ${off.has(i) ? '' : 'checked'}><span>${esc(p.nome)} <span>${p.fil.map(f => `<i class="cor" style="background:${cor(f.cor)}"></i>${esc(f.tipo)}`).join(' ')}</span></span><b>${dec(p.g)} g</b><b>${tempo(p.s)}</b></label>`).join('');
  conta();
}
function conta() {
  // aviso de compatibilidade
  const ok = !M || M.manual || !perfil.imps.length || perfil.imps.includes(C.imp);
  $('compat').hidden = ok; if (!ok) $('compat').textContent = `Este perfil não lista a ${C.imp}. Peso e tempo podem mudar um pouco na sua impressora.`;
  let fil = [], h = 0;
  if (M?.manual) { fil = F.filter(f => num(f.g)).map(f => { const x = f.q.startsWith('f:') && fil_(f.q.slice(2)); return { tipo: tipoDe(f.q), g: num(f.g), id: x ? x.id : '', preco: x ? porKg(x) : num(C.mats[tipoDe(f.q)]) } }); h = num($('mH').value) + num($('mMin').value) / 60 }
  else if (M) perfil.placas.forEach((p, i) => { if (!off.has(i)) { fil.push(...p.fil); h += p.s / 3600 } });
  if (!M?.manual) fil = usos(fil);
  R = calcular(C, fil, h, $('pecas').value, $('vezes').value);
  if (!M) R = { ...R, custo: 0, venda: 0, lucro: 0, p: {} };
  R.uso = Object.values(fil.filter(f => f.id).reduce((o, f) => { (o[f.id] ||= { id: f.id, g: 0 }).g += f.g / R.pecas; return o }, {})); R.h = h / R.pecas;
  const g = Object.values(R.g).reduce((a, b) => a + b, 0);
  $('total').textContent = brl(R.custo);
  $('sub').textContent = !M ? 'Cole um link para começar' : R.n > 1 ? `${R.n} peças custam ${brl(R.custo * R.n)}` : `${dec(g)} g em ${tempo(h * 3600)}`;
  const metros = fil.reduce((s, f) => s + f.g / gPorMetro(base(f.tipo, C.mats)), 0);
  if (M) $('fatos').textContent = `${dec(g)} g de filamento (${dec(metros)} m), ${tempo(h * 3600)} na ${C.imp}`;
  const desc = { filamento: fil.map(f => `${dec(f.g)} g de ${f.tipo} a ${brl(f.preco)}/kg`).join(', '), energia: `${dec(R.kwh, 3)} kWh (${dec(R.w, 0)} W${R.est ? ', estimado' : ''}) a ${brl(precoKwh(C))}`, desgaste: `${brl(num(C.impPreco) / Math.max(1, num(C.impVida)) + num(C.manut))} por hora`, falhas: `${dec(num(C.falha))}% do custo de impressão` };
  if (M && (R.pecas > 1)) for (const k of ['filamento', 'energia']) desc[k] += `, dividido por ${R.pecas}`;
  const vis = PARTES.filter(([k]) => R.p[k] > 0);
  $('partes').innerHTML = vis.map(([k, n, c]) => `<li><i style="background:${c}"></i><span>${n}</span><b>${brl(R.p[k])}</b>${desc[k] ? `<small>${esc(desc[k])}</small>` : ''}</li>`).join('');
  rolo(vis); $('venda').textContent = brl(R.venda);
  $('lucroTxt').textContent = M ? `Sobra ${brl(R.lucro)} por peça` : '';
  $('pedir').disabled = $('copiar').disabled = $('salvar').disabled = !M || !R.custo;
}
// Junta o que a impressão pede por material e cor e liga cada um a um filamento da estante.
const rgb = h => [1, 3, 5].map(i => parseInt(cor(h).padEnd(7, '0').slice(i, i + 2), 16) || 0), longe = (a, b) => rgb(a).reduce((s, v, i) => s + (v - rgb(b)[i]) ** 2, 0);
function usos(lista) {
  const j = {}; for (const f of lista) { const t = base(f.tipo, C.mats), k = t + '|' + (f.cor || ''); (j[k] ||= { k, tipo: t, cor: f.cor, g: 0 }).g += f.g }
  const l = Object.values(j).map(f => {
    const op = D.filamentos.filter(x => x.material === f.tipo).sort((a, b) => f.cor ? longe(a.hex, f.cor) - longe(b.hex, f.cor) : b.resta - a.resta);
    let id = escolha[f.k] ?? op[0]?.id ?? ''; if (id && !fil(id)) id = '';
    return { ...f, op, id, preco: id ? porKg(fil(id)) : num(C.mats[f.tipo]) };
  });
  $('usos').innerHTML = l.map(f => { const x = fil(f.id), q = f.g * Math.max(1, num($('vezes').value)); return `<div class="us"><span><i class="cor" style="background:${cor(f.cor)}"></i>${esc(f.tipo)}, ${dec(f.g)} g</span><select data-uso="${esc(f.k)}" aria-label="Filamento para ${esc(f.tipo)}"><option value="">Preço médio, ${brl(num(C.mats[f.tipo]))} por kg</option>${f.op.map(o => `<option value="${esc(o.id)}" ${o.id === f.id ? 'selected' : ''}>${esc(o.cor)}, ${esc(o.marca)}, ${brl(porKg(o))} por kg</option>`).join('')}</select>${x && x.resta < q ? `<small>Só tem ${dec(x.resta, 0)} g deste filamento.</small>` : ''}</div>` }).join('');
  return l;
}
// Carretel: cada fatia do filamento enrolado é uma parte do custo.
function rolo(vis) {
  const L = 2 * Math.PI * 72; let a = 0;
  const arcos = vis.map(([k, , c]) => { const t = R.p[k] / R.custo * L, s = `<circle cx="120" cy="120" r="72" fill="none" stroke="${c}" stroke-width="52" stroke-dasharray="${t} ${L - t}" stroke-dashoffset="${-a}" transform="rotate(-90 120 120)"/>`; a += t; return s }).join('');
  const voltas = [52, 60, 68, 76, 84, 92].map(r => `<circle cx="120" cy="120" r="${r}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1.6"/>`).join('');
  $('rolo').innerHTML = `<circle cx="120" cy="120" r="118" fill="#3b536c"/><circle cx="120" cy="120" r="113" fill="#22354a"/><circle cx="120" cy="120" r="72" fill="none" stroke="#1d2f42" stroke-width="52"/>${arcos}${voltas}<circle cx="120" cy="120" r="46" fill="#3b536c"/><circle cx="120" cy="120" r="42" fill="#2a4056"/><circle cx="120" cy="120" r="24" fill="#4a657f"/><circle cx="120" cy="120" r="20.5" fill="#0d1723"/>`;
}

/* ---------- energia ---------- */
function telaEnergia() {
  const e = ESTADOS[C.uf]; if (!e.d[C.dist]) C.dist = 0; const d = e.d[C.dist];
  $('uf').value = C.uf; $('band').value = C.band; $('usaConta').checked = C.usaConta; $('lConta').hidden = !C.usaConta;
  $('dist').innerHTML = e.d.map((x, i) => `<option value="${i}">${x[0]}${x[2] ? ', ' + x[2] : ''}</option>`).join(''); $('dist').value = C.dist;
  $('uf').disabled = $('dist').disabled = $('band').disabled = C.usaConta;
  const k = precoKwh(C), b = BANDEIRAS[C.band][1]; $('kwh').textContent = brl(k);
  $('kwhSub').textContent = C.usaConta ? 'Valor informado por você' : `${d[0]}, ${e.nome}`;
  $('kwhPartes').innerHTML = (C.usaConta ? [] : [['Tarifa da distribuidora', d[1]], ['Bandeira', b], ['Impostos', k - d[1] - b]]).concat([[`Uma hora de ${C.imp} em PLA`, k * consumo(C, ['PLA']).w / 1000]]).map(([n, v]) => `<li><span>${n}</span><b>${brl(v)}</b></li>`).join('');
  $('tab').innerHTML = Object.entries(ESTADOS).sort((a, b) => a[1].nome.localeCompare(b[1].nome)).flatMap(([u, x]) => x.d.map((y, i) => `<tr tabindex="0" data-u="${u}" data-i="${i}" class="${!C.usaConta && u === C.uf && i === C.dist ? 'sel' : ''}"><td>${x.nome}</td><td>${y[0]}${y[2] ? `<small>${y[2]}</small>` : ''}</td><td class="n">R$ ${y[1].toFixed(3).replace('.', ',')}</td><td class="n">${dec(x.icms)}%</td><td class="n">R$ ${comImposto(y[1] + b, x.icms).toFixed(3).replace('.', ',')}</td></tr>`)).join('');
}
/* ---------- custos e salvos ---------- */
function telaConfig() {
  $('mats').innerHTML = Object.entries(C.mats).map(([m, v]) => `<label>${m} (R$)<input type="number" data-m="${m}" min="0" step="any" value="${v}"></label>`).join('');
  document.querySelectorAll('[data-c]').forEach(i => i.value = C[i.dataset.c]); $('imp').value = C.imp;
}
function telaSalvos() {
  const h = D.salvos;
  $('lista').innerHTML = h.length ? h.map((x, i) => `<div class="sv"><div>${esc(x.nome)}<small>${new Date(x.t).toLocaleDateString('pt-BR')}, ${x.n} ${x.n > 1 ? 'peças' : 'peça'}, custo ${brl(x.custo)} cada</small></div><b>${brl(x.venda)}</b><div class="acoes">${x.link || x.dados ? `<button data-abrir="${i}">Abrir</button>` : ''}<button data-apagar="${i}">Apagar</button></div></div>`).join('') : '<p class="nota">Nada salvo ainda. Depois de calcular uma peça, clique em Salvar.</p>';
}
function mudou() { guardar(); telaEnergia(); conta() }
const ABAS = [['painel', 'Painel', '<path d="M3 3h8v8H3zM13 3h8v5h-8zM13 11h8v10h-8zM3 14h8v7H3z"/>'], ['pedidos', 'Pedidos', '<path d="M6 4h12v17H6zM9 2h6v4H9zM9 11h6M9 15h4"/>'], ['clientes', 'Clientes', '<circle cx="9" cy="8" r="3.500"/><path d="M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 5a3.500 3.500 0 0 1 0 6.500M18 14.500c2.200.8 3.500 2.700 3.500 5.500"/>'], ['calc', 'Calcular', '<path d="M5 2h14v20H5zM8 6h8v3H8zM8.5 13h.1M12 13h.1M15.5 13h.1M8.5 17h.1M12 17h.1M15.5 17h.1"/>'], ['filamentos', 'Filamentos', '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="1.5"/>'], ['hist', 'Salvos', '<path d="M6 3h12v18l-6-4-6 4z"/>'], ['energia', 'Energia', '<path d="M13 2 5 14h6l-1 8 9-13h-7z"/>'], ['config', 'Ajustes', '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>']];
$('menu').insertAdjacentHTML('beforeend', ABAS.map(([k, n, s]) => `<button data-aba="${k}"><svg viewBox="0 0 24 24" aria-hidden="true">${s}</svg>${n}</button>`).join('') + '<button id="mais" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>Mais</button>');
let atual = 'painel';
function desenha() { ({ painel: telaPainel, pedidos: telaPedidos, clientes: telaClientes, filamentos: telaFilamentos, hist: telaSalvos, calc: () => { if (modo === 'dados') telaFios(); conta() } })[atual]?.() }
const telas = desenha;
function aba(n) { if (atual !== n) $('corpo').scrollTop = 0; atual = n; document.querySelectorAll('main>section').forEach(s => s.hidden = s.id !== n); document.querySelectorAll('#menu button').forEach(b => { b.classList.toggle('on', b.dataset.aba === n); b.dataset.aba === n ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current') }); $('mais').classList.toggle('on', ['filamentos', 'hist', 'energia', 'config'].includes(n)); desenha() }

/* ---------- eventos ---------- */
const abreMais = v => { $('menu').classList.toggle('tudo', v); $('mais').setAttribute('aria-expanded', v) };
$('menu').onclick = e => { const b = e.target.closest('[data-aba]'); if (b) aba(b.dataset.aba); abreMais(!b && !!e.target.closest('#mais') && !$('menu').classList.contains('tudo')) };
$('f').onsubmit = e => { e.preventDefault(); buscar($('link').value) };
$('link').onpaste = () => setTimeout(() => abrirLink($('link').value) && buscar($('link').value));
document.querySelector('.modos').onclick = e => e.target.dataset.modo && trocaModo(e.target.dataset.modo);
$('mNome').oninput = nomeia; $('mH').oninput = $('mMin').oninput = conta;
$('mFil').oninput = e => {
  const k = e.target.dataset.k, l = e.target.closest('.fio3'), f = F[l.dataset.i], par = x => l.querySelector(`[data-k=${x}]`); f[k] = e.target.value;
  const gm = gPorMetro(tipoDe(f.q)), ar = v => Math.round(v * 100) / 100;
  if (k === 'm') { f.g = f.m === '' ? '' : ar(num(f.m) * gm); par('g').value = f.g } else { f.m = f.g === '' ? '' : ar(num(f.g) / gm); par('m').value = f.m }
  conta();
};
$('mMais').onclick = () => { F.push(novoFio()); telaFios(); conta() };
$('mFil').onclick = e => { const i = e.target.dataset.tirafio; if (i !== undefined) { F.splice(i, 1); telaFios(); conta() } };
$('perfil').onchange = e => { perfil = M.perfis.find(p => String(p.id) === e.target.value); off.clear(); telaPlacas() };
$('placas').onchange = e => { const i = +e.target.dataset.i; e.target.checked ? off.delete(i) : off.add(i); conta() };
$('usos').onchange = e => { escolha[e.target.dataset.uso] = e.target.value; conta() };
$('pedir').onclick = () => abrirPedido({ produto: M.nome, qtd: R.n, valor: Math.round(R.venda * 100) / 100, custo: Math.round(R.custo * 100) / 100, uso: R.uso, h: R.h, link: linkAtual });
for (const i of ['pecas', 'vezes']) $(i).oninput = conta;
$('uf').onchange = e => { C.uf = e.target.value; C.dist = 0; mudou() };
$('dist').onchange = e => { C.dist = +e.target.value; mudou() };
$('band').onchange = e => { C.band = e.target.value; mudou() };
$('usaConta').onchange = e => { C.usaConta = e.target.checked; mudou() };
const linha = e => { const r = e.target.closest('tr'); if (r) { Object.assign(C, { uf: r.dataset.u, dist: +r.dataset.i, usaConta: false }); mudou() } };
$('tab').onclick = linha; $('tab').onkeydown = e => e.key === 'Enter' && linha(e);
$('imp').onchange = e => { C.imp = e.target.value; C.watts = ''; if (IMPRESSORAS[C.imp].preco) C.impPreco = IMPRESSORAS[C.imp].preco; telaConfig(); mudou() };
document.addEventListener('input', e => { const d = e.target.dataset; if (d.c) { C[d.c] = e.target.value === '' ? '' : +e.target.value; mudou() } else if (d.m) { C.mats[d.m] = +e.target.value; mudou() } });
$('reset').onclick = async () => { if (await confirmar('Voltar aos valores iniciais?', 'Muda custos, impressora e região. Seus pedidos e filamentos continuam.', 'Voltar')) { C = D.cfg = structuredClone(PADRAO); telaConfig(); mudou() } };
$('exportar').onclick = async () => { const r = await app3d.exportar(JSON.stringify(D, null, 1)); if (r) avisar(r === 'ok' ? 'Backup salvo.' : 'Não consegui salvar o backup.') };
$('importar').onclick = async () => {
  const t = await app3d.importar(); if (!t) return; let d; try { d = JSON.parse(t) } catch {}
  if (!Array.isArray(d?.pedidos) || !Array.isArray(d?.filamentos)) return avisar('Esse arquivo não é um backup do ProYou Lab.');
  d = arrumar(d); if (!await confirmar('Restaurar este backup?', `Ele tem ${plural(d.pedidos.length, 'pedido', 'pedidos')} e ${plural(d.filamentos.length, 'filamento', 'filamentos')}, e substitui tudo que está no programa agora.`, 'Restaurar')) return;
  D = d; abreClientes(); C = D.cfg; escolha = {}; if (await guardar()) avisar('Backup restaurado.'); telaConfig(); telaEnergia(); conta();
};
$('copiar').onclick = async e => {
  const t = `Orçamento: ${M.nome}\n${R.n} ${R.n > 1 ? 'peças' : 'peça'} a ${brl(R.venda)}${R.n > 1 ? ' cada\nTotal: ' + brl(R.venda * R.n) : ''}`;
  try { await app3d.copiar(t); e.target.textContent = 'Copiado' } catch { e.target.textContent = 'Não copiou' } setTimeout(() => e.target.textContent = 'Copiar orçamento', 1800);
};
$('salvar').onclick = () => { D.salvos.unshift({ t: Date.now(), nome: M.nome, dados: M.manual ? { h: $('mH').value, min: $('mMin').value, F: structuredClone(F), pecas: $('pecas').value, vezes: $('vezes').value } : undefined, link: linkAtual && linkAtual.replace(/#.*/, '') + '#profileId-' + perfil.id, custo: R.custo, venda: R.venda, n: R.n }); guardar(); avisar('Cálculo salvo.') };
$('lista').onclick = e => { const d = e.target.dataset, h = D.salvos; if (d.abrir && h[d.abrir].dados) { aba('calc'); manual(h[d.abrir].nome, h[d.abrir].dados) } else if (d.abrir) { $('link').value = h[d.abrir].link; buscar(h[d.abrir].link) } if (d.apagar) { h.splice(d.apagar, 1); guardar(); telaSalvos() } };

$('band').innerHTML = Object.entries(BANDEIRAS).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('');
$('imp').innerHTML = Object.keys(IMPRESSORAS).map(k => `<option>${k}</option>`).join('');


function porTarifas(t) {
  for (const u in ESTADOS) delete ESTADOS[u]; Object.assign(ESTADOS, t.estados);
  $('uf').innerHTML = Object.entries(ESTADOS).sort((a, b) => a[1].nome.localeCompare(b[1].nome)).map(([u, x]) => `<option value="${u}">${x.nome}</option>`).join('');
  $('consulta').textContent = t.consulta.split('-').reverse().join('/'); telaEnergia(); conta();
}
function porAtualizacao(e) {
  const p = e.fase === 'pronta'; $('nova').hidden = !p; if (p) $('novaTxt').textContent = `A versão ${e.versao} está pronta.`;
  $('upTxt').textContent = { procurando: 'Procurando…', fim: `Seu período de atualizações terminou em ${dia(e.ate)}. O programa continua funcionando.`, emdia: 'Você já tem a versão mais nova.', baixando: `Baixando a versão ${e.versao}: ${e.pct}%`, pronta: `Versão ${e.versao} pronta para instalar.`, erro: 'Não consegui procurar agora. O aplicativo tenta de novo mais tarde.' }[e.fase] || '';
}
$('atualizar').onclick = e => { e.target.disabled = true; e.target.textContent = 'Atualizando…'; app3d.atualizar() };
$('procurar').onclick = () => app3d.procurar();
app3d.aoTarifas(porTarifas); app3d.aoAtualizar(porAtualizacao);
function abreClientes() { if (D.clientes) return false; D.clientes = []; [...D.pedidos].sort((a, b) => a.data.localeCompare(b.data)).forEach(guardarCliente); return true }
// Sem licença válida, só aparece a tela de ativação.
function telaAtivar(x) {
  $('ativacao').hidden = false; $('menu').hidden = $('corpo').hidden = true; $('aCod').textContent = x.codigo; $('aVer').textContent = x.versao;
  const antes = x.motivo === 'cancelada' ? 'Sua licença foi cancelada. ' : x.motivo === 'venceu' ? `Sua licença venceu em ${dia(x.ate)}. ` : x.motivo === 'outro' ? 'A licença guardada aqui é de outro computador. ' : '';
  let mostra = !x.online; const modo = () => {
    $('aModoChave').hidden = !mostra; $('aTroca').hidden = !x.online || mostra || !!app3d.web; $('aOutro').textContent = 'Ativar sem internet';
    $('aTxt').textContent = antes + (x.online ? 'Cole a chave que você recebeu na compra e clique em Ativar.' : 'Envie o código abaixo para quem te vendeu o programa e cole aqui a chave que você receber.') + (mostra && x.online ? ' Sem internet, envie o código abaixo para quem te vendeu e peça a chave longa.' : '');
  };
  modo(); const cv = $('aCena'); if (cv && !cv.dataset.ok) { cv.dataset.ok = 1; const alto = () => innerWidth <= 1000; if (!Cena(cv, { de: .16, ate: 1, seg: 11, giro: true, centro: () => alto() ? [0, .02] : [.46, .02], escala: () => alto() ? 1.25 : Math.min(1.55, .92 * innerWidth / innerHeight) })) cv.replaceWith(Object.assign(new Image(), { src: 'marca-3d.png', alt: '', className: 'fixa' })) }
  if (matchMedia('(hover:hover)').matches || !app3d.web) $('aChave').focus(); $('aOutro').onclick = () => { mostra = true; modo() };
  $('aChave').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('fAtiva').requestSubmit() } };
  $('aCopiar').onclick = async e => { await app3d.copiar(x.codigo); e.target.textContent = 'Copiado'; setTimeout(() => e.target.textContent = 'Copiar código', 1800) };
  $('fAtiva').onsubmit = async e => {
    e.preventDefault(); $('aIr').disabled = true; $('aIr').textContent = 'Conferindo…'; $('aErro').hidden = true;
    $('aAparelhos').hidden = true; const r = await app3d.ativar($('aChave').value); if (r.ok) return; // o programa recarrega a tela sozinho
    $('aIr').disabled = false; $('aIr').textContent = 'Ativar'; $('aErro').hidden = false;
    $('aErro').textContent = { aparelhos: `Sua chave já está em ${r.max} aparelhos. Escolha um para desconectar e continuar aqui.`, longa: 'Essa é a chave longa do programa do Windows. Aqui use a chave curta, que começa com PYL- e tem três blocos.', outro: 'Esta chave foi feita para outro computador. Peça uma nova com o código acima.', venceu: 'Esta chave já venceu. Peça uma nova.', cancelada: 'Essa chave foi cancelada.', servidor: 'O servidor não respondeu direito. Tente de novo daqui a pouco.', limite: 'Essa chave já está em uso em outro computador. Fale com quem te vendeu para trocar.', espere: 'Muitas tentativas. Espere uma hora e tente de novo.', rede: 'Sem conexão com o servidor. Confira sua internet e tente de novo.' }[r.motivo] || 'Chave não reconhecida. Copie a chave inteira, do jeito que você recebeu, e cole de novo.';
  };
}
// Outro aparelho mudou os dados: redesenha sem atrapalhar quem está digitando.
app3d.aoMudar?.(() => {
  C = D.cfg; const a = document.activeElement, digita = a?.matches('input,select,textarea'); telaEnergia();
  if (!digita || !a.closest('#config')) telaConfig(); if (digita && a.closest('main')) { if (atual === 'calc') conta() } else telas();
});
app3d.inicio().then(x => {
  document.body.classList.remove('abrindo'); if (x.semRede) { $('semRede').hidden = false; $('menu').hidden = $('corpo').hidden = true; $('deNovo').onclick = () => location.reload(); return }
  if (x.bloqueado) return telaAtivar(x);
  const li = x.licenca; $('licTxt').textContent = `Licenciado para ${li.nome}. ${li.ate ? `Válido até ${dia(li.ate)}.` : 'Sem data para vencer.'} ${li.atualiza ? `Atualizações até ${dia(li.atualiza)}.` : ''}`;
  const velho = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }; // dados da antiga Calculadora 3D
  D = arrumar(x.dados || { cfg: velho('cfg'), salvos: velho('salvos') }); C = D.cfg; if (abreClientes() || !x.dados) guardar();
  telaConfig(); porTarifas(x.tarifas); porAtualizacao(x.estado); $('versao').textContent = x.versao; aba('painel');
  if (x.recuperado) avisar('O arquivo de dados estava com problema. Recuperei a última cópia boa.');
  olharCopiado();
});

app3d.aoVerificar(() => msg('O MakerWorld pediu uma verificação. Conclua na janela que abriu e eu continuo sozinho.'));
const usar = t => { $('link').value = t; buscar(t) };
// Copiou um link do MakerWorld e voltou para o aplicativo: calcula sozinho.
let ultimo = localStorage.getItem('ultimo') || '';
async function olharCopiado() { if (!D || document.querySelector('dialog[open]')) return; const t = await app3d.copiado(); if (t && t !== ultimo) { ultimo = t; localStorage.setItem('ultimo', t); if (t !== linkAtual) usar(t) } }
addEventListener('focus', olharCopiado);
// Arrastar um link para qualquer lugar da janela.
const pega = () => D && !arrastando && !document.querySelector('dialog[open]');
addEventListener('dragover', e => { if (arrastando) return; e.preventDefault(); if (pega()) document.body.classList.add('solta') });
addEventListener('dragleave', e => e.relatedTarget || document.body.classList.remove('solta'));
addEventListener('drop', e => { document.body.classList.remove('solta'); if (arrastando) return; e.preventDefault(); if (!pega()) return; const t = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text')).split('\n')[0].trim(); if (t) usar(t) });
