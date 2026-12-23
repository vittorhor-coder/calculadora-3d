// Clientes: entram sozinhos quando um pedido está entregue e pago.
const soTel = s => { let d = String(s || '').replace(/\D/g, '').replace(/^0+/, ''); if (d.length > 11 && d.startsWith('55')) d = d.slice(2); return d };
const soInsta = s => sem(s).trim().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/[/?].*$/, '').replace(/^@/, '').replace(/\s/g, '');
// O campo do pedido aceita telefone ou Instagram; aqui descobre qual dos dois é.
function lerContato(t) { t = String(t || '').trim(); const d = soTel(t); return !t ? {} : d.length >= 8 && !/[a-z@]/i.test(t) ? { telefone: t } : { instagram: '@' + soInsta(t) } }
const chaveNome = s => sem(s).trim().replace(/\s+/g, ' ');
// Mesma pessoa: telefone ou Instagram iguais, ou o mesmo nome sem contato que contradiga.
function achaCliente(nome, contato) {
  const c = lerContato(contato), t = soTel(c.telefone), i = soInsta(c.instagram), n = chaveNome(nome);
  return D.clientes.find(x => (t && soTel(x.telefone) === t) || (i && soInsta(x.instagram) === i))
    || D.clientes.find(x => n && chaveNome(x.nome) === n && !(t && x.telefone) && !(i && x.instagram));
}
function guardarCliente(p) {
  if (p.status !== 'entregue' || !p.pago || p.cid !== undefined || !p.cliente) return '';
  const c = lerContato(p.contato); let x = achaCliente(p.cliente, p.contato), novo = !x;
  if (novo) D.clientes.push(x = { id: novoId(), nome: p.cliente, telefone: '', instagram: '', obs: '', desde: p.fim || p.data });
  x.telefone ||= c.telefone || ''; x.instagram ||= c.instagram || ''; p.cid = x.id;
  return novo ? `${x.nome} entrou na lista de clientes.` : '';
}
// Pedidos de cada cliente, contando também os que ainda estão em andamento.
function historico() { const m = new Map(D.clientes.map(c => [c.id, []])); for (const p of D.pedidos) { const id = p.cid !== undefined ? p.cid : achaCliente(p.cliente, p.contato)?.id; m.get(id)?.push(p) } for (const l of m.values()) l.sort((a, b) => b.data.localeCompare(a.data) || b.n - a.n); return m }
const validos = l => l.filter(p => p.status !== 'cancelado'), gastou = l => validos(l).filter(p => p.pago).reduce((s, p) => s + valorDe(p), 0);
const contatos = c => (c.telefone ? `<button class="lk" data-zap="${esc(c.id)}" title="Abrir no WhatsApp">${esc(c.telefone)}</button>` : '') + (c.instagram ? `<button class="lk" data-insta="${esc(c.id)}" title="Abrir no Instagram">${esc(c.instagram)}</button>` : '') || '<span class="fr">Sem contato</span>';

