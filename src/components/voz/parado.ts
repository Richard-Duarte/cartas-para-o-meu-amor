import type { Voz } from "@/lib/pages";
import { relogio } from "@/lib/relogio";

/** Etiqueta de papel com o botão em lacre de cera. É o mesmo desenho na tela, na impressão e nos efeitos. */
export function pintaVoz(canvas: HTMLCanvasElement, voz: Voz, { feito = 0, tocando = false, aperta = 0 }: { feito?: number; tocando?: boolean; aperta?: number } = {}) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width: W, height: H } = canvas;
  g.clearRect(0, 0, W, H);
  const m = H * 0.07;
  const [x, y, w, h] = [m, m * 0.7, W - 2 * m, H - 2.1 * m];
  const bico = h * 0.3;
  const papel = new Path2D();
  // Cantos da direita cortados, como etiqueta de presente.
  papel.moveTo(x + h * 0.2, y);
  papel.lineTo(x + w - bico, y);
  papel.lineTo(x + w, y + bico);
  papel.lineTo(x + w, y + h - bico);
  papel.lineTo(x + w - bico, y + h);
  papel.lineTo(x + h * 0.2, y + h);
  papel.quadraticCurveTo(x, y + h, x, y + h * 0.8);
  papel.lineTo(x, y + h * 0.2);
  papel.quadraticCurveTo(x, y, x + h * 0.2, y);
  papel.closePath();
  g.save();
  g.shadowColor = "rgb(70 30 30 / 0.28)";
  g.shadowBlur = H * 0.08;
  g.shadowOffsetY = H * 0.03;
  const fundo = g.createLinearGradient(0, y, 0, y + h);
  fundo.addColorStop(0, "#fffaf2");
  fundo.addColorStop(1, "#f7e9d8");
  g.fillStyle = fundo;
  g.fill(papel);
  g.restore();
  g.save();
  g.clip(papel);
  // Fibras do papel: sempre as mesmas, sem sorteio.
  g.strokeStyle = "rgb(160 110 80 / 0.10)";
  g.lineWidth = Math.max(0.6, H * 0.006);
  for (let i = 0; i < 26; i++) {
    const px = x + ((i * 97) % 101) / 101 * w;
    const py = y + ((i * 53) % 89) / 89 * h;
    g.beginPath();
    g.moveTo(px, py);
    g.lineTo(px + h * 0.16 * Math.cos(i * 1.7), py + h * 0.16 * Math.sin(i * 1.7));
    g.stroke();
  }
  g.restore();
  // Costura
  g.save();
  g.translate(W / 2, H / 2 - m * 0.35);
  g.scale(1 - (h * 0.14) / w, 0.86);
  g.translate(-W / 2, -(H / 2 - m * 0.35));
  g.setLineDash([h * 0.075, h * 0.055]);
  g.strokeStyle = "rgb(190 70 95 / 0.5)";
  g.lineWidth = Math.max(1, h * 0.018);
  g.stroke(papel);
  g.restore();
  // Lacre
  const cy = y + h / 2;
  const R = h * 0.355 * (1 - 0.06 * aperta);
  const cx = x + h * 0.58;
  g.save();
  g.translate(cx, cy);
  const cera = new Path2D();
  for (let i = 0; i <= 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const r = R * (1.06 + 0.05 * Math.sin(a * 5 + 0.6) + 0.035 * Math.sin(a * 9 + 2) + 0.02 * Math.sin(a * 3));
    if (i) cera.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else cera.moveTo(r, 0);
  }
  g.shadowColor = "rgb(80 10 25 / 0.4)";
  g.shadowBlur = R * 0.22;
  g.shadowOffsetY = R * 0.1;
  const c1 = g.createRadialGradient(-R * 0.35, -R * 0.45, R * 0.1, 0, 0, R * 1.25);
  c1.addColorStop(0, "#e96a83");
  c1.addColorStop(0.45, "#c5324f");
  c1.addColorStop(1, "#8f1c37");
  g.fillStyle = c1;
  g.fill(cera);
  g.shadowColor = "transparent";
  const c2 = g.createLinearGradient(0, -R * 0.8, 0, R * 0.8);
  c2.addColorStop(0, "#a02442");
  c2.addColorStop(1, "#cf4460");
  g.fillStyle = c2;
  g.beginPath();
  g.arc(0, 0, R * 0.78, 0, 7);
  g.fill();
  g.strokeStyle = "rgb(255 220 225 / 0.35)";
  g.lineWidth = R * 0.045;
  g.beginPath();
  g.arc(0, 0, R * 0.78, 0.25, Math.PI - 0.25);
  g.stroke();
  g.fillStyle = "#fff3ee";
  g.lineJoin = "round";
  g.beginPath();
  if (tocando) {
    g.roundRect(-R * 0.3, -R * 0.34, R * 0.21, R * 0.68, R * 0.06);
    g.roundRect(R * 0.09, -R * 0.34, R * 0.21, R * 0.68, R * 0.06);
  } else {
    g.moveTo(-R * 0.22, -R * 0.36);
    g.lineTo(R * 0.4, 0);
    g.lineTo(-R * 0.22, R * 0.36);
    g.closePath();
    g.strokeStyle = "#fff3ee";
    g.lineWidth = R * 0.1;
    g.stroke();
  }
  g.fill();
  g.restore();
  // Onda em traço de caneta
  g.font = `600 ${h * 0.235}px Figtree, system-ui, sans-serif`;
  g.textBaseline = "middle";
  g.textAlign = "right";
  const conta = relogio(tocando || feito > 0 ? feito * voz.s : voz.s);
  const larg = g.measureText("0:00").width * (voz.s >= 600 ? 1.2 : 1);
  const fimX = x + w - h * 0.3;
  g.fillStyle = "#6b3440";
  g.fillText(conta, fimX, cy + h * 0.01);
  const { a, b } = ondaVoz(W, H, larg);
  const cabem = Math.max(8, Math.min(voz.picos.length || 1, Math.floor((b - a) / (h * 0.105))));
  const passo = (b - a) / cabem;
  g.lineCap = "round";
  g.lineWidth = Math.max(1.5, Math.min(passo * 0.52, h * 0.06));
  for (let i = 0; i < cabem; i++) {
    const de = Math.floor((i / cabem) * voz.picos.length);
    const ate = Math.max(de + 1, Math.floor(((i + 1) / cabem) * voz.picos.length));
    const pico = Math.max(...voz.picos.slice(de, ate), 0) / 100;
    const t = Math.max(h * 0.02, pico * h * 0.3);
    const px = a + (i + 0.5) * passo;
    g.strokeStyle = (i + 0.5) / cabem <= feito ? "#b62f51" : "#dba6ae";
    g.beginPath();
    g.moveTo(px, cy - t);
    g.lineTo(px, cy + t);
    g.stroke();
  }
}

/** Começo e fim da onda, em px da tela de desenho (serve também para saber onde a pessoa tocou). */
export function ondaVoz(W: number, H: number, larg = H * 0.42) {
  const m = H * 0.07;
  const h = H - 2.1 * m;
  return { a: m + h * 1.16, b: W - m - h * 0.5 - larg };
}
