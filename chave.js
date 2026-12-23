// Página em que o comprador pega a chave.
const el = i => document.getElementById(i), alto = () => innerWidth <= 1000;
if (!Cena(el('cena'), { de: .16, ate: 1, seg: 11, giro: true, centro: () => alto() ? [0, .02] : [.46, .02], escala: () => alto() ? 1.25 : Math.min(1.55, .92 * innerWidth / innerHeight) })) el('cena').replaceWith(Object.assign(new Image(), { src: '/marca-3d.png', alt: '', className: 'fixa' }));
el('f').onsubmit = async v => {
  v.preventDefault(); const erro = t => { el('e').textContent = t; el('e').hidden = false }; el('e').hidden = true; el('v').disabled = true;
  try {
    const r = await fetch('/api/chave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: el('m').value }) }), j = await r.json(); if (!r.ok) return erro(j.erro);
    el('f').hidden = true; el('r').hidden = false; el('i').onclick = () => location.href = '/#' + j.chaves[0];
    for (const c of j.chaves) { const d = document.createElement('div'), b = document.createElement('b'), t = document.createElement('button'); d.className = 'cod'; b.textContent = c; t.textContent = 'Copiar'; t.onclick = async () => { try { await navigator.clipboard.writeText(c); t.textContent = 'Copiada' } catch { t.textContent = 'Selecione e copie' } setTimeout(() => t.textContent = 'Copiar', 1800) }; d.append(b, t); el('k').append(d) }
  } catch { erro('Sem conexão. Confira sua internet e tente de novo.') } finally { el('v').disabled = false }
};
