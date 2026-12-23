# Calculadora 3D

Aplicativo de Windows que calcula o custo de uma impressão 3D a partir do link do MakerWorld.

**Instalar:** baixe `Instalar-Calculadora-3D.exe` na [última versão](https://github.com/vittorhor-coder/calculadora-3d/releases/latest). Depois disso o aplicativo se atualiza sozinho.

## Como mudar
- **Tarifas de energia:** edite `tarifas.json` e mude a data em `consulta`. Os aplicativos pegam o valor novo sem instalar nada. Não mude a ordem das distribuidoras: a escolha da pessoa é guardada pela posição.
- **Programa:** faça a mudança e aumente `version` no `package.json`. Depois abra a aba Actions, escolha **Publicar versão** e clique em **Run workflow**. O GitHub testa, monta e publica.

## Arquivos
- `main.js`: janela, leitura do MakerWorld, tarifas e atualização
- `calculo.js`: as contas · `app.js`: a tela · `dados.js`: impressoras e bandeiras
- `inst.nsi` e `scripts/montar.js`: instalador · `teste/teste.js`: teste do aplicativo

Rodar no computador: `npm install` e `npm start`.
