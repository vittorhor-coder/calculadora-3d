const $ = id => document.getElementById(id), brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dec = (v, n = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: n });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const tempo = s => { const m = Math.round(s / 60); return (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60) + ' min' };
const ler = (k, v) => { try { return JSON.parse(localStorage.getItem(k)) ?? v } catch { return v } };
const gravar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const novo = () => structuredClone(PADRAO);
const s0 = ler('cfg', {}); let C = { ...novo(), ...s0, mats: { ...PADRAO.mats, ...s0.mats } };
let M = null, perfil = null, off = new Set(), linkAtual = '', R = null, vez = 0;
const PARTES = [['filamento', 'Filamento', '#ff7a1a'], ['energia', 'Energia', '#e8b400'], ['desgaste', 'Desgaste da impressora', '#2f6fed'], ['falhas', 'Reserva para falhas', '#8b919b'], ['trabalho', 'Seu trabalho', '#12936e'], ['extras', 'Embalagem e extras', '#b04fd6']];
const msg = t => { $('msg').textContent = t };

/* ---------- leitura do link ---------- */
function abrirLink(t) {
  const id = t.match(/models\/(\d+)/)?.[1] || t.trim().match(/^\d{3,}$/)?.[0];
  return id && { id, perfil: t.match(/profileId[-=](\d+)/i)?.[1] };
}
async function buscar(texto) {
  const l = abrirLink(texto), n = ++vez, vale = () => n === vez;
  aba('calc');
  if (!l) return msg('Esse link não parece ser de um modelo. Ele precisa ter "makerworld.com/…/models/" e um número.');
  $('ir').disabled = true; msg('Lendo o modelo no MakerWorld…');
  try {
    const r = await app3d.ler(l.id);
    if (!vale()) return;
    if (r?.rede) return msg('Não consegui conectar ao MakerWorld. Confira sua internet e tente de novo.');
    if (!r || r.nada) return msg(r ? 'Esse modelo não existe mais ou é privado.' : 'Não consegui ler o MakerWorld agora. Tente de novo ou use "Não tenho link".');
    const m = lerModelo(r.d);
    if (!m.perfis.length) { manual(m.nome); return msg('Esse modelo não tem perfil de impressão. Fatie no Bambu Studio e digite o peso e o tempo abaixo.') }
    M = m; linkAtual = texto.trim();
    perfil = m.perfis.find(p => String(p.id) === l.perfil) || m.perfis.find(p => p.id === m.padrao) || m.perfis[0];
    off.clear(); $('pecas').value = $('vezes').value = 1; telaModelo(); msg('Pronto. Peso e tempo vieram do perfil do MakerWorld.');
  } catch (e) { console.error(e); msg('Algo deu errado ao ler esse modelo. Tente de novo.') } finally { if (vale()) $('ir').disabled = false }
}
function manual(nome) { vez++; $('ir').disabled = false; M = { manual: true, nome: nome || 'Minha peça', perfis: [] }; linkAtual = ''; aba('calc'); msg('Digite o peso e o tempo que o fatiador mostrou.'); telaModelo() }

