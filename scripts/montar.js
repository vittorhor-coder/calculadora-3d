// Gera o instalador e o latest.yml que o aplicativo consulta. Precisa do NSIS (makensis) instalado.
const { execFileSync } = require('child_process'), fs = require('fs'), crypto = require('crypto');
const v = require('../package.json').version, exe = 'Instalar-Calculadora-3D.exe', run = (c, a) => execFileSync(c, a, { stdio: 'inherit' });
if (process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME !== 'v' + v) throw Error(`A etiqueta ${process.env.GITHUB_REF_NAME} não bate com a versão ${v} do package.json`);
fs.rmSync('saida', { recursive: true, force: true });
run('npx', ['electron-builder', '--win', 'dir', '--x64', '--publish', 'never']);
run('makensis', ['-V2', '-DVERSAO=' + v, 'inst.nsi']);
const b = fs.readFileSync('saida/' + exe), sha = crypto.createHash('sha512').update(b).digest('base64');
fs.writeFileSync('saida/latest.yml', `version: ${v}\nfiles:\n  - url: ${exe}\n    sha512: ${sha}\n    size: ${b.length}\npath: ${exe}\nsha512: ${sha}\nreleaseDate: '${new Date().toISOString()}'\n`);
console.log('Pronto: saida/' + exe);
