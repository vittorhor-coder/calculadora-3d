// Só contas, sem tela.
const PADRAO = { uf: 'PA', dist: 0, band: 'verde', usaConta: false, kwhConta: 1.3,
  mats: { PLA: 100, PETG: 100, TPU: 140, ABS: 100, ASA: 130, PVA: 350, PC: 200, PA: 300 },
  imp: 'A1', impPreco: 2915, impVida: 5000, manut: 0.1, watts: '', min: 0, hora: 20, emb: 0, falha: 5, taxa: 0, lucro: 100 };
const num = v => { const n = parseFloat(v); return isFinite(n) && n > 0 ? n : 0 };

// Gramas em um metro de filamento de 1,75 mm: área do fio (mm²) × densidade (g/cm³).
const DENSIDADE = { PLA: 1.24, PETG: 1.27, TPU: 1.21, ABS: 1.04, ASA: 1.07, PVA: 1.23, PC: 1.2, PA: 1.14 };
const gPorMetro = m => Math.PI * (1.75 / 2) ** 2 * (DENSIDADE[m] || 1.24);

// Impostos "por dentro": ICMS sobre tudo, PIS/COFINS fora a parte do ICMS.
const comImposto = (tarifa, icms) => tarifa / ((1 - icms / 100) * (1 - PIS_COFINS / 100));
function precoKwh(c) {
  if (c.usaConta) return num(c.kwhConta);
  const e = ESTADOS[c.uf], d = e.d[c.dist] || e.d[0];
  return comImposto(d[1] + BANDEIRAS[c.band][1], e.icms);
}
// "PLA-CF", "PLA Silk", "PETG HF", "PA6" caem no material base.
function base(tipo, mats) {
  const t = String(tipo || 'PLA').toUpperCase();
  return Object.keys(mats).sort((a, b) => b.length - a.length).find(m => t.startsWith(m)) || (/^PET|^PCTG/.test(t) ? 'PETG' : 'PLA');
}
function consumo(c, tipos) {
  if (num(c.watts)) return { w: num(c.watts), est: false };
  const t = IMPRESSORAS[c.imp].w; let w = 0, est = false;
  for (const m of tipos) {
    const k = m === 'ASA' ? 'ABS' : m, v = t[k] || (['ABS', 'PC', 'PA'].includes(k) ? (t.ABS || t.PC || t.PLA * 1.6) : k === 'PETG' ? t.PLA * 1.15 : t.PLA);
    if (v > w) { w = v; est = !t[k] || m === 'ASA' }
  }
  return { w: w || t.PLA, est };
}
// fil: [{tipo, g, preco por kg (opcional)}] de uma impressão; horas: tempo de uma impressão
function calcular(c, fil, horas, pecas, vezes) {
  pecas = Math.max(1, Math.floor(num(pecas))); vezes = Math.max(1, Math.floor(num(vezes)));
  const g = {}; for (const f of fil) { const m = base(f.tipo, c.mats); g[m] = (g[m] || 0) + f.g }
  const { w, est } = consumo(c, Object.keys(g)), kwh = w * horas / 1000, un = 1 / pecas;
  const p = {
    filamento: fil.reduce((s, f) => s + f.g / 1000 * (f.preco ?? num(c.mats[base(f.tipo, c.mats)])), 0) * un,
    energia: kwh * precoKwh(c) * un,
    desgaste: horas * (num(c.impPreco) / Math.max(1, num(c.impVida)) + num(c.manut)) * un
  };
  p.falhas = (p.filamento + p.energia + p.desgaste) * num(c.falha) / 100;
  p.trabalho = num(c.min) / 60 * num(c.hora) * un;
  p.extras = num(c.emb);
  const custo = Object.values(p).reduce((a, b) => a + b, 0);
  const venda = custo * (1 + num(c.lucro) / 100) / (1 - Math.min(90, num(c.taxa)) / 100);
  return { p, custo, venda, lucro: custo * num(c.lucro) / 100, w, est, kwh, g, horas, pecas, vezes, n: pecas * vezes };
}
// Converte a resposta do MakerWorld no que a calculadora usa.
function lerModelo(d) {
  const perfis = (d.instances || []).map(i => {
    const inf = i.extention?.modelInfo || {}, conv = f => (f || []).map(x => ({ tipo: x.type, cor: x.color, g: num(x.usedG) }));
    const acerta = (fil, peso) => { // os gramas por cor vêm arredondados; ajusta para fechar com o peso da placa
      const s = fil.reduce((a, f) => a + f.g, 0);
      if (!s) return [{ tipo: fil[0]?.tipo || 'PLA', cor: fil[0]?.cor, g: peso }];
      return peso ? fil.map(f => ({ ...f, g: f.g * peso / s })) : fil;
    };
    let placas = (inf.plates || []).filter(p => num(p.prediction) || num(p.weight)).map((p, k) => ({
      nome: p.name || 'Placa ' + (p.index || k + 1), s: num(p.prediction), g: num(p.weight),
      fil: acerta(conv(p.filaments?.length ? p.filaments : i.instanceFilaments), num(p.weight)) }));
    if (!placas.length && (num(i.weight) || num(i.prediction))) placas = [{ nome: 'Impressão completa', s: num(i.prediction), g: num(i.weight), fil: acerta(conv(i.instanceFilaments), num(i.weight)) }];
    return { id: i.id, nome: i.titleTranslated || i.title || 'Perfil ' + i.id, placas,
      imps: [inf.compatibility, ...(inf.otherCompatibility || [])].map(x => x?.devProductName).filter(Boolean) };
  }).filter(p => p.placas.length);
  return { id: d.id, nome: d.titleTranslated || d.title || 'Modelo ' + d.id, foto: d.coverUrl, licenca: d.license || '', padrao: d.defaultInstanceId, perfis };
}