/* ---------- tela de cálculo ---------- */
function telaModelo() {
  $('vazio').hidden = true; $('modelo').hidden = false; $('nome').textContent = M.nome;
  $('foto').hidden = !/^https:/.test(M.foto || ''); if (!$('foto').hidden) $('foto').src = M.foto;
  $('bManual').hidden = !M.manual; $('lPerfil').hidden = $('placas').hidden = !!M.manual;
  const nc = /standard digital|(^|[-\s])NC|non.?commercial/i.test(M.licenca || '');
  $('lic').hidden = !nc; $('lic').textContent = nc ? `Atenção para venda: a licença deste modelo (${M.licenca}) não permite vender a peça impressa sem autorização do criador.` : '';
  $('perfil').innerHTML = M.perfis.map(p => `<option value="${esc(p.id)}">${esc(p.nome)} · ${dec(p.placas.reduce((a, x) => a + x.g, 0))} g · ${tempo(p.placas.reduce((a, x) => a + x.s, 0))}</option>`).join('');
  if (perfil && !M.manual) $('perfil').value = perfil.id;
  telaPlacas();
}
function telaPlacas() {
  $('placas').innerHTML = M.manual ? '' : perfil.placas.map((p, i) => `<label class="pl"><input type="checkbox" data-i="${i}" ${off.has(i) ? '' : 'checked'}><span>${esc(p.nome)} <span>${p.fil.map(f => `<i class="cor" style="background:${/^#[0-9a-f]{3,8}$/i.test(f.cor) ? f.cor : '#888'}"></i>${esc(f.tipo)}`).join(' ')}</span></span><b>${dec(p.g)} g</b><b>${tempo(p.s)}</b></label>`).join('');
  conta();
}
function conta() {
  // aviso de compatibilidade
  const ok = !M || M.manual || !perfil.imps.length || perfil.imps.includes(C.imp);
  $('compat').hidden = ok; if (!ok) $('compat').textContent = `Este perfil não lista a ${C.imp}. Peso e tempo podem mudar um pouco na sua impressora.`;
  let fil = [], h = 0;
  if (M?.manual) { fil = [{ tipo: $('mM').value, g: num($('mG').value) }]; h = num($('mH').value) }
  else if (M) perfil.placas.forEach((p, i) => { if (!off.has(i)) { fil.push(...p.fil); h += p.s / 3600 } });
  R = calcular(C, fil, h, $('pecas').value, $('vezes').value);
  if (!M) R = { ...R, custo: 0, venda: 0, lucro: 0, p: {} };
  const g = Object.values(R.g).reduce((a, b) => a + b, 0);
  $('total').textContent = brl(R.custo);
  $('sub').textContent = !M ? 'Cole um link para começar' : R.n > 1 ? `${R.n} peças custam ${brl(R.custo * R.n)}` : `${dec(g)} g em ${tempo(h * 3600)}`;
  if (M) $('fatos').textContent = `${dec(g)} g de filamento, ${tempo(h * 3600)} na ${C.imp}`;
  const desc = { filamento: Object.entries(R.g).map(([m, x]) => `${dec(x)} g de ${m} a ${brl(num(C.mats[m]))}/kg`).join(', '), energia: `${dec(R.kwh, 3)} kWh (${dec(R.w, 0)} W${R.est ? ', estimado' : ''}) a ${brl(precoKwh(C))}`, desgaste: `${brl(num(C.impPreco) / Math.max(1, num(C.impVida)) + num(C.manut))} por hora`, falhas: `${dec(num(C.falha))}% do custo de impressão` };
  if (M && (R.pecas > 1)) for (const k of ['filamento', 'energia']) desc[k] += `, dividido por ${R.pecas}`;
  const vis = PARTES.filter(([k]) => R.p[k] > 0);
  $('partes').innerHTML = vis.map(([k, n, c]) => `<li><i style="background:${c}"></i><span>${n}</span><b>${brl(R.p[k])}</b>${desc[k] ? `<small>${esc(desc[k])}</small>` : ''}</li>`).join('');
  rolo(vis); $('venda').textContent = brl(R.venda);
  $('lucroTxt').textContent = M ? `Sobra ${brl(R.lucro)} por peça` : '';
  $('copiar').disabled = $('salvar').disabled = !M || !R.custo;
}
// Carretel: cada fatia do filamento enrolado é uma parte do custo.
function rolo(vis) {
  const L = 2 * Math.PI * 72; let a = 0;
  const arcos = vis.map(([k, , c]) => { const t = R.p[k] / R.custo * L, s = `<circle cx="120" cy="120" r="72" fill="none" stroke="${c}" stroke-width="52" stroke-dasharray="${t} ${L - t}" stroke-dashoffset="${-a}" transform="rotate(-90 120 120)"/>`; a += t; return s }).join('');
  const voltas = [52, 60, 68, 76, 84, 92].map(r => `<circle cx="120" cy="120" r="${r}" fill="none" stroke="#000" stroke-opacity=".16" stroke-width="1.6"/>`).join('');
  $('rolo').innerHTML = `<circle cx="120" cy="120" r="116" fill="#2a2e35"/><circle cx="120" cy="120" r="104" fill="#3a3f48"/>${arcos}${voltas}<circle cx="120" cy="120" r="46" fill="#2a2e35"/>${[0, 60, 120, 180, 240, 300].map(d => `<circle cx="120" cy="87" r="6" fill="var(--painel)" transform="rotate(${d} 120 120)"/>`).join('')}<circle cx="120" cy="120" r="21" fill="var(--painel)"/>`;
}

