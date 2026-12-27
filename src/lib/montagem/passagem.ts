import type { Roteiro } from "./roteiro";
import { trecho } from "./util.ts";

/** A cena que está na tela (ou entrando) e quanto da entrada já andou: começa `antes` do corte e termina `depois`. */
export function passagem(r: Roteiro, t: number, antes: number, depois: number) {
  let i = 0;
  while (i < r.cenas.length - 1 && t >= r.cenas[i + 1].de - antes) i++;
  const { de } = r.cenas[i];
  return { i, p: i ? trecho(t, de - antes, de + depois) : 1 };
}
