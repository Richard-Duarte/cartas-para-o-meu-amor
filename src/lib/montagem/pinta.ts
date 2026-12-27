/** O vídeo inteiro numa função: `pinta(ctx, montagem, acervo, t, { W, H })` desenha o segundo `t`. */
import type { Montagem } from "../midia";
import { getEstilo } from "./estilos";
import { Cofre, type Acervo, type Estilo, type Pincel, type Quadro } from "./quadro";
import { cenaEm, repouso, roteiroDe, type Roteiro } from "./roteiro";
import { ALT, LARG, limita, suave, trecho } from "./util";

const roteiros = new WeakMap<Montagem, Roteiro>();
export function roteiro(m: Montagem): Roteiro {
  let r = roteiros.get(m);
  if (!r) roteiros.set(m, (r = roteiroDe(m, getEstilo(m.estilo))));
  return r;
}

export type Medida = { W: number; H: number; /** Sem viagem de câmera: cada cena parada, com passagem macia. */ calma?: boolean };

export function pinta(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, m: Montagem, acervo: Acervo, t: number, { W, H, calma }: Medida) {
  const g = ctx as Pincel;
  const k = W / LARG;
  if (acervo.cofre?.k !== k) {
    acervo.cofre?.esvazia();
    acervo.cofre = new Cofre(k);
  }
  acervo.cofre.arruma();
  const r = roteiro(m);
  const estilo = getEstilo(m.estilo);
  const q: Quadro = { g, t: limita(t, 0, r.dura), k, m, r, fotos: acervo.fotos, cofre: acervo.cofre };
  g.save();
  g.setTransform(k, 0, 0, H / ALT, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "medium";
  if (calma) pintaCalma(q, estilo);
  else estilo.pinta(q);
  g.restore();
}

/** Para quem pede menos movimento: o quadro parado de cada cena, um dissolvendo no outro. */
function pintaCalma(q: Quadro, estilo: Estilo) {
  const i = cenaEm(q.r, q.t);
  const p = i ? suave(trecho(q.t, q.r.cenas[i].de, q.r.cenas[i].de + 0.8)) : 1;
  estilo.pinta({ ...q, t: repouso(q.r, p < 1 ? i - 1 : i) });
  if (p < 1) {
    const { c, g } = q.cofre.rascunho(LARG, ALT, 4);
    estilo.pinta({ ...q, g, t: repouso(q.r, i) });
    q.g.globalAlpha = p;
    q.g.drawImage(c, 0, 0, LARG * q.k, ALT * q.k, 0, 0, LARG, ALT);
    q.g.globalAlpha = 1;
  }
}

/** O quadro do cartaz na carta e das miniaturas de estilo. */
export function quadroDeCapa(m: Montagem) {
  const r = roteiro(m);
  return getEstilo(m.estilo).capa?.(r) ?? repouso(r, 0);
}
