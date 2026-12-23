// Versão para navegador: faz o papel do programa do Windows (dados, ativação, cópia de segurança), falando com o servidor.
if (!window.app3d) {
  const pede = (u, o = {}) => fetch(u, { ...o, headers: { 'content-type': 'application/json', ...o.headers } });
  const posta = (u, b) => pede(u, { method: 'POST', body: JSON.stringify(b || {}) });
  let rev = 0, base = null, sujo = 0, salvo = 0, enviando = null, avisaMudou = () => {}, fora = false, trocar = null;
  const guarda = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v) } catch {} }, le = k => { try { return localStorage.getItem(k) } catch { return null } };
  const copia = x => x == null ? x : JSON.parse(JSON.stringify(x)), igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* ---------- junta o que mudou aqui com o que mudou em outro aparelho ---------- */
  function juntar(antes, meu, deles) {
    if (!deles) return meu; const b = antes || {}, r = { ...deles, v: 1, cfg: { ...deles.cfg } };
    for (const k in meu.cfg) if (!igual(meu.cfg[k], b.cfg?.[k])) r.cfg[k] = meu.cfg[k];
    for (const [t, id] of [['pedidos', 'id'], ['filamentos', 'id'], ['clientes', 'id'], ['salvos', 't']]) {
      const M = new Map((meu[t] || []).map(x => [x[id], x])), B = new Map((b[t] || []).map(x => [x[id], x])), l = [];
      for (const d of deles[t] || []) {
        const m = M.get(d[id]), a = B.get(d[id]); M.delete(d[id]);
        if (!m) { if (!a || !igual(a, d)) l.push(d) } // apagado aqui, a não ser que tenha mudado lá
        else if (igual(m, a)) l.push(d); else if (!a || igual(d, a)) l.push(m);
        else l.push(t === 'filamentos' ? { ...m, resta: Math.max(0, Math.round((m.resta + d.resta - a.resta) * 100) / 100) } : { ...d, ...Object.fromEntries(Object.entries(m).filter(([k, v]) => !igual(v, a[k]))) });
      }
      for (const [k, m] of M) if (!B.has(k) || !igual(m, B.get(k))) l.push(m); // novo aqui, ou apagado lá mas mudado aqui
      r[t] = t === 'salvos' ? l.sort((x, y) => y.t - x.t) : l;
    }
    // dois pedidos criados ao mesmo tempo não podem ficar com o mesmo número
    const antigos = new Set((deles.pedidos || []).map(p => p.id)), nums = new Set(r.pedidos.filter(p => antigos.has(p.id)).map(p => p.n)); r.seq = Math.max(meu.seq || 0, deles.seq || 0);
    for (const p of r.pedidos) if (!antigos.has(p.id)) { if (nums.has(p.n)) p.n = ++r.seq; nums.add(p.n) }
    return r;
  }
  // Troca os dados sem trocar os objetos, para não atrapalhar uma janela aberta.
  function aplicar(d) {
    const n = arrumar(copia(d)); n.clientes ||= [];
    for (const t of ['pedidos', 'filamentos', 'clientes']) { const v = new Map((D[t] || []).map(x => [x.id, x])); D[t] = n[t].map(x => { const o = v.get(x.id); if (!o) return x; for (const k in o) if (!(k in x)) delete o[k]; return Object.assign(o, x) }) }
    D.salvos = n.salvos; D.seq = n.seq; Object.assign(D.cfg, n.cfg); avisaMudou();
  }

  /* ---------- salvar ---------- */
  function saiu(motivo) { if (fora) return; fora = true; document.querySelectorAll('dialog[open]').forEach(d => d.close()); telaAtivar({ online: true, motivo, codigo: '', versao: '' }) }
  async function envia() {
    while (salvo !== sujo) {
      const v = sujo, t = JSON.stringify(D); let r;
      try { r = await pede('/api/dados', { method: 'PUT', body: t, headers: { 'x-rev': rev }, keepalive: t.length < 60000 }) } catch { return false }
      if (r.ok) { rev = (await r.json()).rev; base = JSON.parse(t); salvo = v; if (sujo === v) guarda('pendente', null) }
      else if (r.status === 409) { const j = await r.json(), m = juntar(base, copia(D), j.dados); rev = j.rev; base = j.dados; aplicar(m) }
      else if (r.status === 401) { saiu((await r.json()).erro); return false }
      else return false;
    }
    return true;
  }
  let relogio, espera = [];
  const agora = () => { clearTimeout(relogio); relogio = 0; const l = espera; espera = []; enviando ||= envia().finally(() => enviando = null); enviando.then(ok => { l.forEach(f => f(ok)); if (ok && salvo !== sujo && !relogio) agora() }) };
  const gravar = t => { sujo++; guarda('pendente', JSON.stringify({ base, dados: JSON.parse(t) })); return new Promise(r => { espera.push(r); clearTimeout(relogio); relogio = setTimeout(agora, 350) }) };
  async function atualizar() {
    if (fora || !D || enviando) return; if (salvo !== sujo) return agora();
    try { const r = await pede('/api/dados?rev=' + rev); if (r.status === 401) return saiu((await r.json()).erro); if (r.status !== 200) return; const j = await r.json(); if (enviando) return; const m = salvo !== sujo ? juntar(base, copia(D), j.dados) : j.dados; rev = j.rev; base = j.dados; aplicar(m) } catch {}
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (relogio) agora() } else atualizar() });
  addEventListener('online', atualizar); setInterval(() => document.hidden || atualizar(), 60000);
  addEventListener('beforeunload', e => { if (salvo !== sujo) { agora(); e.preventDefault() } });

  /* ---------- entrada ---------- */
  const quando = d => new Date(d).toLocaleDateString('pt-BR');
  async function ativar(chave) {
    let r, j; try { r = await posta('/api/entrar', { chave, tirar: trocar }); j = await r.json() } catch { return { motivo: 'rede' } } finally { trocar = null }
    if (r.ok) { location.reload(); return { ok: true } }
    if (j.erro !== 'limite') return { motivo: j.erro };
    $('aAparelhos').innerHTML = j.aparelhos.map(a => `<p><span>${esc(a.nome)}<small>Usado em ${quando(a.visto)}</small></span><button type="button" data-tirar="${esc(a.id)}">Desconectar</button></p>`).join(''); $('aAparelhos').hidden = false;
    return { motivo: 'aparelhos', max: j.max };
  }
  function telaAparelhos(l, max) { $('apLista').innerHTML = l.map(a => `<p><span>${esc(a.nome)}<small>${a.este ? 'Este aparelho' : 'Usado em ' + quando(a.visto)}</small></span><button type="button" data-sai="${esc(a.id)}" data-este="${a.este ? 1 : ''}">${a.este ? 'Sair' : 'Desconectar'}</button></p>`).join(''); if (max) $('apMax').textContent = max }

  window.app3d = {
    web: true, gravar, ativar, copiado: async () => '', aoVerificar() {}, aoAtualizar() {}, aoTarifas() {}, procurar() {}, atualizar() {},
    aoMudar: f => avisaMudou = f, copiar: t => navigator.clipboard.writeText(t),
    async ler(id) { try { const r = await pede('/api/modelo?id=' + id); return r.ok ? await r.json() : null } catch { return { rede: true } } },
    contato(q, v) { const u = q === 'zap' && /^\d{8,15}$/.test(v) ? 'https://wa.me/' + (v.length === 10 || v.length === 11 ? '55' + v : v) : q === 'insta' && /^[a-z0-9._]{1,30}$/.test(v) ? `https://www.instagram.com/${v}/` : ''; if (u) window.open(u, '_blank', 'noopener') },
    async exportar(t) {
      const f = new File([t], `ProYou Lab ${hoje()}.json`, { type: 'application/json' });
      if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) try { await navigator.share({ files: [f] }); return 'ok' } catch (e) { if (e.name === 'AbortError') return '' }
      const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return 'ok';
    },
    importar: () => new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = async () => r(i.files[0] ? await i.files[0].text() : ''); i.oncancel = () => r(''); i.click() }),
    async inicio() {
      let r, j, tarifas; try { [r, tarifas] = await Promise.all([pede('/api/inicio'), pede('tarifas.json').then(x => x.json())]); j = await r.json() } catch { return { semRede: true } }
      if (r.status === 401) return { bloqueado: true, online: true, motivo: j.erro, codigo: '', versao: '' }; if (!r.ok) return { semRede: true };
      rev = j.rev; base = j.dados; let dados = j.dados, p = null; try { p = JSON.parse(le('pendente')) } catch {}
      // havia mudança que não chegou ao servidor (caiu a internet, fechou a página)
      if (Array.isArray(p?.dados?.pedidos) && le('dono') === j.nome + '|' + j.aparelhos.find(a => a.este)?.id) { dados = juntar(p.base, p.dados, j.dados); sujo++; setTimeout(agora, 500) } else guarda('pendente', null);
      guarda('dono', j.nome + '|' + j.aparelhos.find(a => a.este)?.id); telaAparelhos(j.aparelhos, j.max); $('apChave').textContent = j.chave;
      return { versao: '', licenca: { nome: j.nome }, tarifas, estado: { fase: 'nada' }, dados: copia(dados) };
    }
  };

  /* ---------- textos e cartões que só existem no site ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('web', 'abrindo'); $('link').placeholder = 'Cole o link do MakerWorld'; document.querySelectorAll('[data-so-pc]').forEach(e => e.hidden = true); document.querySelectorAll('[data-so-web]').forEach(e => e.hidden = false);
    $('aAparelhos').onclick = e => { const id = e.target.dataset.tirar; if (id) { trocar = id; $('aAparelhos').hidden = true; $('fAtiva').requestSubmit() } };
    $('apLista').onclick = async e => {
      const d = e.target.dataset; if (!d.sai || !await confirmar(d.este ? 'Sair deste aparelho?' : 'Desconectar este aparelho?', 'Os dados continuam guardados. Para voltar, é só colar a chave de novo.', d.este ? 'Sair' : 'Desconectar')) return;
      if (d.este && salvo !== sujo && !await gravar(JSON.stringify(D))) return avisar('Ainda não consegui salvar tudo. Confira sua internet antes de sair.');
      try { const r = await posta('/api/desconectar', { id: d.sai }); if (!r.ok) throw 0; if (d.este) { salvo = sujo; guarda('pendente', null); return location.reload() } telaAparelhos((await r.json()).aparelhos) } catch { avisar('Não consegui agora. Confira sua internet.') }
    };
    $('apCopiar').onclick = async e => { try { await navigator.clipboard.writeText($('apChave').textContent); e.target.textContent = 'Copiada' } catch { e.target.textContent = 'Não copiou' } setTimeout(() => e.target.textContent = 'Copiar chave', 1800) };
    $('apagarTudo').onclick = async () => {
      if (!await confirmar('Apagar tudo do servidor?', 'Pedidos, clientes, filamentos e ajustes são apagados em todos os seus aparelhos. Não dá para desfazer. Salve um backup antes, se quiser guardar.', 'Apagar tudo')) return;
      try { const r = await posta('/api/apagar'); if (!r.ok) throw 0; salvo = sujo; guarda('pendente', null); location.reload() } catch { avisar('Não consegui apagar agora. Confira sua internet.') }
    };
    const k = decodeURIComponent(location.hash).match(/PYL(-[2-9A-HJ-NP-Z]{5}){3}/i); if (k) { $('aChave').value = k[0].toUpperCase(); history.replaceState(null, '', location.pathname) }
  });
}
