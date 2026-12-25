import type { Voz } from "@/lib/pages";

/** O recado de voz parado, para a folha impressa, a imagem baixada e os efeitos de abertura. */
export function pintaVoz(canvas: HTMLCanvasElement, voz: Voz) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width: W, height: H } = canvas;
  g.fillStyle = "#b62f51";
  g.beginPath();
  g.roundRect(0, 0, W, H, H / 2);
  g.fill();
  g.fillStyle = "#fff";
  g.beginPath();
  g.moveTo(H * 0.38, H * 0.3);
  g.lineTo(H * 0.38, H * 0.7);
  g.lineTo(H * 0.72, H * 0.5);
  g.fill();
  const n = voz.picos.length || 1;
  const x0 = H;
  const passo = (W - H * 1.5) / n;
  voz.picos.forEach((p, i) => {
    const h = Math.max(3, (p / 100) * H * 0.6);
    g.fillRect(x0 + i * passo, (H - h) / 2, Math.max(1, passo * 0.55), h);
  });
}
