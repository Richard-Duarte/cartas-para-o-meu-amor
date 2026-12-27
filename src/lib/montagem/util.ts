/** Contas da montagem. Nada aqui sorteia de verdade: o mesmo segundo dá sempre o mesmo desenho. */

/** O quadro é sempre desenhado em 1080×1920 unidades; a tela só muda a escala. */
export const LARG = 1080;
export const ALT = 1920;
export const QPS = 30;

export const limita = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mistura = (a: number, b: number, p: number) => a + (b - a) * p;
/** 0 antes de `a`, 1 depois de `b`. */
export const trecho = (t: number, a: number, b: number) => limita((t - a) / (b - a || 1e-6));

/** Chega rápido e assenta. */
export const pousa = (p: number, n = 3) => 1 - (1 - p) ** n;
export const parte = (p: number, n = 3) => p ** n;
export const vai = (p: number, n = 3) => (p < 0.5 ? (2 * p) ** n / 2 : 1 - (2 - 2 * p) ** n / 2);
export const suave = (p: number) => p * p * (3 - 2 * p);
/** Passa um pouco do ponto e volta. */
export const mola = (p: number, b = 1.5) => 1 + (b + 1) * (p - 1) ** 3 + b * (p - 1) ** 2;
export const onda = (t: number, periodo: number, fase = 0) => Math.sin((t / periodo + fase) * Math.PI * 2);
/** Sobe no começo e desce no fim de um intervalo. */
export const janelaDe = (t: number, de: number, ate: number, borda: number) => Math.min(suave(trecho(t, de, de + borda)), 1 - suave(trecho(t, ate - borda, ate)));

/** Número "ao acaso" de 0 a 1, sempre o mesmo para o mesmo índice. */
export function acaso(n: number) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
/** Sequência de números de 0 a 1 a partir de uma semente. */
export function dados(semente: number) {
  let i = Math.imul(semente + 1, 7919);
  return () => acaso(i++);
}
export function semente(texto: string) {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 16777619);
  return h >>> 0;
}
