/**
 * O carrossel inteiro é uma função: fotos + posição → desenho. A tela, a impressão, a imagem baixada e os
 * efeitos de abertura usam este mesmo desenho, então nunca ficam diferentes.
 */
import { urlDaMidia } from "@/lib/midia-local";

export type Foto = { img: CanvasImageSource; w: number; h: number } | null;
type G = CanvasRenderingContext2D;

const suave = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const volta = (i: number, n: number) => ((i % n) + n) % n;
const giro = (i: number) => [-6, 4.5, -2.5, 7, -4, 3][volta(i, 6)] * (Math.PI / 180);

/** Preenche o quadro sem deformar, cortando mais embaixo do que em cima (rostos ficam no alto). */
export function cobre(g: G, f: Foto, x: number, y: number, w: number, h: number, zoom = 1, foco: [number, number] = [0.5, 0.4]) {
  if (!f) {
    const c = g.createLinearGradient(x, y, x + w, y + h);
    c.addColorStop(0, "#f8d3da");
    c.addColorStop(1, "#e9b9c6");
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    return;
  }
  const k = Math.max(w / f.w, h / f.h) * zoom;
  const sw = w / k;
  const sh = h / k;
  g.drawImage(f.img, Math.max(0, Math.min(f.w - sw, foco[0] * f.w - sw / 2)), Math.max(0, Math.min(f.h - sh, foco[1] * f.h - sh / 2)), sw, sh, x, y, w, h);
}
function sombra(g: G, t: number, forca = 0.3) {
  g.shadowColor = `rgb(60 24 34 / ${forca})`;
  g.shadowBlur = t;
  g.shadowOffsetY = t * 0.35;
}
export function caminhoCoracao(g: G, cx: number, cy: number, w: number, h: number) {
  const [a, b] = [w / 2, h / 2];
  g.beginPath();
  g.moveTo(cx, cy + b);
  g.bezierCurveTo(cx - a * 0.42, cy + b * 0.62, cx - a, cy + b * 0.12, cx - a, cy - b * 0.36);
  g.bezierCurveTo(cx - a, cy - b * 0.78, cx - a * 0.72, cy - b, cx - a * 0.48, cy - b);
  g.bezierCurveTo(cx - a * 0.24, cy - b, cx - a * 0.08, cy - b * 0.82, cx, cy - b * 0.58);
  g.bezierCurveTo(cx + a * 0.08, cy - b * 0.82, cx + a * 0.24, cy - b, cx + a * 0.48, cy - b);
  g.bezierCurveTo(cx + a * 0.72, cy - b, cx + a, cy - b * 0.78, cx + a, cy - b * 0.36);
  g.bezierCurveTo(cx + a, cy + b * 0.12, cx + a * 0.42, cy + b * 0.62, cx, cy + b);
  g.closePath();
}
function polaroide(g: G, f: Foto, w: number, h: number, fita = false) {
  g.save();
  sombra(g, w * 0.07);
  g.fillStyle = "#fffdf9";
  g.beginPath();
  g.roundRect(-w / 2, -h / 2, w, h, w * 0.018);
  g.fill();
  g.restore();
  cobre(g, f, -w * 0.44, -h / 2 + w * 0.06, w * 0.88, h - w * 0.26);
  g.strokeStyle = "rgb(60 24 34 / 0.12)";
  g.lineWidth = Math.max(0.5, w * 0.003);
  g.strokeRect(-w * 0.44, -h / 2 + w * 0.06, w * 0.88, h - w * 0.26);
  if (!fita) return;
  g.save();
  g.translate(0, -h / 2);
  g.rotate(-0.05);
  g.fillStyle = "rgb(238 150 170 / 0.72)";
  g.fillRect(-w * 0.17, -w * 0.045, w * 0.34, w * 0.09);
  g.fillStyle = "rgb(255 255 255 / 0.28)";
  for (let i = 0; i < 6; i++) g.fillRect(-w * 0.17 + i * w * 0.06, -w * 0.045, w * 0.022, w * 0.09);
  g.restore();
}
function pontos(g: G, W: number, y: number, n: number, pos: number) {
  if (n < 2) return;
  const r = Math.max(1.6, W * 0.0105);
  const d = r * 3.4;
  g.save();
  sombra(g, r * 2, 0.5);
  for (let i = 0; i < n; i++) {
    const perto = Math.max(0, 1 - Math.min(Math.abs(volta(pos, n) - i), Math.abs(volta(pos, n) - i - n), Math.abs(volta(pos, n) - i + n)));
    g.fillStyle = `rgb(255 255 255 / ${0.55 + 0.45 * perto})`;
    g.beginPath();
    g.arc(W / 2 + (i - (n - 1) / 2) * d, y, r * (1 + 0.45 * perto), 0, 7);
    g.fill();
  }
  g.restore();
}

