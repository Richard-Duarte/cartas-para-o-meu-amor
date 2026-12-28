/* eslint-disable */
// @ts-nocheck
// Onde cada cena se mostra inteira: é para lá que levam os atalhos (trilho, fila de animais) e o foco do teclado.
import { CAPITULOS } from './capitulos.js';

/** O avião para antes do coração de fumaça; o cisne, ainda no céu, antes da nuvem; a tartaruga, antes de a câmera começar a virar para a casa. */
const EXATAS = { inicio: 0, plane: 0.1, swan: 0.395, terra: 0.545, turtle: 0.897, fim: 1 };
export const PARADAS = CAPITULOS.map((c) => EXATAS[c.id] ?? c.de + (c.ate - c.de) * 0.55);
