// Painel com os números e gráficos dos pedidos. Pedidos cancelados não entram.
let metrica = 'n';
// A peça do topo é um gráfico: a altura impressa é a parte dos pedidos já entregue. O desenho é criado uma vez e reaproveitado.
let palco = null;
function montaPalco(v) {
  if (!palco) { const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); palco = { cv }; $('palco').prepend(cv); palco.c = Cena(cv, { de: 0, ate: v, seg: 4.5, escala: () => cv.clientWidth < 500 ? 1.15 : 1.35 }); if (!palco.c) { palco.cv = Object.assign(new Image(), { src: 'marca-3d.png', alt: '' }); cv.replaceWith(palco.cv) } }
  else { $('palco').prepend(palco.cv); palco.c?.ate(v) }
}
const MES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const chave = (a, m) => { const d = new Date(a, m, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` };
const area = (v, w, h, max) => { const x = i => v.length < 2 ? w / 2 : i / (v.length - 1) * w, y = n => h - n / (max || 1) * h; const l = v.map((n, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(n).toFixed(1)}`).join(''); return { l, a: `${l}L${x(v.length - 1).toFixed(1)} ${h}L0 ${h}Z`, x, y } };
function compara(a, b, mes) { const d = a - b; if (!a && !b) return `Nenhum em ${mes} também`; return d === 0 ? `Igual a ${mes}` : `<i class="${d > 0 ? 'sobe' : 'cai'}">${d > 0 ? '▲' : '▼'} ${dec(Math.abs(d), 0)}</i> ${d > 0 ? 'a mais' : 'a menos'} que ${mes}${b ? ` (${d > 0 ? '+' : '−'}${dec(Math.abs(d) / b * 100, 0)}%)` : ''}` }
function telaPainel() {
  const P = D.pedidos.filter(p => p.status !== 'cancelado'), ag = new Date(), A = ag.getFullYear(), Mm = ag.getMonth(), k0 = chave(A, Mm), k1 = chave(A, Mm - 1), mesAnt = MES[(Mm + 11) % 12];
  const doMes = k => P.filter(p => p.data.startsWith(k)), a = doMes(k0), b = doMes(k1), q = s => P.filter(p => p.status === s).length;
  const ult = Array.from({ length: 12 }, (_, i) => { const d = new Date(A, Mm - 11 + i, 1), k = chave(d.getFullYear(), d.getMonth()), l = doMes(k); return { k, nome: MES[d.getMonth()], ano: d.getFullYear(), n: l.length, v: l.reduce((s, p) => s + valorDe(p), 0), l: l.reduce((s, p) => s + lucroDe(p), 0) } });
  let ac = P.filter(p => p.data.slice(0, 7) < ult[0].k).length; const acum = ult.map(x => ac += x.n);
  const ab = P.filter(aberto), fila = ab.reduce((s, p) => s + p.h * p.qtd, 0), atr = P.filter(atrasado).length, ent = q('entregue'), pc = P.length ? ent / P.length * 100 : 0;
  // a frase do topo diz o que importa agora
  const ordem = P.filter(p => p.prazo && aberto(p)).sort((x, y) => x.prazo.localeCompare(y.prazo)), px = ordem[0], horas = fila >= 1 ? ` e ${plural(Math.round(fila), 'hora', 'horas')} de impressão` : '';
  const titulo = !P.length ? 'Tudo pronto para o primeiro pedido' : ab.length ? `${plural(ab.length, 'pedido', 'pedidos')}${horas} pela frente` : 'Nenhum pedido esperando impressão';
  const frase = !P.length ? 'Calcule quanto custa uma peça ou anote um pedido. Os gráficos começam a se formar sozinhos.' : px ? `${atr ? `<i class="cai">${plural(atr, 'atrasado', 'atrasados')}.</i> ` : ''}O próximo é ${esc(px.produto)}, de ${esc(px.cliente)}, ${px.prazo < hoje() ? 'que era para' : 'para'} ${px.prazo === hoje() ? 'hoje' : dia(px.prazo)}.` : 'Bom momento para calcular uma peça nova.';
  // barras por mês
  const fm = metrica === 'n' ? v => dec(v, 0) : v => brl(v), curto = v => metrica === 'n' ? dec(v, 0) : Math.abs(v) >= 1000 ? dec(v / 1000) + ' mil' : dec(v, 0), mx = Math.max(...ult.map(x => x[metrica]), 1);
  const barras = ult.map((x, i) => `<div class="cap ${i === 11 ? 'at' : ''}" tabindex="0" data-dica="${x.nome} de ${x.ano}: ${fm(x[metrica])}${metrica === 'n' ? (x.n === 1 ? ' pedido' : ' pedidos') : ''}"><span>${x[metrica] ? curto(x[metrica]) : ''}</span><div><i style="height:${Math.max(0, x[metrica]) / mx * 100}%"></i></div><small>${x.nome.slice(0, 3)}</small></div>`).join('');
  // ritmo: acumulado por dia, este mês e o anterior
  const dias = (l, n) => { let s = 0; return Array.from({ length: n }, (_, i) => s += l.filter(p => +p.data.slice(8, 10) === i + 1).length) }, nA = new Date(A, Mm, 0).getDate(), hj = ag.getDate(), vA = dias(b, nA), vH = dias(a, hj), W = 520, H = 170, mr = Math.max(...vA, ...vH, 4), X = i => i / 30 * W, Y = v => H - v / mr * H;
  const cam = v => v.map((n, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(n).toFixed(1)}`).join(''), passo = Math.ceil(mr / 4);
  const ritmo = `<svg viewBox="-34 -14 ${W + 48} ${H + 40}" role="img" aria-label="Pedidos acumulados por dia: ${a.length} neste mês até o dia ${hj}, ${b.length} no mês anterior inteiro">${[0, 1, 2, 3, 4].map(i => i * passo).filter(v => v <= mr).map(v => `<path d="M0 ${Y(v)}H${W}" stroke="var(--linha)"/><text x="-8" y="${Y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${[1, 10, 20, 31].map(d => `<text x="${X(d - 1)}" y="${H + 20}" text-anchor="middle">${d}</text>`).join('')}<path d="${cam(vH)}L${X(hj - 1)} ${H}L0 ${H}Z" fill="url(#gz)"/><path d="${cam(vA)}" fill="none" stroke="var(--aco)" stroke-width="2" stroke-dasharray="5 5"/><path d="${cam(vH)}" fill="none" stroke="var(--gelo)" stroke-width="2.5"/><circle cx="${X(hj - 1)}" cy="${Y(vH.at(-1))}" r="5" fill="var(--gelo)" stroke="var(--fundo)" stroke-width="2"/>${Array.from({ length: 31 }, (_, i) => `<rect x="${X(i) - W / 60}" y="0" width="${W / 30}" height="${H}" fill="transparent" data-dica="Até o dia ${i + 1}: ${i < hj ? vH[i] + ' neste mês, ' : ''}${vA[Math.min(i, nA - 1)]} no mês anterior"/>`).join('')}</svg>`;
  const sit = ['novo', 'fazendo', 'pronto', 'entregue'].map(s => [s, q(s)]);
  const prox = P.filter(p => p.prazo && p.status !== 'entregue').sort((x, y) => x.prazo.localeCompare(y.prazo)).slice(0, 5);
  const top = Object.values(P.reduce((o, p) => { const k = sem(p.produto).trim(); (o['_' + k] ||= { nome: p.produto, n: 0 }).n += p.qtd; return o }, {})).sort((x, y) => y.n - x.n).slice(0, 5);
  const pouco = D.filamentos.filter(f => f.resta < f.aviso).sort((x, y) => x.resta - y.resta).slice(0, 4);
  const receber = P.filter(p => !p.pago).reduce((s, p) => s + valorDe(p), 0), nT = P.length || 1;
  $('bento').innerHTML = `<svg width="0" height="0" style="position:absolute"><defs><linearGradient id="gz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#58a6e6" stop-opacity=".28"/><stop offset="1" stop-color="#58a6e6" stop-opacity="0"/></linearGradient></defs></svg>
  <div class="frente"><div class="fala"><h1>${titulo}</h1><p>${frase}</p><div class="acoes"><button class="pri" data-novo-pedido>Novo pedido</button><button data-ir="calc">Calcular uma peça</button></div></div>
    <figure id="palco"><figcaption>${P.length ? `<b>${dec(pc, 0)}% entregue</b>${ent} de ${plural(P.length, 'pedido', 'pedidos')}` : 'A peça cresce a cada pedido entregue'}</figcaption></figure></div>
  <dl class="faixa"><div><dt>Pedidos em ${MES[Mm]}<small>${compara(a.length, b.length, mesAnt)}</small></dt><dd>${a.length}</dd></div><div><dt>Total de pedidos<small>desde o começo</small></dt><dd>${P.length}</dd></div>
    <div><dt>Para fazer<small>contando os começados</small></dt><dd>${ab.length}</dd></div><div><dt>Não começaram<small>${atr ? `<i class="cai">${plural(atr, 'pedido atrasado', 'pedidos atrasados')}</i>` : 'nenhum atrasado'}</small></dt><dd>${q('novo')}</dd></div></dl>
  <div class="quadra">
  <div class="c8"><div class="ch2"><h2>Mês a mês</h2><select id="metrica" aria-label="O que mostrar"><option value="n">Pedidos</option><option value="v">Valor vendido</option><option value="l">Lucro estimado</option></select></div><div class="caps">${barras}</div></div>
  <div class="c4 contas"><div class="ch2"><h2>Dinheiro em ${MES[Mm]}</h2></div><p>Valor vendido<b>${brl(ult[11].v)}</b></p><p>Lucro estimado<b>${brl(ult[11].l)}</b></p><p>A receber, no total<b>${brl(receber)}</b></p></div>
  <div class="c7 linhas"><div class="ch2"><h2>Ritmo do mês</h2><p class="leg"><i></i>${MES[Mm]} <i class="pt"></i>${mesAnt}</p></div>${ritmo}</div>
  <div class="c5"><div class="ch2"><h2>Próximas entregas</h2></div>${prox.map(p => `<button class="lin" data-pd="${esc(p.id)}"><span><b>${esc(p.produto)}</b><small>${esc(p.cliente)}</small></span><i class="tag ${atrasado(p) ? 'ruim' : ''}">${atrasado(p) ? 'Era para ' : p.prazo === hoje() ? 'Hoje' : ''}${p.prazo === hoje() ? '' : dia(p.prazo)}</i></button>`).join('') || '<p class="nada">Nenhum pedido com data de entrega.</p>'}</div>
  <div class="c4"><h2>Situação dos pedidos</h2><div class="pilha" aria-hidden="true">${sit.filter(x => x[1]).map(([s, n]) => `<i class="st-${s}" style="flex:${n / nT}" data-dica="${STATUS[s]}: ${n}"></i>`).join('') || '<i style="flex:1;background:var(--sup)"></i>'}</div><ul class="leg4">${sit.map(([s, n]) => `<li><i class="st-${s}"></i>${STATUS[s]}<b>${n}</b></li>`).join('')}</ul></div>
  <div class="c4"><h2>Peças mais pedidas</h2><ul class="top">${top.map(t => `<li>${esc(t.nome)}<b>${t.n}</b></li>`).join('')}</ul>${top.length ? '' : '<p class="nada">Aparece aqui depois dos primeiros pedidos.</p>'}</div>
  <div class="c4"><h2>Filamento acabando</h2>${pouco.map(f => `<button class="lin" data-ir="filamentos">${carretel(f.hex, f.resta / f.peso)}<span><b>${esc(f.cor)}</b><small>${esc(f.material)}, ${esc(f.marca)}</small></span><i class="tag ruim">${dec(f.resta, 0)} g</i></button>`).join('') || `<p class="nada">${D.filamentos.length ? 'Estoque em dia.' : 'Cadastre seus filamentos para acompanhar o estoque.'}</p>`}</div></div>`;
  montaPalco(P.length ? Math.max(.07, pc / 100) : .07);
  $('metrica').value = metrica;
}
$('bento').onchange = e => { if (e.target.id === 'metrica') { metrica = e.target.value; telaPainel(); $('metrica').focus() } };
$('bento').onclick = e => { const d = e.target.closest('button')?.dataset; if (d?.pd) abrirPedido(D.pedidos.find(p => p.id === d.pd)); if (d?.ir) aba(d.ir) };
