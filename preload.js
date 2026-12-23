const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('app3d', {
  ler: id => ipcRenderer.invoke('ler', id), copiado: () => ipcRenderer.invoke('copiado'),
  copiar: t => ipcRenderer.invoke('copiar', t), aoVerificar: f => ipcRenderer.on('verificar', () => f()),
  ativarEmail: t => ipcRenderer.invoke('ativarEmail', t), ativar: t => ipcRenderer.invoke('ativar', t), gravar: t => ipcRenderer.invoke('gravar', t), exportar: t => ipcRenderer.invoke('exportar', t), importar: () => ipcRenderer.invoke('importar'),
  contato: (q, v) => ipcRenderer.invoke('contato', q, v), inicio: () => ipcRenderer.invoke('inicio'), procurar: () => ipcRenderer.invoke('procurar'), atualizar: () => ipcRenderer.invoke('atualizar'),
  aoAtualizar: f => ipcRenderer.on('atualizacao', (_e, x) => f(x)), aoTarifas: f => ipcRenderer.on('tarifas', (_e, x) => f(x))
});