function telaClientes() {
  const H = historico(), b = chaveNome($('cBusca').value), bt = soTel(b), o = $('cOrdem').value;
  $('cFiltros').hidden = D.clientes.length < 2;
  if (!D.clientes.length) { $('cResumo').textContent = ''; return $('cLista').innerHTML = '<div class="card vazio"><h2>Nenhum cliente ainda</h2><p>Quando um pedido estiver entregue e pago, o cliente aparece aqui com o telefone ou Instagram. Você também pode cadastrar na mão.</p></div>' }
  const l = D.clientes.filter(c => !b || chaveNome(c.nome + ' ' + c.instagram).includes(b) || (bt.length > 2 && soTel(c.telefone).includes(bt))).map(c => { const h = H.get(c.id), v = validos(h); return { c, n: v.length, g: gastou(h), u: v[0]?.data || '' } })
    .sort((x, y) => (o === 'gasto' ? y.g - x.g : o === 'nome' ? 0 : y.u.localeCompare(x.u)) || x.c.nome.localeCompare(y.c.nome));
  $('cResumo').textContent = `${plural(D.clientes.length, 'cliente', 'clientes')}. ${D.clientes.filter(c => validos(H.get(c.id)).length > 1).length} já compraram mais de uma vez.`;
  $('cLista').innerHTML = `<div class="card rol"><table><thead><tr><th>Cliente</th><th>Contato</th><th class="n">Pedidos</th><th class="n">Já pagou</th><th>Último pedido</th><th></th></tr></thead><tbody>${l.map(({ c, n, g, u }) => `<tr><td><b>${esc(c.nome)}</b>${c.obs ? `<small>${esc(c.obs)}</small>` : ''}</td><td class="ctt">${contatos(c)}</td><td class="n">${n}</td><td class="n">${brl(g)}</td><td>${dia(u) || 'Nenhum'}</td><td><button class="lk" data-cli="${esc(c.id)}">Abrir</button></td></tr>`).join('') || '<tr><td colspan="6">Nada encontrado.</td></tr>'}</tbody></table></div>`;
}
let editC = null;
function abrirCliente(c) {
  editC = c; $('cTit').textContent = c ? 'Cliente' : 'Cadastrar cliente'; $('cApagar').hidden = $('cPedir').hidden = !c;
  for (const [i, k] of [['cNome', 'nome'], ['cTel', 'telefone'], ['cInsta', 'instagram'], ['cObs', 'obs']]) $(i).value = c?.[k] || '';
  const h = c ? historico().get(c.id) : []; $('cHist').hidden = !c;
  if (c) $('cHist').innerHTML = `<legend>${plural(validos(h).length, 'pedido', 'pedidos')}, ${brl(gastou(h))} pagos</legend>` + (h.map(p => `<p><span>${dia(p.data)}</span><span>${p.qtd} × ${esc(p.produto)}</span><b>${brl(valorDe(p))}</b><i class="tag">${STATUS[p.status]}</i></p>`).join('') || '<p class="nada">Nenhum pedido ligado a este cliente.</p>');
  $('dCli').showModal();
}
$('fCli').onsubmit = () => {
  const i = soInsta($('cInsta').value), c = editC || { id: novoId(), desde: hoje() };
  Object.assign(c, { nome: $('cNome').value.trim(), telefone: $('cTel').value.trim(), instagram: i ? '@' + i : '', obs: $('cObs').value.trim() });
  if (!editC) D.clientes.push(c); guardar(); telas(); avisar('Cliente salvo.');
};
$('cApagar').onclick = async () => {
  const c = editC; $('dCli').close(); if (!await confirmar('Apagar este cliente?', `${c.nome} sai da lista. Os pedidos dele continuam.`, 'Apagar')) return;
  D.clientes = D.clientes.filter(x => x !== c); for (const p of D.pedidos) if (p.cid === c.id) p.cid = ''; guardar(); telas(); avisar('Cliente apagado.');
};
$('cPedir').onclick = () => { const c = editC; $('dCli').close(); abrirPedido({ cliente: c.nome, contato: c.telefone || c.instagram }) };
$('cLista').onclick = e => {
  const d = e.target.dataset, c = id => D.clientes.find(x => x.id === id);
  if (d.cli) abrirCliente(c(d.cli)); else if (d.zap) app3d.contato('zap', soTel(c(d.zap).telefone)); else if (d.insta) app3d.contato('insta', soInsta(c(d.insta).instagram));
};
$('cBusca').oninput = $('cOrdem').onchange = telaClientes;
document.addEventListener('click', e => { if (e.target.closest('[data-novo-cli]')) abrirCliente(null) });
// No pedido, escolher um cliente conhecido já preenche o contato.
$('pCliente').onchange = () => { if ($('pContato').value) return; const n = chaveNome($('pCliente').value), l = D.clientes.filter(c => chaveNome(c.nome) === n); if (l.length === 1) { $('pContato').value = l[0].telefone || l[0].instagram; setTimeout(() => document.activeElement === $('pContato') && $('pContato').select()) } };