/* ---------- energia ---------- */
function telaEnergia() {
  const e = ESTADOS[C.uf]; if (!e.d[C.dist]) C.dist = 0; const d = e.d[C.dist];
  $('uf').value = C.uf; $('band').value = C.band; $('usaConta').checked = C.usaConta; $('lConta').hidden = !C.usaConta;
  $('dist').innerHTML = e.d.map((x, i) => `<option value="${i}">${x[0]}${x[2] ? ' · ' + x[2] : ''}</option>`).join(''); $('dist').value = C.dist;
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
  const h = ler('salvos', []);
  $('lista').innerHTML = h.length ? h.map((x, i) => `<div class="sv"><div>${esc(x.nome)}<small>${new Date(x.t).toLocaleDateString('pt-BR')}, ${x.n} ${x.n > 1 ? 'peças' : 'peça'}, custo ${brl(x.custo)} cada</small></div><b>${brl(x.venda)}</b>${x.link ? `<button class="bt" data-abrir="${i}">Abrir</button>` : '<span></span>'}<button class="bt" data-apagar="${i}">Apagar</button></div>`).join('') : '<p class="nota">Nada salvo ainda. Depois de calcular uma peça, clique em Salvar.</p>';
}
function mudou() { gravar('cfg', C); telaEnergia(); conta() }
function aba(n) { document.querySelectorAll('main>section').forEach(s => s.hidden = s.id !== n); document.querySelectorAll('nav button').forEach(b => { b.classList.toggle('on', b.dataset.aba === n); b.setAttribute('aria-selected', b.dataset.aba === n) }); if (n === 'hist') telaSalvos() }

