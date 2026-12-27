import type { Voz } from "@/lib/pages";
import { LAPIS, pecasDoSelo, pecasDoTempo, SINAL, tira, type Peca } from "./desenho";

/** O recado de voz parado, para a folha impressa, a imagem baixada e os efeitos de abertura. */
export function pintaVoz(canvas: HTMLCanvasElement, voz: Voz) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width: L, height: A } = canvas;
  const t = tira(voz.picos, L / A);
  const k = Math.min(L / t.W, A / 100);
  g.clearRect(0, 0, L, A);
  g.save();
  g.translate((L - t.W * k) / 2, (A - 100 * k) / 2);
  g.scale(k, k);
  g.lineCap = "round";
  const pecas: Peca[] = [...t.fundo, { d: t.onda.d, cor: LAPIS, traco: t.onda.traco }, ...pecasDoTempo(voz.s, t.fimDoTempo), ...pecasDoSelo(), { d: SINAL.tocar, cor: SINAL.cor }];
  for (const p of pecas) pintar(g, p);
  g.restore();
}

function pintar(g: CanvasRenderingContext2D, p: Peca) {
  let tinta: string | CanvasGradient;
  if (typeof p.cor === "string") tinta = p.cor;
  else {
    const { de, ate, raio, cores } = p.cor;
    tinta = ate ? g.createLinearGradient(...de, ...ate) : g.createRadialGradient(...de, 0, ...de, raio ?? 1);
    for (const [onde, cor] of cores) tinta.addColorStop(onde, cor);
  }
  g.save();
  g.globalAlpha = p.alfa ?? 1;
  if (p.k) {
    g.translate(p.x ?? 0, p.y ?? 0);
    g.scale(p.k, p.k);
  }
  const forma = new Path2D(p.d);
  if (p.traco) {
    g.lineWidth = p.traco;
    g.strokeStyle = tinta;
    g.stroke(forma);
  } else {
    g.fillStyle = tinta;
    g.fill(forma);
  }
  g.restore();
}
