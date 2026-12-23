const PIS_COFINS = 6; // % de referência; muda um pouco todo mês
// As tarifas ficam em tarifas.json; o aplicativo preenche isto ao abrir.
const ESTADOS = {};
const BANDEIRAS = { verde: ['Verde (sem acréscimo)', 0], amarela: ['Amarela', 0.01885], v1: ['Vermelha 1', 0.04463], v2: ['Vermelha 2', 0.07877] };

// Consumo médio em watts durante a impressão (wiki da Bambu Lab). O que não está aqui é estimado.
const IMPRESSORAS = {
  'A1': { w: { PLA: 95, ABS: 200, PC: 150 }, preco: 2915 },
  'A1 mini': { w: { PLA: 80, PETG: 75 }, preco: 1960 },
  'P1S': { w: { PLA: 105, ABS: 140, PC: 135 }, preco: 5219 },
  'P1P': { w: { PLA: 110, ABS: 170, PC: 160 } },
  'X1 Carbon': { w: { PLA: 105, ABS: 150, PC: 135 } },
  'X1E': { w: { PLA: 185, ABS: 260, PC: 230 } },
  'H2S': { w: { PLA: 200, PETG: 180, PC: 330 } },
  'H2D': { w: { PLA: 197, PETG: 150, PC: 395 } }
};

const STATUS = { novo: 'Não começou', fazendo: 'Fazendo', pronto: 'Pronto', entregue: 'Entregue', cancelado: 'Cancelado' };
