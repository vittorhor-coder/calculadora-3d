// Licença por computador. A chave é assinada pelo gerador do dono; aqui só existe a parte pública, que confere mas não cria chaves.
const crypto = require('crypto'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path');
const PUBLICA = {"kty":"EC","x":"z0TdXHjWRrjbctiQ0206ch0lgxrEO0h8_F79BsHkpmk","y":"DBXx7pyZraln_eK-gAbz-DBbD4Y90cqbhDXfm9jz2L8","crv":"P-256"};
const LETRAS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const confere = c => LETRAS[[...c.slice(0, 9)].reduce((s, l, i) => s + LETRAS.indexOf(l) * (2 * i + 1), 0) % 32];
function codigoDe(id) { const h = crypto.createHash('sha256').update('proyou-lab:' + id).digest(); let c = ''; for (let i = 0; i < 9; i++) c += LETRAS[h[i] % 32]; c += confere(c); return c.slice(0, 5) + '-' + c.slice(5) }
// Identidade do Windows. Se não der para ler, usa um número guardado e não trava quem já tem licença.
let lido = null;
function maquina(pasta) {
  if (lido) return lido;
  try {
    let id = '';
    if (process.platform === 'win32') id = execFileSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'reg.exe'), ['query', 'HKLM\\SOFTWARE\\Microsoft\\Cryptography', '/v', 'MachineGuid', '/reg:64'], { windowsHide: true, timeout: 8000, encoding: 'utf8' }).match(/MachineGuid\s+REG_SZ\s+(\S+)/)?.[1];
    else id = fs.readFileSync('/etc/machine-id', 'utf8').trim();
    if (id) return lido = { codigo: codigoDe(id), certo: true };
  } catch {}
  const a = path.join(pasta, 'maquina.txt'); let id; try { id = fs.readFileSync(a, 'utf8') } catch { id = crypto.randomUUID(); try { fs.writeFileSync(a, id) } catch {} }
  return lido = { codigo: codigoDe(id), certo: false };
}
const hoje = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
// Devolve { ok, nome, ate, atualiza } ou { motivo: 'invalida' | 'outro' | 'venceu' }
function verificar(chave, pasta, publica = PUBLICA) {
  try {
    const m = String(chave).replace(/\s+/g, '').match(/PYL1\.([\w-]+)\.([\w-]{86})/); if (!m) return { motivo: 'invalida' };
    const pub = crypto.createPublicKey({ key: publica, format: 'jwk' });
    if (!crypto.verify('sha256', Buffer.from('PYL1.' + m[1]), { key: pub, dsaEncoding: 'ieee-p1363' }, Buffer.from(m[2], 'base64url'))) return { motivo: 'invalida' };
    const d = JSON.parse(Buffer.from(m[1], 'base64url')), q = maquina(pasta);
    if (q.certo && d.c !== q.codigo) return { motivo: 'outro' };
    if (d.v && hoje() > d.v) return { motivo: 'venceu', nome: d.n, ate: d.v };
    return { ok: true, nome: String(d.n), ate: d.v || '', atualiza: d.u || '', chave: m[0] };
  } catch { return { motivo: 'invalida' } }
}
module.exports = { verificar, maquina, hoje };