/* ---------- eventos ---------- */
document.querySelector('nav').onclick = e => e.target.dataset.aba && aba(e.target.dataset.aba);
$('f').onsubmit = e => { e.preventDefault(); buscar($('link').value) };
$('link').onpaste = () => setTimeout(() => abrirLink($('link').value) && buscar($('link').value));
$('manual').onclick = () => manual();
$('perfil').onchange = e => { perfil = M.perfis.find(p => String(p.id) === e.target.value); off.clear(); telaPlacas() };
$('placas').onchange = e => { const i = +e.target.dataset.i; e.target.checked ? off.delete(i) : off.add(i); conta() };
for (const i of ['pecas', 'vezes', 'mG', 'mH', 'mM']) $(i).oninput = conta;
$('uf').onchange = e => { C.uf = e.target.value; C.dist = 0; mudou() };
$('dist').onchange = e => { C.dist = +e.target.value; mudou() };
$('band').onchange = e => { C.band = e.target.value; mudou() };
$('usaConta').onchange = e => { C.usaConta = e.target.checked; mudou() };
const linha = e => { const r = e.target.closest('tr'); if (r) { Object.assign(C, { uf: r.dataset.u, dist: +r.dataset.i, usaConta: false }); mudou() } };
$('tab').onclick = linha; $('tab').onkeydown = e => e.key === 'Enter' && linha(e);
$('imp').onchange = e => { C.imp = e.target.value; C.watts = ''; if (IMPRESSORAS[C.imp].preco) C.impPreco = IMPRESSORAS[C.imp].preco; telaConfig(); mudou() };
document.addEventListener('input', e => { const d = e.target.dataset; if (d.c) { C[d.c] = e.target.value === '' ? '' : +e.target.value; mudou() } else if (d.m) { C.mats[d.m] = +e.target.value; mudou() } });
$('reset').onclick = () => { C = novo(); telaConfig(); mudou() };
$('copiar').onclick = async e => {
  const t = `Orçamento: ${M.nome}\n${R.n} ${R.n > 1 ? 'peças' : 'peça'} a ${brl(R.venda)}${R.n > 1 ? ' cada\nTotal: ' + brl(R.venda * R.n) : ''}`;
  try { await app3d.copiar(t); e.target.textContent = 'Copiado' } catch { e.target.textContent = 'Não copiou' } setTimeout(() => e.target.textContent = 'Copiar orçamento', 1800);
};
$('salvar').onclick = e => { gravar('salvos', [{ t: Date.now(), nome: M.nome, link: linkAtual && linkAtual.replace(/#.*/, '') + '#profileId-' + perfil.id, custo: R.custo, venda: R.venda, n: R.n }, ...ler('salvos', [])]); e.target.textContent = 'Salvo'; setTimeout(() => e.target.textContent = 'Salvar', 1800) };
$('lista').onclick = e => { const d = e.target.dataset, h = ler('salvos', []); if (d.abrir) { $('link').value = h[d.abrir].link; buscar(h[d.abrir].link) } if (d.apagar) { h.splice(d.apagar, 1); gravar('salvos', h); telaSalvos() } };

$('band').innerHTML = Object.entries(BANDEIRAS).map(([k, x]) => `<option value="${k}">${x[0]}</option>`).join('');
$('imp').innerHTML = Object.keys(IMPRESSORAS).map(k => `<option>${k}</option>`).join('');
$('mM').innerHTML = Object.keys(C.mats).map(k => `<option>${k}</option>`).join('');


function porTarifas(t) {
  for (const u in ESTADOS) delete ESTADOS[u]; Object.assign(ESTADOS, t.estados);
  $('uf').innerHTML = Object.entries(ESTADOS).sort((a, b) => a[1].nome.localeCompare(b[1].nome)).map(([u, x]) => `<option value="${u}">${x.nome}</option>`).join('');
  $('consulta').textContent = t.consulta.split('-').reverse().join('/'); telaEnergia(); conta();
}
function porAtualizacao(e) {
  const p = e.fase === 'pronta'; $('nova').hidden = !p; if (p) $('novaTxt').textContent = `A versão ${e.versao} está pronta.`;
  $('upTxt').textContent = { procurando: 'Procurando…', emdia: 'Você já tem a versão mais nova.', baixando: `Baixando a versão ${e.versao}: ${e.pct}%`, pronta: `Versão ${e.versao} pronta para instalar.`, erro: 'Não consegui procurar agora. O aplicativo tenta de novo mais tarde.' }[e.fase] || '';
}
$('atualizar').onclick = e => { e.target.disabled = true; e.target.textContent = 'Atualizando…'; app3d.atualizar() };
$('procurar').onclick = () => app3d.procurar();
app3d.aoTarifas(porTarifas); app3d.aoAtualizar(porAtualizacao);
app3d.inicio().then(x => { telaConfig(); porTarifas(x.tarifas); porAtualizacao(x.estado); $('versao').textContent = x.versao; olharCopiado() });

app3d.aoVerificar(() => msg('O MakerWorld pediu uma verificação. Conclua na janela que abriu e eu continuo sozinho.'));
const usar = t => { $('link').value = t; buscar(t) };
// Copiou um link do MakerWorld e voltou para o aplicativo: calcula sozinho.
let ultimo = '';
async function olharCopiado() { const t = await app3d.copiado(); if (t && t !== ultimo) { ultimo = t; if (t !== linkAtual) usar(t) } }
addEventListener('focus', olharCopiado);
// Arrastar um link para qualquer lugar da janela.
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('solta') });
addEventListener('dragleave', e => e.relatedTarget || document.body.classList.remove('solta'));
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('solta'); const t = (e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text')).split('\n')[0].trim(); if (t) usar(t) });
$('link').focus();