const quadradas = new WeakMap<object, HTMLCanvasElement>();
const vazia = {};
/** A foto já cortada em quadrado, para não recortar de novo a cada quadro do giro. */
function quadrada(f: Foto, lado: number) {
  const chave = f ?? vazia;
  let c = quadradas.get(chave);
  if (c?.width === lado) return c;
  c = document.createElement("canvas");
  c.width = c.height = lado;
  const t = c.getContext("2d");
  if (!t) return null;
  cobre(t, f, 0, 0, lado, lado);
  quadradas.set(chave, c);
  return c;
}

/** `pos` cheia = foto parada; quebrada = no meio da troca (2,5 = entre a foto 2 e a 3). */
export function desenhaCarrossel(g: G, W: number, H: number, fotos: Foto[], layout: string, pos: number) {
  const n = fotos.length;
  g.clearRect(0, 0, W, H);
  if (!n) return;
  const i = Math.floor(pos + 1e-6);
  const cru = Math.max(0, pos - i);
  const k = suave(cru);
  const p = i + k;
  const de = fotos[volta(i, n)];
  const para = fotos[volta(i + 1, n)];
  g.imageSmoothingQuality = "high";
  if (layout === "polaroides") {
    const w = Math.min(W * 0.76, H * 0.7);
    const h = w * 1.16;
    for (let j = Math.min(3, n); j >= 1; j--) {
      // As de baixo sobem um degrau enquanto a de cima sai.
      const f = Math.max(0, j - k);
      g.save();
      g.globalAlpha = j === 3 ? k : 1;
      g.translate(W / 2 + f * W * 0.012, H / 2 + f * H * 0.008);
      g.rotate(giro(i + j) * Math.min(1, 0.35 + f * 0.65));
      g.scale(1 - f * 0.03, 1 - f * 0.03);
      polaroide(g, fotos[volta(i + j, n)], w, h, j - k < 0.02);
      g.restore();
    }
    if (cru < 1) {
      g.save();
      const lado = i % 2 ? -1 : 1;
      g.globalAlpha = Math.min(1, (1 - k) * 2.2);
      g.translate(W / 2 + lado * k * W * 0.62, H / 2 - Math.sin(k * Math.PI) * H * 0.07);
      g.rotate(giro(i) * 0.35 + lado * k * 0.36);
      polaroide(g, de, w, h, true);
      g.restore();
    }
    return;
  }
  if (layout === "varal") {
    const passo = W * 0.4;
    const w = Math.min(W * 0.33, H * 0.62);
    const corda = (x: number) => H * 0.1 + Math.sin((Math.min(W, Math.max(0, x)) / W) * Math.PI) * H * 0.075;
    g.strokeStyle = "#a77a52";
    g.lineWidth = Math.max(1, H * 0.009);
    g.beginPath();
    for (let x = -4; x <= W + 4; x += W / 40) g.lineTo(x, corda(x));
    g.stroke();
    for (let j = i - 2; j <= i + 3; j++) {
      const x = W / 2 + (j - p) * passo;
      if (x < -w || x > W + w) continue;
      const y = corda(x);
      const e = 1 + 0.1 * Math.max(0, 1 - Math.abs(j - p));
      g.save();
      g.translate(x, y);
      g.rotate(giro(j) * 0.3 - Math.sin(cru * Math.PI) * 0.13 + Math.sin(cru * Math.PI * 3) * 0.035 * (1 - cru));
      g.scale(e, e);
      g.translate(0, w * 0.6 + H * 0.012);
      polaroide(g, fotos[volta(j, n)], w, w * 1.2);
      g.translate(0, -w * 0.6);
      g.fillStyle = "#c99763";
      g.beginPath();
      g.roundRect(-w * 0.035, -w * 0.1, w * 0.07, w * 0.2, w * 0.02);
      g.fill();
      g.fillStyle = "#8c5f38";
      g.fillRect(-w * 0.035, -w * 0.012, w * 0.07, w * 0.022);
      g.restore();
    }
    return;
  }
  if (layout === "filme") {
    const alto = H * 0.9;
    const y0 = (H - alto) / 2;
    const furo = alto * 0.115;
    const q = alto - furo * 2.1;
    const passo = q * 1.3 + alto * 0.05;
    g.save();
    sombra(g, H * 0.05);
    g.fillStyle = "#231a1c";
    g.fillRect(0, y0, W, alto);
    g.restore();
    g.fillStyle = "#fbf1e6";
    const f = furo * 1.15;
    for (let x = volta(-p * passo, f * 1.6) - f * 1.6; x < W + f; x += f * 1.6)
      for (const y of [y0 + furo * 0.24, y0 + alto - furo * 0.8]) {
        g.beginPath();
        g.roundRect(x, y, f * 0.78, furo * 0.56, furo * 0.12);
        g.fill();
      }
    for (let j = i - 2; j <= i + 3; j++) {
      const x = W / 2 + (j - p) * passo;
      if (x < -passo || x > W + passo) continue;
      g.save();
      g.beginPath();
      g.roundRect(x - (q * 1.3) / 2, y0 + furo * 1.05, q * 1.3, q, q * 0.03);
      g.clip();
      cobre(g, fotos[volta(j, n)], x - (q * 1.3) / 2, y0 + furo * 1.05, q * 1.3, q);
      g.fillStyle = `rgb(35 20 22 / ${0.38 * Math.min(1, Math.abs(j - p))})`;
      g.fillRect(x - q, y0, q * 2, alto);
      g.restore();
    }
    return;
  }
  if (layout === "coracao") {
    const e = 1 + 0.025 * Math.sin(cru * Math.PI);
    const [w, h] = [Math.min(W * 0.92, H * 1) * e, Math.min(H * 0.92, W * 0.86) * e];
    g.save();
    sombra(g, W * 0.045, 0.35);
    caminhoCoracao(g, W / 2, H / 2, w, h);
    g.fillStyle = "#fffaf4";
    g.fill();
    g.restore();
    g.save();
    caminhoCoracao(g, W / 2, H / 2 + h * 0.004, w * 0.935, h * 0.93);
    g.clip();
    cobre(g, de, W / 2 - w / 2, H / 2 - h / 2, w, h, 1.04 + 0.1 * k);
    if (k > 0) {
      // A próxima foto nasce de um coração pequeno no meio.
      caminhoCoracao(g, W / 2, H / 2, w * 1.5 * k, h * 1.5 * k);
      g.clip();
      cobre(g, para, W / 2 - w / 2, H / 2 - h / 2, w, h, 1.14 - 0.1 * k);
    }
    g.restore();
    return;
  }
  if (layout === "caixa") {
    const lado = Math.min(W, H) * 0.8;
    const d = 3.4;
    const s0 = d / (d - 1);
    const face = (f: Foto, ang: number) => {
      const larg = Math.max(1, lado / 260);
      const tela = quadrada(f, Math.round(lado));
      if (!tela) return;
      const X = (u: number) => {
        const s = d / (d - (Math.cos(ang) - Math.sin(ang) * u)) / s0;
        return { x: W / 2 + ((Math.cos(ang) * u + Math.sin(ang)) * s * lado) / 2, a: s * lado };
      };
      for (let q = 0; q < lado; q += larg) {
        const a = X((q / lado) * 2 - 1);
        const b = X((Math.min(lado, q + larg) / lado) * 2 - 1);
        if (b.x <= a.x) continue;
        g.drawImage(tela, (q / lado) * tela.width, 0, (larg / lado) * tela.width, tela.height, a.x, H / 2 - a.a / 2, b.x - a.x + 0.7, a.a);
      }
      const [a, b] = [X(-1), X(1)];
      g.fillStyle = `rgb(48 18 28 / ${0.5 * Math.min(1, Math.abs(Math.sin(ang)))})`;
      g.beginPath();
      g.moveTo(a.x, H / 2 - a.a / 2);
      g.lineTo(b.x + 0.7, H / 2 - b.a / 2);
      g.lineTo(b.x + 0.7, H / 2 + b.a / 2);
      g.lineTo(a.x, H / 2 + a.a / 2);
      g.fill();
    };
    g.save();
    g.fillStyle = "rgb(60 24 34 / 0.2)";
    g.filter = `blur(${lado * 0.03}px)`;
    g.beginPath();
    g.ellipse(W / 2, H / 2 + lado * 0.53, lado * 0.46, lado * 0.035, 0, 0, 7);
    g.fill();
    g.restore();
    const ang = (k * Math.PI) / 2;
    if (k > 0) face(para, Math.PI / 2 - ang);
    if (k < 1) face(de, -ang);
    pontos(g, W, H * 0.965, n, p);
    return;
  }
  // Clássico
  const m = Math.min(W, H) * 0.035;
  g.save();
  sombra(g, m * 1.2);
  g.fillStyle = "#fffaf4";
  g.beginPath();
  g.roundRect(m, m, W - 2 * m, H - 2.4 * m, m * 1.7);
  g.fill();
  g.restore();
  const b = m * 0.55;
  const [x, y, w, h] = [m + b, m + b, W - 2 * m - 2 * b, H - 2.4 * m - 2 * b];
  g.save();
  g.beginPath();
  g.roundRect(x, y, w, h, m * 1.3);
  g.clip();
  g.save();
  g.translate(-k * w * 0.35, 0);
  cobre(g, de, x, y, w, h, 1 + 0.04 * k);
  g.restore();
  if (k > 0) {
    g.fillStyle = `rgb(40 16 24 / ${0.3 * k})`;
    g.fillRect(x, y, w, h);
    cobre(g, para, x + (1 - k) * w, y, w, h);
  }
  const pe = g.createLinearGradient(0, y + h * 0.82, 0, y + h);
  pe.addColorStop(0, "rgb(40 16 24 / 0)");
  pe.addColorStop(1, "rgb(40 16 24 / 0.32)");
  g.fillStyle = pe;
  g.fillRect(x, y + h * 0.8, w, h * 0.2);
  pontos(g, W, y + h - m * 1.25, n, p);
  g.restore();
}

const abertas = new Map<string, Promise<Foto>>();
/** Foto pronta para desenhar, do tamanho que a tela precisa. Fica guardada enquanto a página está aberta. */
export function abreFoto(id: string, lado = 1000): Promise<Foto> {
  const chave = `${id}:${lado}`;
  let f = abertas.get(chave);
  if (!f) {
    f = (async () => {
      const img = new Image();
      img.src = await urlDaMidia(id);
      await img.decode();
      const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
      const [w, h] = [Math.max(1, Math.round(img.naturalWidth * k)), Math.max(1, Math.round(img.naturalHeight * k))];
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d")?.drawImage(img, 0, 0, w, h);
      return { img: c, w, h };
    })();
    abertas.set(chave, f);
    f.catch(() => abertas.delete(chave));
    if (abertas.size > 60) abertas.delete(abertas.keys().next().value as string);
  }
  return f;
}
