# ProYou Lab

Sistema de Windows para quem vende impressão 3D: pedidos, filamentos, gráficos e custo da peça a partir do link do MakerWorld.

**Instalar:** baixe `Instalar-ProYou-Lab.exe` na [última versão](https://github.com/vittorhor-coder/calculadora-3d/releases/latest). Depois disso o aplicativo se atualiza sozinho.

## Como mudar
- **Tarifas de energia:** edite `tarifas.json` e mude a data em `consulta`. Os aplicativos pegam o valor novo sem instalar nada. Não mude a ordem das distribuidoras: a escolha da pessoa é guardada pela posição.
- **Programa:** faça a mudança e aumente `version` no `package.json`. Depois abra a aba Actions, escolha **Publicar versão** e clique em **Run workflow**. O GitHub testa, monta e publica.

## Arquivos
- `main.js`: janela, leitura do MakerWorld, tarifas e atualização
- `base.js`: dados e utilidades · `sistema.js`: pedidos e filamentos · `clientes.js`: clientes · `painel.js`: gráficos
- `calculo.js`: as contas · `app.js`: calculadora, energia e ajustes · `dados.js`: impressoras, bandeiras e situações
- `inst.nsi` e `scripts/montar.js`: instalador · `teste/teste.js`: teste do aplicativo

Rodar no computador: `npm install` e `npm start`. O programa pede licença por computador (`licenca.js`); a chave que cria licenças não fica neste repositório.

O mesmo código também é o site (https://app.proyoulab.workers.dev): `web.js` faz no navegador o papel do `main.js`. O servidor do site baixa os arquivos daqui, de um commit fixo.
