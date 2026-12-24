/* eslint-disable */
// @ts-nocheck
// Roteiro de "Do céu à terra": início e fim de cada capítulo no avanço da rolagem (0..1) e o lado do texto
// na tela larga (o animal fica no outro). Fica separado da cena para a página ler sem baixar o 3D.
export const CAPITULOS = [
  { id: 'inicio', de: 0, ate: 0.07, texto: 'esq' }, { id: 'plane', de: 0.07, ate: 0.17, texto: 'esq' }, { id: 'pigeon', de: 0.17, ate: 0.27, texto: 'dir' }, { id: 'stork', de: 0.27, ate: 0.37, texto: 'esq' },
  { id: 'swan', de: 0.37, ate: 0.525, texto: 'dir' }, { id: 'terra', de: 0.525, ate: 0.565, texto: 'centro' }, { id: 'horse', de: 0.565, ate: 0.645, texto: 'esq' }, { id: 'donkey', de: 0.645, ate: 0.715, texto: 'dir' },
  { id: 'dog', de: 0.715, ate: 0.79, texto: 'esq' }, { id: 'cat', de: 0.79, ate: 0.86, texto: 'dir' }, { id: 'turtle', de: 0.86, ate: 0.925, texto: 'esq' }, { id: 'fim', de: 0.925, ate: 1, texto: 'esq' },
];
/** Aqui a câmera cruza a nuvem e o céu vira terra. */
export const BRANCO = 0.43;
