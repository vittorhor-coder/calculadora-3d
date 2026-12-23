// Pedidos e filamentos.
const fil = id => D.filamentos.find(f => f.id === id), nomeFil = f => `${f.material} ${f.cor}, ${f.marca}`, porKg = f => f.preco / (f.peso || 1000) * 1000;
const comecou = s => ['fazendo', 'pronto', 'entregue'].includes(s), aberto = p => p.status === 'novo' || p.status === 'fazendo';
const atrasado = p => !!p.prazo && p.prazo < hoje() && !['entregue', 'cancelado'].includes(p.status);
const valorDe = p => p.valor * p.qtd, lucroDe = p => (p.valor * (1 - p.taxa / 100) - p.custo) * p.qtd;

/* ---------- estoque: baixa quando o pedido começa, volta se ele retornar para "Não começou" ---------- */
function acertarEstoque(p) {
  let t = '';
  if (p.baixa) { for (const b of p.baixa) { const f = fil(b.id); if (f) f.resta += b.g } delete p.baixa }
  if (comecou(p.status) && p.uso.length) {
    p.baixa = [];
    for (const u of p.uso) { const f = fil(u.id); if (!f) continue; const q = u.g * p.qtd, g = Math.min(q, f.resta); f.resta = Math.round((f.resta - g) * 100) / 100; p.baixa.push({ id: u.id, g });
      if (q > g + .01) t = `Faltam ${dec(q - g, 0)} g de ${nomeFil(f)} para este pedido.`; else if (!t && f.resta < f.aviso) t = `${nomeFil(f)} está acabando: restam ${dec(f.resta, 0)} g.` }
  }
  return t;
}
function mudarStatus(id, s) {
  const p = D.pedidos.find(x => x.id === id); if (!p || p.status === s || !STATUS[s]) return;
  const antes = comecou(p.status), eraCancelado = p.status === 'cancelado'; p.status = s; if (s === 'entregue') p.fim = hoje(); else delete p.fim;
  // cancelar no meio não devolve o filamento já gasto
  const t = s === 'cancelado' || (eraCancelado && p.baixa && comecou(s)) || (antes && comecou(s)) ? '' : acertarEstoque(p);
  const nc = guardarCliente(p);
  guardar(); telas(); avisar(t || nc || `Pedido ${p.n}: ${STATUS[s].toLowerCase()}.`);
}

