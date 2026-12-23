// Utilidades, dados guardados e janelas de confirmação.
const $ = id => document.getElementById(id), brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dec = (v, n = 1) => v.toLocaleString('pt-BR', { maximumFractionDigits: n });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const tempo = s => { const m = Math.round(s / 60); return (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60) + ' min' };
const cor = c => /^#[0-9a-f]{6}([0-9a-f]{2})?$|^#[0-9a-f]{3}$/i.test(c || '') ? c : '#8b98a8';
const plural = (n, um, mais) => `${dec(n, 0)} ${n === 1 ? um : mais}`;
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sem = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// datas locais em AAAA-MM-DD
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hoje = () => iso(new Date()), dia = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + (s.slice(0, 4) !== hoje().slice(0, 4) ? '/' + s.slice(0, 4) : '') : '';

let D = null; // { v, seq, cfg, salvos, filamentos, pedidos, clientes }
function arrumar(d) {
  const o = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, l = x => Array.isArray(x) ? x.filter(y => y && typeof y === 'object') : [], c = o(d?.cfg);
  const r = { v: 1, cfg: { ...structuredClone(PADRAO), ...c, mats: { ...PADRAO.mats, ...o(c.mats) } }, salvos: l(d?.salvos),
    filamentos: l(d?.filamentos).filter(f => f.id).map(f => ({ ...f, id: String(f.id), preco: num(f.preco), peso: num(f.peso) || 1000, resta: num(f.resta), aviso: num(f.aviso) })),
    pedidos: l(d?.pedidos).filter(p => p.id && /^\d{4}-\d\d-\d\d$/.test(p.data)).map(p => ({ ...p, id: String(p.id), n: num(p.n), qtd: num(p.qtd) || 1, valor: num(p.valor), custo: num(p.custo), taxa: num(p.taxa), h: num(p.h), uso: l(p.uso), status: STATUS[p.status] ? p.status : 'novo' })) };
  // primeira vez com a aba Clientes: aproveita os pedidos que já estavam entregues e pagos
  r.clientes = Array.isArray(d?.clientes) ? l(d.clientes).filter(c => c.id && c.nome).map(c => ({ ...c, id: String(c.id), nome: String(c.nome), telefone: String(c.telefone || ''), instagram: String(c.instagram || ''), obs: String(c.obs || '') })) : null;
  r.seq = Math.max(num(d?.seq), 0, ...r.pedidos.map(p => p.n));
  if (!IMPRESSORAS[r.cfg.imp]) r.cfg.imp = 'A1'; if (!BANDEIRAS[r.cfg.band]) r.cfg.band = 'verde'; if (!/^[A-Z]{2}$/.test(r.cfg.uf)) r.cfg.uf = 'PA';
  return r;
}
async function guardar() { const ok = await app3d.gravar(JSON.stringify(D)).catch(() => false); if (!ok) avisar(app3d.web ? 'Sem conexão com o servidor. Suas mudanças ficaram neste aparelho e vão ser enviadas quando a internet voltar.' : 'Não consegui salvar no disco. Confira se há espaço livre.'); return ok }

let tAviso; function avisar(t) { const a = $('aviso'); a.textContent = t; if (a.matches(':popover-open')) a.hidePopover(); a.showPopover(); clearTimeout(tAviso); tAviso = setTimeout(() => a.hidePopover(), 4500) }
function confirmar(tit, txt, ok) { $('sTit').textContent = tit; $('sTxt').textContent = txt; $('sOk').textContent = ok; const d = $('dSim'); d.returnValue = ''; d.showModal(); return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'sim'), { once: true })) }
document.addEventListener('click', e => { if (e.target.closest('[data-fecha]')) e.target.closest('dialog').close() });

// dica ao passar o mouse ou focar em um gráfico
const mostraDica = (el, x, y) => { const d = $('dica'); d.hidden = !el; if (!el) return; d.textContent = el.dataset.dica; const r = d.getBoundingClientRect(); d.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x - r.width / 2)) + 'px'; d.style.top = Math.max(8, y - r.height - 14) + 'px' };
document.addEventListener('pointermove', e => mostraDica(e.target.closest?.('[data-dica]'), e.clientX, e.clientY));
document.addEventListener('focusin', e => { const el = e.target.closest?.('[data-dica]'), r = el?.getBoundingClientRect(); mostraDica(el, r ? r.x + r.width / 2 : 0, r?.y || 0) });
