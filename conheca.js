// Página de vendas: conta de exemplo, botão fixo no celular e pixel da Meta (só com o ok do visitante).
const $ = id => document.getElementById(id), rs = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
function conta() {
  const g = +$('g').value, h = +$('h').value, k = +$('k').value, l = +$('l').value, m = Math.round(h % 1 * 60);
  $('oG').value = g + ' g'; $('oH').value = Math.floor(h) + ' h' + (m ? ` ${m} min` : ''); $('oK').value = rs(k); $('oL').value = l + '%';
  const F = g / 1000 * k, E = .095 * h, D = .683 * h, R = (F + E + D) * .05, C = F + E + D + R, V = C * (1 + l / 100);
  $('rF').textContent = rs(F); $('rE').textContent = rs(E); $('rD').textContent = rs(D); $('rR').textContent = rs(R); $('rC').textContent = rs(C); $('rV').textContent = rs(V); $('rS').textContent = `Sobram ${rs(V - C)} por peça`;
}
for (const i of ['g', 'h', 'k', 'l']) $(i).oninput = conta; conta();

const PIXEL = '1172902742328097'; let ligado = false;
const lembra = v => { try { if (v) localStorage.setItem('pyl-pixel', v); return localStorage.getItem('pyl-pixel') } catch { return null } };
function ligaPixel() {
  if (ligado) return; ligado = true;
  const f = window.fbq = function () { f.callMethod ? f.callMethod.apply(f, arguments) : f.queue.push(arguments) }; window._fbq = f; f.push = f; f.loaded = true; f.version = '2.0'; f.queue = [];
  const s = document.createElement('script'); s.async = true; s.src = 'https://connect.facebook.net/en_US/fbevents.js'; document.head.append(s);
  fbq('init', PIXEL); fbq('track', 'PageView'); fbq('track', 'ViewContent', { content_name: 'ProYou Lab', value: 69.9, currency: 'BRL' });
}
const escolha = lembra(); if (escolha === 'sim') ligaPixel(); else if (!escolha) $('aviso').hidden = false;
$('aviso').onclick = e => { const c = e.target.dataset.c; if (!c) return; lembra(c); $('aviso').hidden = true; if (c === 'nao' && ligado) return location.reload(); if (c === 'sim') ligaPixel() };
$('muda').onclick = () => { $('aviso').hidden = false };
// Leva os dados do anúncio (fbclid, utm_…) para a página de pagamento, para a venda ser ligada ao anúncio.
for (const a of document.querySelectorAll('[data-compra]')) {
  const u = new URL(a.href); for (const [k, v] of new URLSearchParams(location.search)) if (/^(utm_\w+|fbclid)$/.test(k)) u.searchParams.set(k, v.slice(0, 300)); a.href = u;
}
new IntersectionObserver(([e]) => $('fixo').classList.toggle('vis', !e.isIntersecting)).observe(document.querySelector('.abre .bt'));