/* ---------- quadro e lista ---------- */
const PROX = { novo: ['fazendo', 'Começar'], fazendo: ['pronto', 'Terminei'], pronto: ['entregue', 'Entreguei'] };
let todosEntregues = false, arrastando = null;
function cartao(p) {
  const x = PROX[p.status];
  return `<article class="ped" draggable="true" data-id="${esc(p.id)}"><button class="abre" data-editar="${esc(p.id)}"><b>${esc(p.produto)}</b><span>${esc(p.cliente)}</span></button>
  <p>${p.qtd} × ${brl(p.valor)}${p.pago ? ' <i class="tag ok">Pago</i>' : ` <button class="tag" data-pagou="${esc(p.id)}" title="Clique quando o cliente pagar">Marcar como pago</button>`}</p>
  ${p.prazo && p.status !== 'entregue' ? `<p class="${atrasado(p) ? 'atraso' : 'fr'}">${atrasado(p) ? 'Atrasado, era para' : 'Entregar até'} ${dia(p.prazo)}</p>` : ''}${p.fim ? `<p class="fr">Entregue em ${dia(p.fim)}</p>` : ''}
  <div class="pe"><small>Nº ${p.n}</small>${x ? `<button data-vai="${x[0]}" data-id="${esc(p.id)}">${x[1]}</button>` : ''}</div></article>`;
}
function telaPedidos() {
  const b = sem($('pBusca').value).trim(), l = D.pedidos.filter(p => !b || sem(p.cliente + ' ' + p.produto + ' ' + p.n + ' ' + (p.contato || '')).includes(b));
  if (!D.pedidos.length) return $('quadro').innerHTML = '<div class="card vazio"><h2>Nenhum pedido ainda</h2><p>Crie o primeiro pelo botão Novo pedido, ou calcule uma peça e clique em Criar pedido.</p></div>';
  if ($('pVer').value === 'lista') {
    const o = [...l].sort((a, b) => b.data.localeCompare(a.data) || b.n - a.n);
    return $('quadro').innerHTML = `<div class="card rol"><table><thead><tr><th class="n">Nº</th><th>Data</th><th>Cliente</th><th>Peça</th><th class="n">Qtd.</th><th class="n">Total</th><th>Situação</th><th></th></tr></thead><tbody>${o.map(p => `<tr><td class="n">${p.n}</td><td>${dia(p.data)}</td><td>${esc(p.cliente)}</td><td>${esc(p.produto)}</td><td class="n">${p.qtd}</td><td class="n">${brl(valorDe(p))}</td><td><select data-st="${esc(p.id)}" aria-label="Situação do pedido ${p.n}">${Object.entries(STATUS).map(([k, n]) => `<option value="${k}" ${k === p.status ? 'selected' : ''}>${n}</option>`).join('')}</select></td><td><button class="lk" data-editar="${esc(p.id)}">Abrir</button></td></tr>`).join('') || '<tr><td colspan="8">Nada encontrado.</td></tr>'}</tbody></table></div>`;
  }
  $('quadro').innerHTML = '<div class="kan">' + ['novo', 'fazendo', 'pronto', 'entregue'].map(s => {
    const x = l.filter(p => p.status === s).sort(s === 'entregue' ? (a, b) => (b.fim || '').localeCompare(a.fim || '') || b.n - a.n : (a, b) => (a.prazo || '9').localeCompare(b.prazo || '9') || a.n - b.n), corta = s === 'entregue' && !todosEntregues && x.length > 12;
    return `<div class="col" data-col="${s}"><h2><i class="bola st-${s}"></i>${STATUS[s]}<span>${x.length}</span></h2>${(corta ? x.slice(0, 12) : x).map(cartao).join('') || '<p class="nada">Nenhum</p>'}${corta ? `<button class="lk" data-todos>Mostrar os ${x.length}</button>` : ''}</div>`;
  }).join('') + '</div>';
}
/* ---------- formulário de pedido ---------- */
let editP = null;
const opFil = id => `<option value="">Escolha</option>` + D.filamentos.map(f => `<option value="${esc(f.id)}" ${f.id === id ? 'selected' : ''}>${esc(nomeFil(f))}</option>`).join('');
const linhaUso = u => `<div class="uso"><select aria-label="Filamento">${opFil(u?.id)}</select><input type="number" min="0" step="any" aria-label="Gramas por peça" placeholder="g por peça" value="${u ? Math.round(u.g * 100) / 100 : ''}"><button type="button" class="lk" data-tira>Tirar</button></div>`;
function abrirPedido(p) {
  editP = p; const existe = !!p.id; $('pTit').textContent = existe ? `Pedido ${p.n}` : 'Novo pedido'; $('pApagar').hidden = !existe;
  $('pStatus').innerHTML = Object.entries(STATUS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  const v = { Cliente: '', Contato: '', Produto: '', Qtd: 1, Valor: '', Custo: '', Status: 'novo', Data: hoje(), Prazo: '', Obs: '' };
  for (const k in v) $('p' + k).value = p[k.toLowerCase()] ?? v[k];
  for (const k of ['Valor', 'Custo']) if (p[k.toLowerCase()]) $('p' + k).value = p[k.toLowerCase()].toFixed(2);
  $('pPago').checked = !!p.pago; $('pUsos').innerHTML = (p.uso || []).filter(u => fil(u.id)).map(linhaUso).join('');
  $('pMaisFil').hidden = !D.filamentos.length; $('pSemFil').hidden = !!D.filamentos.length;
  $('nomesClientes').innerHTML = [...new Set([...D.clientes.map(x => x.nome), ...D.pedidos.map(x => x.cliente)])].map(c => `<option value="${esc(c)}">`).join('');
  somaPedido(); $('dPedido').showModal();
}
function somaPedido() { const q = Math.max(1, num($('pQtd').value)), t = q * num($('pValor').value), l = q * (num($('pValor').value) * (1 - num(editP.taxa ?? D.cfg.taxa) / 100) - num($('pCusto').value)); $('pTotal').textContent = `Total do pedido ${brl(t)}, lucro estimado ${brl(l)}.` }
$('fPedido').oninput = somaPedido;
$('pMaisFil').onclick = () => $('pUsos').insertAdjacentHTML('beforeend', linhaUso());
$('pUsos').onclick = e => e.target.closest('[data-tira]') && e.target.closest('.uso').remove();
$('fPedido').onsubmit = () => {
  let p = editP; const era = p.id ? { s: p.status, q: p.qtd, u: JSON.stringify(p.uso) } : null, s = $('pStatus').value;
  if (!p.id) { p = { ...p, id: novoId(), n: ++D.seq, taxa: num(p.taxa ?? D.cfg.taxa), h: num(p.h) }; D.pedidos.push(p) }
  Object.assign(p, { cliente: $('pCliente').value.trim(), contato: $('pContato').value.trim(), produto: $('pProduto').value.trim(), qtd: Math.max(1, Math.floor(num($('pQtd').value))), valor: num($('pValor').value), custo: num($('pCusto').value), data: $('pData').value, prazo: $('pPrazo').value, obs: $('pObs').value.trim(), pago: $('pPago').checked, status: s,
    uso: [...$('pUsos').children].map(d => ({ id: d.querySelector('select').value, g: num(d.querySelector('input').value) })).filter(u => u.id && u.g) });
  if (s === 'entregue') p.fim ||= hoje(); else delete p.fim;
  const muda = !era || era.q !== p.qtd || era.u !== JSON.stringify(p.uso) || (comecou(era.s) !== comecou(s) && !(era.s === 'cancelado' && p.baixa && comecou(s)));
  const t = muda && s !== 'cancelado' ? acertarEstoque(p) : '';
  const nc = guardarCliente(p);
  guardar(); telas(); avisar(t || nc || (era ? 'Pedido salvo.' : `Pedido ${p.n} criado.`));
};
$('pApagar').onclick = async () => {
  const p = editP; $('dPedido').close();
  if (!await confirmar(`Apagar o pedido ${p.n}?`, 'Ele sai do histórico e dos gráficos. Se o cliente só desistiu, prefira mudar a situação para Cancelado.', 'Apagar')) return;
  D.pedidos = D.pedidos.filter(x => x !== p); guardar(); telas(); avisar('Pedido apagado.');
};
$('quadro').onclick = e => { const d = e.target.closest('button')?.dataset; if (!d) return; if (d.vai) mudarStatus(d.id, d.vai); else if (d.pagou) { const p = D.pedidos.find(x => x.id === d.pagou); p.pago = true; const nc = guardarCliente(p); guardar(); telas(); avisar(nc || `Pedido ${p.n} pago.`) } else if (d.editar) abrirPedido(D.pedidos.find(p => p.id === d.editar)); else if ('todos' in d) { todosEntregues = true; telaPedidos() } };
$('quadro').onchange = e => e.target.dataset.st && mudarStatus(e.target.dataset.st, e.target.value);
$('quadro').ondragstart = e => { const c = e.target.closest?.('.ped'); if (c) { arrastando = c.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-pedido', arrastando) } };
$('quadro').ondragover = e => { const c = arrastando && e.target.closest('.col'); document.querySelectorAll('.col.alvo').forEach(x => x !== c && x.classList.remove('alvo')); if (c) { e.preventDefault(); c.classList.add('alvo') } };
$('quadro').ondrop = e => { const c = arrastando && e.target.closest('.col'); if (c) { e.preventDefault(); const id = arrastando; arrastando = null; mudarStatus(id, c.dataset.col) } };
$('quadro').ondragend = () => { arrastando = null; document.querySelectorAll('.alvo').forEach(x => x.classList.remove('alvo')) };
$('pBusca').oninput = $('pVer').onchange = telaPedidos;

/* ---------- filamentos ---------- */
// Carretel de frente. O tamanho do rolo acompanha o que resta, com a mesma conta de um rolo de verdade (a área enrolada).
function carretel(c, cheio = 1) {
  const f = Math.max(0, Math.min(1, cheio)), r = Math.sqrt(26 * 26 + (56 * 56 - 26 * 26) * f), k = cor(c).slice(0, 7), voltas = []; for (let x = r - 2.6; x > 27; x -= 2.6) voltas.push(`<circle r="${x.toFixed(1)}"/>`);
  const raio = [0, 60, 120, 180, 240, 300].map(a => `<path d="M-5.5-52A52 52 0 0 1 5.5-52L4.5-31A31 31 0 0 0-4.5-31Z" transform="rotate(${a + 30})"/>`).join(''), g = 'b' + novoId();
  return `<svg viewBox="-64 -64 128 128" aria-hidden="true"><defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".38" stop-color="#fff" stop-opacity="0"/><stop offset=".62" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></linearGradient></defs><circle r="63" fill="#3b536c"/><circle r="60" fill="#22354a"/><g fill="#2d445b">${raio}</g>${f > .01 ? `<circle r="${r.toFixed(1)}" fill="${k}"/><g fill="none" stroke="#000" stroke-opacity=".2" stroke-width=".9">${voltas.join('')}</g><circle r="${r.toFixed(1)}" fill="url(#${g})"/><circle r="${(r - .5).toFixed(1)}" fill="none" stroke="#fff" stroke-opacity=".22"/>` : ''}<circle r="26" fill="#3b536c"/><circle r="23.5" fill="#2a4056"/><circle r="13" fill="#4a657f"/><circle r="11" fill="#0d1723"/></svg>`;
}
function telaFilamentos() {
  const F = D.filamentos, m = $('fMat').value, mats = [...new Set(F.map(f => f.material))].sort();
  $('fMat').innerHTML = '<option value="">Todos os materiais</option>' + mats.map(x => `<option ${x === m ? 'selected' : ''}>${esc(x)}</option>`).join('');
  $('fFiltros').hidden = F.length < 2; const b = sem($('fBusca').value).trim();
  const l = F.filter(f => ($('fMat').value === '' || f.material === $('fMat').value) && (!b || sem(nomeFil(f)).includes(b))).sort((a, b) => a.material.localeCompare(b.material) || a.marca.localeCompare(b.marca) || a.cor.localeCompare(b.cor));
  $('fResumo').textContent = F.length ? `${plural(F.length, 'filamento', 'filamentos')}, ${dec(F.reduce((s, f) => s + f.resta, 0) / 1000)} kg em estoque, que valem ${brl(F.reduce((s, f) => s + f.resta / 1000 * porKg(f), 0))}.` : '';
  $('estante').innerHTML = !F.length ? '<div class="card vazio"><h2>Sua estante está vazia</h2><p>Cadastre marca, cor e preço de cada filamento. A calculadora passa a usar o preço certo e o estoque baixa quando um pedido começa.</p></div>'
    : l.map(f => { const pouco = f.resta < f.aviso; return `<article class="filam"><div class="vaga">${carretel(f.hex, f.resta / f.peso)}</div><h2>${esc(f.cor)}</h2><p>${esc(f.material)}, ${esc(f.marca)}</p><p class="kg">${brl(porKg(f))} por kg</p><p class="${pouco ? 'atraso' : ''}">${f.resta <= 0 ? 'Acabou' : `${pouco ? 'Acabando, restam' : 'Restam'} ${dec(f.resta, 0)} g`}</p><div class="acoes"><button data-rolo="${esc(f.id)}">Comprei mais um</button><button data-edf="${esc(f.id)}">Editar</button></div></article>` }).join('') || '<p class="nota">Nada encontrado.</p>';
}
let editF = null;
function abrirFil(f) {
  editF = f; $('fTit').textContent = f ? 'Editar filamento' : 'Cadastrar filamento'; $('fApagar').hidden = !f;
  $('fMaterial').innerHTML = Object.keys(D.cfg.mats).map(m => `<option>${esc(m)}</option>`).join('');
  $('marcas').innerHTML = [...new Set([...D.filamentos.map(x => x.marca), 'Bambu Lab', 'Voolt3D', '3D Fila', '3DLab', 'Masterprint', 'eSUN', 'Creality', 'Sunlu'])].map(x => `<option value="${esc(x)}">`).join('');
  const v = f || { marca: '', material: 'PLA', cor: '', hex: '#2f7fd6', preco: '', peso: 1000, resta: 1000, aviso: 200 };
  for (const [i, k] of [['fMarca', 'marca'], ['fMaterial', 'material'], ['fCor', 'cor'], ['fHex', 'hex'], ['fPreco', 'preco'], ['fPeso', 'peso'], ['fAviso', 'aviso']]) $(i).value = v[k];
  $('fResta').value = Math.round(v.resta); $('dFil').showModal();
}
$('fFil').onsubmit = () => {
  const f = editF || { id: novoId() }, r = num($('fResta').value);
  Object.assign(f, { marca: $('fMarca').value.trim(), material: $('fMaterial').value, cor: $('fCor').value.trim(), hex: $('fHex').value, preco: num($('fPreco').value), peso: num($('fPeso').value), resta: editF && r === Math.round(editF.resta) ? editF.resta : r, aviso: num($('fAviso').value) });
  if (!editF) D.filamentos.push(f); guardar(); telas(); avisar('Filamento salvo.');
};
$('fApagar').onclick = async () => {
  const f = editF; $('dFil').close(); if (!await confirmar('Apagar este filamento?', `${nomeFil(f)} sai da estante. Os pedidos feitos com ele continuam.`, 'Apagar')) return;
  D.filamentos = D.filamentos.filter(x => x !== f); guardar(); telas(); avisar('Filamento apagado.');
};
$('estante').onclick = e => { const d = e.target.dataset, f = fil(d.rolo || d.edf); if (!f) return; if (d.edf) return abrirFil(f); f.resta += f.peso; guardar(); telas(); avisar(`Mais ${dec(f.peso, 0)} g de ${nomeFil(f)} no estoque.`) };
$('fBusca').oninput = $('fMat').onchange = telaFilamentos;
document.addEventListener('click', e => { if (e.target.closest('[data-novo-pedido]')) abrirPedido({}); if (e.target.closest('[data-novo-fil]')) abrirFil(null) });
