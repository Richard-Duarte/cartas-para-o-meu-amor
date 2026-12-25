/**
 * O vídeo de fotos é uma função do tempo: (fotos, roteiro, instante) → quadro. A prévia, a carta e o arquivo
 * baixado chamam a mesma função, então são sempre o mesmo filme. Tudo é desenhado num quadro de 1080 × 1920.
 */
import { abreFoto, caminhoCoracao } from "@/components/carrossel/desenho";
import type { Montagem } from "@/lib/midia";
import { fazRoteiro, type Cena, type Roteiro } from "./roteiro";

type G = CanvasRenderingContext2D;
type Pronta = { img: CanvasImageSource; w: number; h: number; fundo: HTMLCanvasElement; foco: [number, number]; legenda: string };
export type Filme = { m: Montagem; r: Roteiro; fotos: (Pronta | null)[] };
export const LARGURA = 1080;
export const ALTURA = 1920;
const [L, A] = [LARGURA, ALTURA];
const PI = Math.PI;
const SERIFA = '"Cormorant Garamond", "Times New Roman", serif';
const MAO = '"Caveat", "Dancing Script", cursive';

const preso = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const suave = (x: number) => ((k) => k * k * (3 - 2 * k))(preso(x));
const macio = (x: number) => ((k) => (k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2))(preso(x));
const sai = (x: number) => 1 - (1 - preso(x)) ** 3;
const mola = (x: number) => ((k) => (k >= 1 ? 1 : 1 - Math.exp(-6 * k) * Math.cos(k * 9)))(Math.max(0, x));
/** Número "sorteado" que é sempre o mesmo para o mesmo índice. */
const acaso = (i: number, s = 0) => ((v) => v - Math.floor(v))(Math.sin(i * 127.1 + s * 311.7) * 43758.5453);

// ---------- peças prontas (desenhadas uma vez)
const pecas = new Map<string, HTMLCanvasElement>();
function peca(nome: string, w: number, h: number, faz: (g: G) => void) {
  let c = pecas.get(nome);
  if (!c) {
    c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    if (g) faz(g);
    pecas.set(nome, c);
  }
  return c;
}
const ruido = (n: number) =>
  peca(`grao${n}`, 256, 256, (g) => {
    const d = g.createImageData(256, 256);
    for (let i = 0; i < 65536; i++) {
      const v = 128 + (acaso(i, n + 1) - 0.5) * 190;
      d.data.set([v, v, v, 255], i * 4);
    }
    g.putImageData(d, 0, 0);
  });
const sombraMacia = () =>
  peca("sombra", 320, 320, (g) => {
    g.shadowColor = "rgb(30 10 16)";
    g.shadowBlur = 44;
    g.shadowOffsetX = 1000;
    g.fillRect(-1000 + 60, 60, 200, 200);
  });
const luzinha = (cor: string) =>
  peca(`luz${cor}`, 128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, `rgb(${cor} / 1)`);
    r.addColorStop(0.18, `rgb(${cor} / 0.75)`);
    r.addColorStop(0.45, `rgb(${cor} / 0.2)`);
    r.addColorStop(1, `rgb(${cor} / 0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
const bolha = (cor: string) =>
  peca(`bolha${cor}`, 128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 30, 64, 64, 60);
    r.addColorStop(0, `rgb(${cor} / 0.42)`);
    r.addColorStop(0.86, `rgb(${cor} / 0.62)`);
    r.addColorStop(1, `rgb(${cor} / 0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
const papel = () =>
  peca("papel", 540, 540, (g) => {
    g.fillStyle = "#efe0cc";
    g.fillRect(0, 0, 540, 540);
    for (let i = 0; i < 2600; i++) {
      const a = acaso(i, 5) * PI;
      const [x, y, t] = [acaso(i, 3) * 540, acaso(i, 4) * 540, 5 + acaso(i, 6) * 16];
      g.strokeStyle = i % 2 ? "rgb(255 250 240 / 0.35)" : "rgb(150 105 75 / 0.13)";
      g.lineWidth = 0.7 + acaso(i, 7);
      g.beginPath();
      // Repete nas beiras para o papel não mostrar emenda.
      for (const [dx, dy] of [[0, 0], [540, 0], [0, 540], [-540, 0], [0, -540]]) {
        g.moveTo(x + dx, y + dy);
        g.lineTo(x + dx + Math.cos(a) * t, y + dy + Math.sin(a) * t);
      }
      g.stroke();
    }
  });

// ---------- ajudas de desenho
function lava(g: G, cor: string, alfa: number, modo: GlobalCompositeOperation = "source-over") {
  if (alfa <= 0.003) return;
  g.save();
  g.globalCompositeOperation = modo;
  g.globalAlpha *= alfa;
  g.fillStyle = cor;
  g.fillRect(-2, -2, L + 4, A + 4);
  g.restore();
}
function vinheta(g: G, forca: number, cor = "26 8 14") {
  const v = peca(`vinheta${cor}`, 270, 480, (q) => {
    const r = q.createRadialGradient(135, 230, 90, 135, 240, 300);
    r.addColorStop(0, `rgb(${cor} / 0)`);
    r.addColorStop(1, `rgb(${cor} / 1)`);
    q.fillStyle = r;
    q.fillRect(0, 0, 270, 480);
  });
  g.save();
  g.globalAlpha *= forca;
  g.drawImage(v, 0, 0, L, A);
  g.restore();
}
function grao(g: G, t: number, forca: number) {
  const q = Math.floor(t * 24);
  g.save();
  g.globalCompositeOperation = "overlay";
  g.globalAlpha = forca;
  const p = g.createPattern(ruido(q % 3), "repeat");
  if (p) {
    p.setTransform(new DOMMatrix().translate(acaso(q, 1) * 256, acaso(q, 2) * 256).scale(1.6));
    g.fillStyle = p;
    g.fillRect(0, 0, L, A);
  }
  g.restore();
}
function brilho(g: G, x: number, y: number, r: number, cor: string, alfa: number) {
  if (alfa <= 0.004) return;
  g.save();
  g.globalCompositeOperation = "screen";
  g.globalAlpha *= alfa;
  g.drawImage(luzinha(cor), x - r, y - r, r * 2, r * 2);
  g.restore();
}
function sombra(g: G, w: number, h: number, dx = 0, dy = 18, alfa = 0.42) {
  g.save();
  g.globalAlpha *= alfa;
  g.drawImage(sombraMacia(), 0, 0, 320, 320, -w / 2 - w * 0.3 + dx, -h / 2 - h * 0.3 + dy, w * 1.6, h * 1.6);
  g.restore();
}
/** Foto preenchendo o quadro, com o rosto (foco) sempre dentro. */
function enche(g: G, f: Pronta | null, x: number, y: number, w: number, h: number, zoom = 1, dx = 0, dy = 0) {
  if (!f) {
    g.fillStyle = "#e7bcc6";
    g.fillRect(x, y, w, h);
    return;
  }
  const k = Math.max(w / f.w, h / f.h) * zoom;
  const [sw, sh] = [w / k, h / k];
  const sx = preso(f.foco[0] * f.w - sw / 2 + dx * (f.w - sw), 0, f.w - sw);
  const sy = preso(f.foco[1] * f.h - sh * 0.45 + dy * (f.h - sh), 0, f.h - sh);
  g.drawImage(f.img, sx, sy, sw, sh, x, y, w, h);
}
/** Tamanho de uma foto impressa que cabe em lw × lh, sem cortar quase nada. */
function cabe(f: Pronta | null, lw: number, lh: number): [number, number] {
  const p = preso(f ? f.w / f.h : 0.8, 0.62, 1.6);
  return lw / lh > p ? [lh * p, lh] : [lw, lw / p];
}
function impressa(g: G, f: Pronta | null, w: number, h: number, borda = 26, pe = borda) {
  sombra(g, w + borda * 2, h + borda + pe, 10, 24);
  g.fillStyle = "#fffdf8";
  g.fillRect(-w / 2 - borda, -h / 2 - borda, w + borda * 2, h + borda + pe);
  enche(g, f, -w / 2, -h / 2, w, h);
  g.strokeStyle = "rgb(60 24 34 / 0.14)";
  g.lineWidth = 2;
  g.strokeRect(-w / 2, -h / 2, w, h);
}
function fita(g: G, x: number, y: number, ang: number, cor = "236 150 168", w = 210, h = 58) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.fillStyle = `rgb(${cor} / 0.78)`;
  g.beginPath();
  g.moveTo(-w / 2, -h / 2);
  g.lineTo(w / 2, -h / 2);
  for (let i = 1; i <= 6; i++) g.lineTo(w / 2 - (i % 2 ? 9 : 0), -h / 2 + (h * i) / 6);
  g.lineTo(-w / 2, h / 2);
  for (let i = 1; i <= 6; i++) g.lineTo(-w / 2 + (i % 2 ? 9 : 0), h / 2 - (h * i) / 6);
  g.fill();
  g.fillStyle = "rgb(255 255 255 / 0.3)";
  for (let i = 0; i < 7; i++) g.fillRect(-w / 2 + 14 + i * 29, -h / 2, 10, h);
  g.restore();
}
function linhas(g: G, texto: string, larg: number) {
  const saida: string[] = [];
  for (const p of texto.split(/\s+/)) {
    const junto = saida.length ? `${saida[saida.length - 1]} ${p}` : p;
    if (saida.length && g.measureText(junto).width <= larg) saida[saida.length - 1] = junto;
    else saida.push(p);
  }
  return saida;
}
type Escrita = { x: number; y: number; larg: number; px: number; fonte?: string; estilo?: string; cor: string; k?: number; maxLinhas?: number; sombra?: string; solta?: number };
/** Texto que entra letra por letra (`k` de 0 a 1), já do tamanho que cabe. Devolve a altura ocupada. */
function escreve(g: G, texto: string, o: Escrita) {
  if (!texto) return 0;
  g.save();
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  let px = o.px;
  let ls: string[];
  do {
    g.font = `${o.estilo ?? "italic 500"} ${px}px ${o.fonte ?? SERIFA}`;
    ls = linhas(g, texto, o.larg);
    px *= 0.93;
  } while (px > 24 && (ls.length > (o.maxLinhas ?? 3) || ls.some((l) => g.measureText(l).width > o.larg)));
  px /= 0.93;
  const alto = px * 1.08;
  const total = texto.length;
  const k = o.k ?? 1;
  let c = 0;
  g.fillStyle = o.cor;
  if (o.sombra) {
    g.shadowColor = o.sombra;
    g.shadowBlur = px * 0.3;
  }
  const alfa = g.globalAlpha;
  ls.forEach((l, i) => {
    const y = o.y + (i - (ls.length - 1) / 2) * alto + px * 0.32;
    let x = o.x - g.measureText(l).width / 2;
    if (k >= 1) {
      g.fillText(l, x, y);
      c += l.length + 1;
      return;
    }
    for (const letra of Array.from(l)) {
      const e = sai((k * (total + 9) - c) / 9);
      if (e > 0) {
        g.globalAlpha = alfa * e;
        g.fillText(letra, x, y + (1 - e) * px * 0.28 * (o.solta ?? 1));
      }
      x += g.measureText(letra).width;
      c++;
    }
    c++;
  });
  g.restore();
  return ls.length * alto;
}
function coracao(g: G, x: number, y: number, t: number, cor: string, ang = 0, alfa = 1) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.globalAlpha *= alfa;
  caminhoCoracao(g, 0, 0, t, t * 0.92);
  g.fillStyle = cor;
  g.fill();
  g.restore();
}
function lacre(g: G, x: number, y: number, r: number, k = 1) {
  if (k <= 0) return;
  g.save();
  g.translate(x, y);
  g.scale(mix(1.7, 1, sai(k)), mix(1.7, 1, sai(k)));
  g.globalAlpha *= preso(k * 3);
  g.beginPath();
  for (let i = 0; i <= 80; i++) {
    const a = (i / 80) * PI * 2;
    const q = r * (1 + 0.05 * Math.sin(a * 5 + 0.6) + 0.035 * Math.sin(a * 9 + 2));
    g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
  }
  const c = g.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r * 1.2);
  c.addColorStop(0, "#ee7088");
  c.addColorStop(0.45, "#c5324f");
  c.addColorStop(1, "#8a1a34");
  g.shadowColor = "rgb(60 8 20 / 0.45)";
  g.shadowBlur = r * 0.25;
  g.shadowOffsetY = r * 0.1;
  g.fillStyle = c;
  g.fill();
  g.shadowColor = "transparent";
  g.strokeStyle = "rgb(110 14 38 / 0.55)";
  g.lineWidth = r * 0.06;
  g.beginPath();
  g.arc(0, 0, r * 0.74, 0, 7);
  g.stroke();
  coracao(g, 0, r * 0.03, r * 0.8, "#a3243f");
  coracao(g, 0, -r * 0.01, r * 0.74, "#da5169");
  g.restore();
}
/** Assinatura pequena do último quadro. */
function assina(g: G, y: number, cor: string, k: number) {
  g.save();
  g.globalAlpha *= k;
  escreve(g, "Carta para o meu amor", { x: L / 2, y, larg: 900, px: 40, cor });
  g.restore();
}
function legenda(g: G, c: Cena, t: number, texto: string, o: Partial<Escrita> & { y: number }) {
  if (!texto) return;
  const k = preso((t - c.ini - 0.35) / 1.1);
  g.save();
  g.globalAlpha *= 1 - suave((t - c.fim + 0.55) / 0.5);
  escreve(g, texto, { x: L / 2, larg: 900, px: 68, cor: "#fffaf2", maxLinhas: 2, sombra: "rgb(30 8 16 / 0.65)", ...o, k });
  g.restore();
}

// ---------- estilos: cada um recebe a cena de agora e, na troca, a que vem depois
type Q = { g: G; f: Filme; t: number; i: number; c: Cena; dentro: number; cenas: Cena[] };
const foto = (q: Q, c: Cena) => q.f.fotos[c.foto];
/** 0 antes da troca para a cena `i`, 1 depois. A troca fica centrada no corte. */
const passou = (q: Q, i: number, dura = q.f.r.troca) => (i >= q.cenas.length ? 0 : i <= 0 ? 1 : preso((q.t - q.cenas[i].ini + dura / 2) / dura));

/** As duas cenas da troca em curso e o quanto já passou (1 = só a cena `b`). */
function troca(q: Q): { a: number; b: number; k: number } {
  const vem = passou(q, q.i + 1);
  if (vem > 0) return { a: q.i, b: q.i + 1, k: vem };
  const veio = passou(q, q.i);
  return veio < 1 ? { a: q.i - 1, b: q.i, k: veio } : { a: q.i, b: q.i, k: 1 };
}

function cinema(q: Q) {
  const { g, t } = q;
  const pinta = (i: number, alfa: number) => {
    const c = q.cenas[i];
    const f = foto(q, c);
    const k = (t - c.ini + 0.6) / (c.fim - c.ini + 1.2);
    const vai = i % 2 ? 1 : -1;
    g.save();
    g.globalAlpha = alfa;
    if (c.tipo !== "foto") {
      if (f) g.drawImage(f.fundo, -60 + vai * k * 30, -60, L + 120, A + 120);
      lava(g, "#3a0f22", 0.5);
      lava(g, "#ff9d7a", 0.16, "soft-light");
      brilho(g, L * (0.2 + 0.6 * k), A * 0.3, 760, "255 176 140", 0.42);
    } else if (f && f.w / f.h > 0.95) {
      // Foto deitada: inteira, sobre ela mesma desfocada.
      g.drawImage(f.fundo, -80 - vai * k * 40, -80, L + 160, A + 160);
      lava(g, "#2a0c18", 0.34);
      const w = L * 1.02;
      const h = Math.min(A * 0.62, w / Math.min(1.12, f.w / f.h));
      g.save();
      g.translate(L / 2, A * 0.46);
      sombra(g, w, h, 0, 26, 0.6);
      g.beginPath();
      g.rect(-w / 2, -h / 2, w, h);
      g.clip();
      enche(g, f, -w / 2, -h / 2, w, h, 1.02 + 0.05 * (vai > 0 ? k : 1 - k), vai * (preso(k) - 0.5) * 0.9);
      g.restore();
    } else enche(g, f, 0, 0, L, A, 1.03 + 0.13 * (vai > 0 ? k : 1 - k), (k - 0.5) * 0.1 * vai, (k - 0.5) * -0.08);
    if (c.tipo === "foto") {
      const pe = g.createLinearGradient(0, A * 0.68, 0, A);
      pe.addColorStop(0, "rgb(26 6 14 / 0)");
      pe.addColorStop(1, "rgb(26 6 14 / 0.66)");
      g.fillStyle = pe;
      g.fillRect(0, A * 0.66, L, A * 0.34);
    }
    g.restore();
  };
  const { a, b, k } = troca(q);
  pinta(a, 1);
  if (b !== a) pinta(b, suave(k));
  // Luz que vaza no corte
  const luz = b === a ? 0 : Math.sin(k * PI);
  brilho(g, mix(-300, L + 300, k), A * (0.25 + 0.4 * acaso(b, 9)), 1000, "255 150 90", luz * 0.62);
  brilho(g, mix(L + 200, -200, k), A * (0.8 - 0.4 * acaso(b, 9)), 700, "255 110 140", luz * 0.42);
  lava(g, "#ffd9ae", 0.22, "soft-light");
  lava(g, "#5a2140", 0.1, "screen");
  vinheta(g, 0.5);
  abreFecha(q, "#fff6ec", "rgb(40 6 18 / 0.6)");
  if (q.c.tipo === "foto") legenda(g, q.c, t, foto(q, q.c)?.legenda ?? "", { y: A * 0.865 });
  grao(g, t, 0.09);
}
/** Títulos dos estilos de tela cheia: moldura fina que se desenha, título e coração. */
function abreFecha(q: Q, cor: string, sombraT: string) {
  const { g, c, f, t } = q;
  if (c.tipo === "foto") return;
  const x = t - c.ini - (c.tipo === "fim" ? 0.35 : 0.15);
  const some = c.tipo === "abre" ? 1 - suave((t - c.fim + 0.75) / 0.6) : 1;
  g.save();
  g.globalAlpha *= some;
  g.strokeStyle = cor;
  g.lineWidth = 3;
  const m = 74;
  const per = 2 * (L + A - 4 * m);
  g.setLineDash([(per / 2) * macio(x / 2.2), per]);
  g.globalAlpha *= 0.75;
  for (const l of [1, -1]) {
    g.beginPath();
    g.moveTo(L / 2, l > 0 ? m : A - m);
    g.lineTo(l > 0 ? L - m : m, l > 0 ? m : A - m);
    g.lineTo(l > 0 ? L - m : m, l > 0 ? A - m : m);
    g.lineTo(L / 2, l > 0 ? A - m : m);
    g.stroke();
  }
  g.restore();
  g.save();
  g.globalAlpha *= some;
  const txt = c.tipo === "abre" ? f.m.titulo : f.m.final;
  const alto = escreve(g, txt, { x: L / 2, y: A * 0.47, larg: 800, px: c.tipo === "abre" ? 168 : 116, cor, k: x / 1.9, maxLinhas: c.tipo === "abre" ? 3 : 5, sombra: sombraT });
  const b = mola((x - 1) / 0.9);
  if (x > 1) coracao(g, L / 2, A * 0.47 + alto / 2 + 110, 62 * b * (1 + 0.05 * Math.sin(t * 5)), "#f0728c");
  g.restore();
  if (c.tipo === "fim") assina(g, A - 190, cor, suave((x - 1.6) / 0.8) * 0.85);
}

function super8(q: Q) {
  const { g, t } = q;
  const q18 = Math.floor(t * 18);
  g.fillStyle = "#0e0908";
  g.fillRect(0, 0, L, A);
  g.save();
  // O filme treme na janela do projetor.
  g.translate((acaso(q18, 1) - 0.5) * 7, (acaso(q18, 2) - 0.5) * 11);
  g.beginPath();
  g.roundRect(52, 62, L - 104, A - 124, 74);
  g.clip();
  const c = q.c;
  const f = foto(q, c);
  const k = (t - c.ini) / (c.fim - c.ini);
  if (c.tipo === "foto") {
    if (f && f.w / f.h > 1.15) {
      g.drawImage(f.fundo, 0, 0, L, A);
      lava(g, "#1d0f0a", 0.45);
      const h = Math.min(A * 0.66, L / Math.min(1.05, f.w / f.h));
      enche(g, f, 0, (A - h) / 2, L, h, 1.02 + 0.04 * k, (q.i % 2 ? 1 : -1) * (k - 0.5) * 0.8);
    } else enche(g, f, 0, 0, L, A, 1.02 + 0.08 * (q.i % 2 ? k : 1 - k));
  } else {
    if (f) g.drawImage(f.fundo, 0, 0, L, A);
    lava(g, "#2b130c", 0.62);
  }
  lava(g, "#ffd28a", 0.42, "multiply");
  lava(g, "#f2a65a", 0.2, "soft-light");
  lava(g, "#5b2c3c", 0.3, "lighten");
  lava(g, "#fff1d8", 0.035 + 0.05 * acaso(q18, 3), "screen");
  if (c.tipo !== "foto") {
    const x = t - c.ini;
    const txt = c.tipo === "abre" ? q.f.m.titulo : q.f.m.final;
    escreve(g, txt, { x: L / 2, y: A * 0.48, larg: 780, px: c.tipo === "abre" ? 190 : 128, fonte: MAO, estilo: "700", cor: "#ffe6b8", k: (x - 0.3) / 1.6, maxLinhas: 5, sombra: "rgb(90 30 0 / 0.7)", solta: 0 });
    if (c.tipo === "fim") assina(g, A - 230, "#ffe6b8", suave((x - 1.6) / 0.8) * 0.8);
  } else legenda(g, c, t, f?.legenda ?? "", { y: A * 0.86, fonte: MAO, estilo: "700", px: 84, cor: "#ffeac4", solta: 0 });
  // Poeira e riscos
  for (let j = 0; j < 7; j++) {
    if (acaso(q18 * 7 + j, 4) > 0.5) continue;
    g.fillStyle = acaso(q18 * 7 + j, 5) > 0.4 ? "rgb(255 246 226 / 0.55)" : "rgb(20 8 4 / 0.6)";
    const [x, y, r] = [acaso(q18 * 7 + j, 6) * L, acaso(q18 * 7 + j, 7) * A, 2 + acaso(q18 * 7 + j, 8) * 7];
    g.beginPath();
    g.ellipse(x, y, r, r * (0.4 + acaso(j, 2)), acaso(j + q18, 3) * 3, 0, 7);
    g.fill();
  }
  const risco = acaso(Math.floor(t * 2.2), 11);
  if (risco > 0.45) {
    g.fillStyle = "rgb(255 240 214 / 0.2)";
    g.fillRect(risco * L, 0, 2.5, A);
  }
  // Emenda: o filme queima de luz e volta.
  const antes = q.i ? t - c.ini : 9;
  const depois = c.fim - t;
  const queima = Math.max(1 - preso(antes / 0.42), q.i < q.cenas.length - 1 ? 1 - preso(depois / 0.12) : 0);
  lava(g, "#ffb056", queima * 0.62, "screen");
  lava(g, "#fff4dc", queima ** 2 * 0.5);
  brilho(g, L, A * 0.2 + 300 * Math.sin(t * 0.6), 900, "255 120 40", 0.2 + 0.12 * Math.sin(t * 1.7));
  vinheta(g, 0.72, "16 6 2");
  g.restore();
  grao(g, t, 0.2);
}

function coracoes(q: Q) {
  const { g, t } = q;
  const ceu = g.createLinearGradient(0, 0, 0, A);
  ceu.addColorStop(0, "#f9cdd4");
  ceu.addColorStop(1, "#f4a7b6");
  g.fillStyle = ceu;
  g.fillRect(0, 0, L, A);
  const soltos = (perto: boolean) => {
    for (let j = 0; j < (perto ? 7 : 20); j++) {
      const s = j + (perto ? 90 : 0);
      const tam = perto ? 150 + acaso(s, 1) * 130 : 34 + acaso(s, 1) * 70;
      const y = A + 300 - (((t * (perto ? 190 : 62 + tam * 0.5) + acaso(s, 2) * 2600) % 2600) as number);
      const x = acaso(s, 3) * L + Math.sin(t * 0.8 + s) * 40;
      if (perto && x > L * 0.1 && x < L * 0.9) continue;
      coracao(g, x + tam * 0.05, y + tam * 0.09, tam, "rgb(150 40 70 / 0.2)", Math.sin(t * 0.7 + s) * 0.4);
      coracao(g, x, y, tam, ["#e85a7a", "#fff2ee", "#d9486a", "#f7b9c4"][s % 4], Math.sin(t * 0.7 + s) * 0.4);
    }
  };
  soltos(false);
  const quadro = (i: number) => {
    const c = q.cenas[i];
    const f = foto(q, c);
    const [cx, cy] = [L / 2, A * 0.46];
    const [w, h] = cabe(f, L * 0.84, A * 0.66);
    const k = (t - c.ini) / (c.fim - c.ini);
    if (c.tipo !== "foto") {
      const claro = c.tipo === "abre";
      g.fillStyle = claro ? "#fff8f1" : "#e2577a";
      g.fillRect(0, 0, L, A);
      for (let j = 0; j < 26; j++) coracao(g, acaso(j, 21) * L, acaso(j, 22) * A, 26 + acaso(j, 23) * 40, claro ? "rgb(240 160 178 / 0.35)" : "rgb(255 214 220 / 0.28)", acaso(j, 24) - 0.5);
      const x = t - c.ini;
      const b = mola(x / 1.1) * (1 + 0.02 * Math.sin(t * 4));
      coracao(g, L / 2, A * 0.46, 980 * b, claro ? "#e85a7a" : "#fff8f1");
      escreve(g, claro ? q.f.m.titulo : q.f.m.final, { x: L / 2, y: A * 0.43, larg: claro ? 640 : 660, px: claro ? 142 : 96, cor: claro ? "#fff8f1" : "#a32947", k: (x - 0.45) / 1.6, maxLinhas: 4 });
      if (!claro) assina(g, A - 190, "#fff8f1", suave((x - 1.6) / 0.8));
      return;
    }
    g.fillStyle = ceu;
    g.fillRect(0, 0, L, A);
    soltos(false);
    g.save();
    g.translate(cx, cy);
    sombra(g, w, h, 0, 26, 0.4);
    // Moldura de papel com beirada de renda
    g.fillStyle = "#fffaf4";
    g.beginPath();
    const [mx, my] = [w / 2 + 6, h / 2 + 6];
    const nx = 17;
    const ny = Math.round((nx * h) / w);
    const bolinha = (x: number, y: number) => {
      g.moveTo(x + 33, y);
      g.arc(x, y, 33, 0, 7);
    };
    for (const s of [-1, 1]) {
      for (let j = 0; j < nx; j++) bolinha(-mx + ((j + 0.5) * 2 * mx) / nx, s * my);
      for (let j = 0; j < ny; j++) bolinha(s * mx, -my + ((j + 0.5) * 2 * my) / ny);
    }
    g.rect(-mx, -my, mx * 2, my * 2);
    g.fill();
    g.beginPath();
    g.roundRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 26);
    g.clip();
    enche(g, f, -w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 1.03 + 0.1 * (i % 2 ? k : 1 - k));
    g.restore();
    legenda(g, c, t, f?.legenda ?? "", { y: A * 0.885, cor: "#8d2140", sombra: undefined, px: 74 });
  };
  const { a, b, k } = troca(q);
  quadro(a);
  if (b !== a) {
    const e = macio(k);
    g.save();
    caminhoCoracao(g, L / 2, A * 0.46, L * 4.4 * e + 60 * k, A * 2.5 * e + 60 * k);
    g.save();
    g.lineWidth = 74 * (1 - e * 0.6);
    g.strokeStyle = "#fffaf4";
    g.lineJoin = "round";
    g.stroke();
    g.restore();
    g.clip();
    quadro(b);
    g.restore();
  }
  // Corações que estouram na troca
  const est = q.i < q.cenas.length - 1 ? passou(q, q.i + 1, 1.7) : 0;
  const est2 = est || (q.i ? preso((t - q.c.ini + 0.85) / 1.7) : 0);
  if (est2 > 0 && est2 < 1)
    for (let j = 0; j < 16; j++) {
      const a = acaso(j, q.i + 31) * 2 * PI;
      const d = sai(est2) * (420 + acaso(j, 32) * 760);
      coracao(g, L / 2 + Math.cos(a) * d, A * 0.46 + Math.sin(a) * d + est2 * est2 * 380, 40 + acaso(j, 33) * 60, j % 3 ? "#e85a7a" : "#fff4ef", a + est2 * 3, 1 - est2 ** 3);
    }
  if (q.c.tipo === "foto") soltos(true);
  lava(g, "#ffdcc0", 0.18, "soft-light");
  grao(g, t, 0.07);
}

/** Câmera que descansa em cada parada e viaja nas trocas. `onde(i)` = centro e giro da parada i. */
function camera(q: Q, onde: (i: number) => { x: number; y: number; a: number; z: number }, dura: number, sobe: number) {
  const p = onde(q.i);
  let [x, y, a, z] = [p.x, p.y, p.a, p.z];
  const n = q.cenas.length;
  for (const [i, k] of [[q.i, passou(q, q.i, dura)], [q.i + 1, passou(q, q.i + 1, dura)]] as const) {
    if (i < 1 || i >= n || k <= 0 || k >= 1) continue;
    const [u, v, e] = [onde(i - 1), onde(i), macio(k)];
    [x, y, a, z] = [mix(u.x, v.x, e), mix(u.y, v.y, e), mix(u.a, v.a, e), mix(u.z, v.z, e) * (1 - sobe * Math.sin(k * PI) ** 2)];
  }
  const calma = q.t * 0.35;
  return { x: x + Math.sin(calma) * 16, y: y + Math.cos(calma * 0.8) * 20, a: a + Math.sin(calma * 0.7) * 0.008, z: z * (1 + 0.012 * Math.sin(calma * 0.9)) };
}
function flor(g: G, x: number, y: number, t: number, cor: string, ang: number) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.strokeStyle = "#7f9264";
  g.lineWidth = t * 0.05;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(t * 0.3, t * 0.9, -t * 0.1, t * 1.9);
  g.stroke();
  g.fillStyle = "#94a677";
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * t * 0.26 + t * 0.08, t * (1.05 + s * 0.16), t * 0.3, t * 0.1, s * 0.6, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i / 6) * PI * 2);
    g.fillStyle = cor;
    g.beginPath();
    g.ellipse(0, -t * 0.34, t * 0.2, t * 0.34, 0, 0, 7);
    g.fill();
    g.restore();
  }
  g.fillStyle = "#e9b44c";
  g.beginPath();
  g.arc(0, 0, t * 0.16, 0, 7);
  g.fill();
  g.restore();
}
function mesa(q: Q) {
  const { g, t, f } = q;
  const n = q.cenas.length;
  const onde = (i: number) => ({ x: i === 0 || i === n - 1 ? 0 : (i % 2 ? 1 : -1) * 300, y: i * 1720, a: i === 0 || i === n - 1 ? 0 : -(acaso(i, 2) - 0.5) * 0.15, z: 1 });
  const c = camera(q, onde, Math.min(1.9, f.r.troca * 1.65), 0.34);
  g.fillStyle = "#efe0cc";
  g.fillRect(0, 0, L, A);
  g.save();
  g.translate(L / 2, A / 2);
  g.scale(c.z, c.z);
  g.rotate(c.a);
  g.translate(-c.x, -c.y);
  const r = 1500 / c.z;
  const p = g.createPattern(papel(), "repeat");
  if (p) {
    g.fillStyle = p;
    g.fillRect(c.x - r, c.y - r, r * 2, r * 2);
  }
  // Caminho pontilhado que liga uma foto à outra
  g.strokeStyle = "rgb(190 70 95 / 0.55)";
  g.lineWidth = 7;
  g.setLineDash([26, 22]);
  g.beginPath();
  for (let i = 0; i < n; i++) {
    const [u, v] = [onde(Math.max(0, i - 1)), onde(i)];
    if (i) g.bezierCurveTo(u.x + (i % 2 ? 620 : -620), u.y + 820, v.x + (i % 2 ? -620 : 620), v.y - 820, v.x, v.y);
    else g.moveTo(v.x, v.y);
  }
  g.stroke();
  g.setLineDash([]);
  for (let i = Math.max(0, q.i - 1); i <= Math.min(n - 1, q.i + 1); i++) {
    const [w, o] = [q.cenas[i], onde(i)];
    g.save();
    g.translate(o.x, o.y);
    g.rotate(-o.a);
    if (w.tipo === "foto") {
      const ft = foto(q, w);
      const [lw, lh] = cabe(ft, 850, 1180);
      const lado = i % 2 ? 1 : -1;
      flor(g, lado * (lw / 2 + 40), -lh / 2 + 60, 92, ["#e98aa0", "#f3b9a0", "#c9a7d8"][i % 3], lado * 0.5);
      flor(g, lado * (lw / 2 - 40), -lh / 2 - 60, 70, ["#f6cfd6", "#e98aa0", "#fff3e6"][i % 3], lado * 0.15);
      impressa(g, ft, lw, lh, 30, ft?.legenda ? 150 : 30);
      if (ft?.legenda) escreve(g, ft.legenda, { x: 0, y: lh / 2 + 82, larg: lw, px: 82, fonte: MAO, estilo: "700", cor: "#6b3440", maxLinhas: 1 });
      const cor = ["236 150 168", "232 196 128", "168 190 150"][i % 3];
      fita(g, -lado * lw * 0.36, -lh / 2 - 26, -lado * 0.5, cor);
      fita(g, lado * lw * 0.36, lh / 2 + (ft?.legenda ? 146 : 26), -lado * 0.42, cor);
      coracao(g, -lado * (lw / 2 + 10), lh / 2 + 170, 92, "#d9486a", -lado * 0.3);
      coracao(g, -lado * (lw / 2 - 90), lh / 2 + 236, 54, "#f0a0b0", lado * 0.2);
    } else {
      const x = t - w.ini;
      sombra(g, 900, 760, 10, 26);
      g.fillStyle = "#fffaf1";
      g.beginPath();
      g.roundRect(-450, -380, 900, 760, 20);
      g.fill();
      g.strokeStyle = "rgb(190 70 95 / 0.6)";
      g.lineWidth = 5;
      g.setLineDash([22, 16]);
      g.beginPath();
      g.roundRect(-412, -342, 824, 684, 12);
      g.stroke();
      g.setLineDash([]);
      escreve(g, w.tipo === "abre" ? f.m.titulo : f.m.final, { x: 0, y: w.tipo === "abre" ? -10 : -40, larg: 720, px: w.tipo === "abre" ? 172 : 124, fonte: MAO, estilo: "700", cor: "#9c2744", k: w.tipo === "abre" ? (x - 0.3) / 1.7 : (x + 0.1) / 1.8, maxLinhas: 5, solta: 0 });
      fita(g, 0, -386, -0.04, "236 150 168", 280);
      flor(g, 440, 300, 110, "#e98aa0", 0.7);
      flor(g, 350, 380, 80, "#f3b9a0", 0.25);
      flor(g, -450, -330, 86, "#c9a7d8", -2.2);
      if (w.tipo === "fim") {
        lacre(g, 0, 376, 88, (x - 1.2) / 0.5);
        g.globalAlpha = suave((x - 1.8) / 0.7);
        escreve(g, "Carta para o meu amor", { x: 0, y: 560, larg: 900, px: 46, cor: "#8d5560" });
      }
    }
    g.restore();
  }
  g.restore();
  // Luz de janela que atravessa a mesa
  brilho(g, L * 0.1, A * 0.08, 1300, "255 226 180", 0.3);
  lava(g, "#ffcf9a", 0.2, "soft-light");
  vinheta(g, 0.46, "70 30 24");
  grao(g, t, 0.08);
}

function luzes(q: Q) {
  const { g, t, f } = q;
  const n = q.cenas.length;
  const passo = 1240;
  const centro = (i: number) => {
    const w = q.cenas[i];
    const alto = w.tipo === "foto" ? cabe(foto(q, w), 840, 1120)[1] : 760;
    return (330 - 96 + 62 + alto / 2 - A * 0.46) * 0.8;
  };
  const c = camera(q, (i) => ({ x: i * passo, y: centro(i), a: 0, z: 1 }), Math.min(1.9, f.r.troca * 1.65), 0.12);
  const ceu = g.createLinearGradient(0, 0, 0, A);
  for (const [k, cor] of [[0, "#2a2148"], [0.42, "#6d3a68"], [0.7, "#d9707a"], [0.86, "#f6b183"], [1, "#f9cf9c"]] as const) ceu.addColorStop(k, cor);
  g.fillStyle = ceu;
  g.fillRect(0, 0, L, A);
  for (let j = 0; j < 46; j++) {
    const x = (((acaso(j, 1) * 1500 - c.x * 0.03) % 1500) + 1500) % 1500;
    g.fillStyle = `rgb(255 240 225 / ${0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * (1 + acaso(j, 4) * 2) + j))})`;
    g.beginPath();
    g.arc(x - 200, acaso(j, 2) * A * 0.42, 1.6 + acaso(j, 3) * 2.6, 0, 7);
    g.fill();
  }
  brilho(g, L * 0.5, A * 0.86, 900, "255 190 120", 0.6);
  for (const [par, y, cor, h] of [[0.12, 0.83, "#8a4a68", 130], [0.24, 0.9, "#5a2f52", 110], [0.42, 0.965, "#38203c", 80]] as const) {
    g.fillStyle = cor;
    g.beginPath();
    g.moveTo(0, A);
    for (let x = 0; x <= L; x += 36) {
      const u = (x + c.x * par) / 300;
      g.lineTo(x, A * y - h * (0.5 * Math.sin(u) + 0.32 * Math.sin(u * 2.3 + 1) + 0.12 * Math.sin(u * 5.1)));
    }
    g.lineTo(L, A);
    g.fill();
  }
  // Luzes desfocadas ao longe
  for (let j = 0; j < 26; j++) {
    const larg = 1700;
    const x = (((acaso(j, 11) * larg - c.x * (0.3 + 0.2 * acaso(j, 12))) % larg) + larg) % larg;
    const raio = 24 + acaso(j, 13) * 60;
    g.globalAlpha = 0.22 + 0.26 * (0.5 + 0.5 * Math.sin(t * 0.9 + j * 2.1));
    g.drawImage(bolha(j % 3 ? "255 206 140" : "255 150 150"), x - 260, A * (0.55 + 0.4 * acaso(j, 14)) - raio, raio * 2, raio * 2);
  }
  g.globalAlpha = 1;
  g.save();
  g.translate(L / 2, A / 2);
  g.scale(c.z, c.z);
  g.translate(-c.x, -A / 2 - c.y);
  const corda = (x: number) => 330 - 96 * Math.cos((x / passo) * 2 * PI);
  const fio = (dy: number, cor: string, w: number) => {
    g.strokeStyle = cor;
    g.lineWidth = w;
    g.beginPath();
    for (let x = c.x - 800; x <= c.x + 800; x += 40) g.lineTo(x, corda(x) + dy);
    g.stroke();
  };
  fio(0, "#2b1a2c", 6);
  for (let j = Math.floor((c.x - 800) / 155); j <= (c.x + 800) / 155; j++) {
    const x = j * 155 + 40;
    const y = corda(x) + 40;
    const acesa = 0.72 + 0.28 * Math.sin(t * (1.3 + acaso(j, 5)) + j * 1.9);
    g.fillStyle = "#3a2436";
    g.fillRect(x - 8, y - 42, 16, 24);
    brilho(g, x, y, 130, "255 196 110", 0.62 * acesa);
    g.fillStyle = "#fff2cf";
    g.beginPath();
    g.ellipse(x, y, 13, 18, 0, 0, 7);
    g.fill();
  }
  const vel = [q.i, q.i + 1].reduce((s, i) => s + (i > 0 && i < n ? Math.sin(preso(passou(q, i, 2.6)) * PI * 2) : 0), 0);
  for (let i = Math.max(0, q.i - 1); i <= Math.min(n - 1, q.i + 1); i++) {
    const w = q.cenas[i];
    const x0 = i * passo;
    g.save();
    g.translate(x0, corda(x0));
    g.rotate(vel * 0.05 + Math.sin(t * 1.1 + i) * 0.014);
    const pega = (x: number) => {
      g.fillStyle = "#d9a86c";
      g.beginPath();
      g.roundRect(x - 13, -34, 26, 86, 8);
      g.fill();
      g.fillStyle = "#8c5f38";
      g.fillRect(x - 13, 2, 26, 8);
    };
    if (w.tipo === "foto") {
      const ft = foto(q, w);
      const [lw, lh] = cabe(ft, 840, 1120);
      g.save();
      g.translate(0, lh / 2 + 62);
      impressa(g, ft, lw, lh, 28, ft?.legenda ? 146 : 28);
      if (ft?.legenda) escreve(g, ft.legenda, { x: 0, y: lh / 2 + 78, larg: lw, px: 80, fonte: MAO, estilo: "700", cor: "#5a2f52", maxLinhas: 1 });
      g.restore();
      pega(-lw * 0.33);
      pega(lw * 0.33);
    } else {
      const x = t - w.ini;
      const h = 780;
      g.save();
      g.translate(0, h / 2 + 40);
      sombra(g, 880, h, 8, 26);
      g.fillStyle = "#fff6e9";
      g.fillRect(-440, -h / 2, 880, h);
      g.strokeStyle = "#d9707a";
      g.lineWidth = 4;
      g.strokeRect(-404, -h / 2 + 36, 808, h - 72);
      escreve(g, w.tipo === "abre" ? f.m.titulo : f.m.final, { x: 0, y: w.tipo === "abre" ? -20 : -60, larg: 700, px: w.tipo === "abre" ? 158 : 112, cor: "#7a2c52", k: (x - 0.2) / 1.7, maxLinhas: 5 });
      if (w.tipo === "fim") escreve(g, "Carta para o meu amor", { x: 0, y: h / 2 - 92, larg: 700, px: 42, cor: "#b0647c", k: preso((x - 1.5) / 1) });
      else coracao(g, 0, h / 2 - 112, 66 * mola((x - 1.1) / 0.9), "#e85a7a");
      g.restore();
      pega(-300);
      pega(300);
    }
    g.restore();
  }
  g.restore();
  for (let j = 0; j < 9; j++) brilho(g, acaso(j, 41) * L + Math.sin(t * 0.7 + j * 2) * 90, A * (0.5 + 0.42 * acaso(j, 42)) + Math.cos(t * 0.9 + j) * 60, 20, "255 230 130", 0.5 + 0.5 * Math.sin(t * 2.2 + j * 1.7));
  lava(g, "#ffb07a", 0.16, "soft-light");
  vinheta(g, 0.42, "26 10 34");
  grao(g, t, 0.09);
}

function doEnvelope(q: Q) {
  const { g, t, f } = q;
  const n = q.cenas.length;
  const ceu = g.createLinearGradient(0, 0, 0, A);
  for (const [k, cor] of [[0, "#f7b7a8"], [0.45, "#f9d3bd"], [1, "#e7b9cf"]] as const) ceu.addColorStop(k, cor);
  g.fillStyle = ceu;
  g.fillRect(0, 0, L, A);
  brilho(g, L * 0.72, A * 0.2, 620, "255 236 200", 0.85);
  for (const [par, y0, cor, s] of [[8, 0.7, "255 232 226", 1.3], [18, 0.86, "250 214 222", 1.7]] as const)
    for (let j = 0; j < 9; j++) {
      const x = ((acaso(j, par) * 1700 + t * par) % 1700) - 300;
      const y = A * y0 + (acaso(j, par + 1) - 0.5) * 210;
      g.globalAlpha = 0.72;
      for (let u = 0; u < 5; u++) g.drawImage(luzinha(cor), x + (u - 2) * 90 * s - 170 * s, y + Math.sin(u * 2 + j) * 34 - 150 * s, 340 * s, 300 * s);
    }
  g.globalAlpha = 1;
  const [ew, eh, ex, ey] = [900, 600, L / 2, A * 0.79 + Math.sin(t * 1.1) * 9];
  const abre = q.cenas[0];
  const fim = q.cenas[n - 1];
  // Aba: fechada, abre no fim da abertura e fecha no final.
  const aba = macio((t - abre.fim + 1.35) / 0.9) * (1 - macio((t - fim.ini - 0.1) / 0.9));
  const inicio = q.i === 0 ? 1 - macio((t - abre.fim + 1.1) / 1.1) : 0;
  const final = q.i === n - 1 ? macio((t - fim.ini - 0.3) / 1.1) : 0;
  const meio = Math.max(inicio, final);
  const y = mix(ey, A * (final ? 0.62 : 0.5), meio);
  const esc = mix(1, 1.02, meio) * (0.97 + 0.03 * mola(t / 0.9));
  const listra = (x: number, yy: number, w: number, h: number, vertical: boolean) => {
    g.save();
    g.beginPath();
    g.rect(x, yy, w, h);
    g.clip();
    const tam = vertical ? h : w;
    for (let k = -1; k * 60 < tam + 60; k++) {
      g.fillStyle = k % 2 ? "#d9486a" : "#fff7ee";
      g.beginPath();
      const p0 = k * 60;
      const cantos = vertical ? [[x, yy + p0], [x + w, yy + p0 - 24], [x + w, yy + p0 + 36], [x, yy + p0 + 60]] : [[x + p0, yy + h], [x + p0 + 24, yy], [x + p0 + 84, yy], [x + p0 + 60, yy + h]];
      for (const [a, b] of cantos) g.lineTo(a, b);
      g.fill();
    }
    g.restore();
  };
  const fundoEnv = () => {
    g.save();
    g.translate(ex, y);
    g.scale(esc, esc);
    sombra(g, ew, eh, 0, 40, 0.5);
    g.fillStyle = "#e9cdb8";
    g.fillRect(-ew / 2, -eh / 2, ew, eh);
    if (aba > 0.5) desenhaAba();
    g.restore();
  };
  const desenhaAba = () => {
    const k = Math.cos(aba * PI);
    g.fillStyle = aba > 0.5 ? "#f0d9c6" : "#fbeee0";
    g.beginPath();
    g.moveTo(-ew / 2, -eh / 2);
    g.lineTo(0, -eh / 2 + eh * 0.62 * k);
    g.lineTo(ew / 2, -eh / 2);
    g.closePath();
    g.fill();
    g.strokeStyle = "rgb(150 90 80 / 0.35)";
    g.lineWidth = 3;
    g.stroke();
  };
  const frenteEnv = () => {
    g.save();
    g.translate(ex, y);
    g.scale(esc, esc);
    g.beginPath();
    g.moveTo(-ew / 2, -eh / 2);
    g.lineTo(0, eh * 0.1);
    g.lineTo(ew / 2, -eh / 2);
    g.lineTo(ew / 2, eh / 2);
    g.lineTo(-ew / 2, eh / 2);
    g.closePath();
    const p = g.createLinearGradient(0, -eh / 2, 0, eh / 2);
    p.addColorStop(0, "#f7e6d6");
    p.addColorStop(1, "#fff5ea");
    g.fillStyle = p;
    g.fill();
    g.save();
    g.clip();
    listra(-ew / 2, eh / 2 - 26, ew, 26, false);
    listra(-ew / 2, -eh / 2, 26, eh, true);
    listra(ew / 2 - 26, -eh / 2, 26, eh, true);
    g.restore();
    g.strokeStyle = "rgb(150 90 80 / 0.28)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-ew / 2, eh / 2);
    g.lineTo(-ew * 0.06, eh * 0.05);
    g.moveTo(ew / 2, eh / 2);
    g.lineTo(ew * 0.06, eh * 0.05);
    g.moveTo(-ew / 2, -eh / 2);
    g.lineTo(0, eh * 0.1);
    g.lineTo(ew / 2, -eh / 2);
    g.stroke();
    if (aba <= 0.5) desenhaAba();
    const quebra = q.i === n - 1 ? (t - fim.ini - 1.2) / 0.45 : 1;
    if (aba < 0.05) lacre(g, 0, eh * 0.12 - (q.i ? 0 : 0), 84, quebra);
    g.restore();
  };
  // As fotos que já saíram ficam num leque atrás.
  const lugar = (i: number) => ({ x: (i % 2 ? 1 : -1) * (290 + acaso(i, 51) * 70), y: A * 0.24 + acaso(i, 52) * 150, a: (i % 2 ? 1 : -1) * (0.1 + acaso(i, 53) * 0.16) });
  const carta = (i: number) => {
    const w = q.cenas[i];
    if (w.tipo !== "foto") return;
    const ft = foto(q, w);
    const [lw, lh] = cabe(ft, 800, 1010);
    const sobe = sai((t - w.ini + 0.75) / 1.25);
    const vai = macio((t - w.fim + 0.75) / 1.15);
    const junta = q.i === n - 1 ? macio((t - fim.ini + 0.2) / 0.8) : 0;
    if (sobe <= 0 || junta >= 1) return;
    const d = lugar(i);
    const giraA = (acaso(i, 54) - 0.5) * 0.12;
    g.save();
    const px = mix(L / 2, L / 2 + d.x, vai);
    const py = mix(mix(y + 120, A * 0.37, sobe), d.y, vai);
    g.translate(mix(px, L / 2, junta), mix(py, y - 60, junta));
    g.rotate(mix(giraA * sobe, d.a, vai) * (1 - junta) + Math.sin(t * 0.9 + i) * 0.008);
    const e = mix(mix(0.62, 1, sobe), 0.6, vai) * (1 - 0.5 * junta);
    g.scale(e, e);
    impressa(g, ft, lw, lh, 28, ft?.legenda ? 140 : 28);
    if (ft?.legenda) escreve(g, ft.legenda, { x: 0, y: lh / 2 + 74, larg: lw, px: 78, fonte: MAO, estilo: "700", cor: "#8d2140", maxLinhas: 1 });
    g.restore();
  };
  for (let i = Math.max(1, q.i - 5); i < q.i; i++) if (t - q.cenas[i].fim > 0.5 && q.i < n - 1) carta(i);
  const saindo = q.i + 1 < n && t > q.cenas[q.i + 1].ini - 0.75;
  fundoEnv();
  if (q.i > 0 && q.i < n - 1 && t - q.cenas[q.i - 1].fim <= 0.5 && q.i > 1) carta(q.i - 1);
  if (q.i === n - 1) for (let i = Math.max(1, n - 5); i < n - 1; i++) carta(i);
  if (q.c.tipo === "foto" && q.c.ini + 0.5 > t) carta(q.i);
  if (saindo) carta(q.i + 1);
  frenteEnv();
  if (q.c.tipo === "foto" && q.c.ini + 0.5 <= t) carta(q.i);
  if (q.i === 0) {
    const x = t - abre.ini;
    g.save();
    g.globalAlpha = 1 - suave((t - abre.fim + 1.3) / 0.5);
    escreve(g, f.m.titulo, { x: L / 2, y: A * 0.2, larg: 880, px: 160, cor: "#9c2744", k: (x - 0.3) / 1.6, maxLinhas: 3 });
    g.restore();
  }
  if (q.i === n - 1) {
    const x = t - fim.ini;
    escreve(g, f.m.final, { x: L / 2, y: A * 0.27, larg: 880, px: 120, cor: "#9c2744", k: (x - 0.7) / 1.7, maxLinhas: 5 });
    assina(g, A - 170, "#8d3a55", suave((x - 2) / 0.8));
  }
  for (let j = 0; j < 14; j++) {
    const v = (t * (0.07 + 0.05 * acaso(j, 61)) + acaso(j, 62)) % 1;
    coracao(g, acaso(j, 63) * L + Math.sin(t + j) * 50, A * (1.06 - v * 1.15), 20 + acaso(j, 64) * 30, j % 2 ? "#e85a7a" : "#fff4ee", Math.sin(t * 1.2 + j) * 0.5, 0.75 * Math.sin(v * PI));
  }
  lava(g, "#ffcfa0", 0.18, "soft-light");
  vinheta(g, 0.3, "120 50 60");
  grao(g, t, 0.07);
}

const DESENHOS: Record<string, (q: Q) => void> = { classico: cinema, super8, coracao: coracoes, mesa, luzes, envelope: doEnvelope };

/** Desenha o quadro do instante `t` (segundos), do tamanho da tela de desenho recebida. */
export function desenhaQuadro(g: G, W: number, H: number, f: Filme, t: number) {
  const { cenas, total } = f.r;
  const tt = preso(t, 0, total - 0.001);
  let i = cenas.findIndex((c) => tt < c.fim);
  if (i < 0) i = cenas.length - 1;
  const c = cenas[i];
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#000";
  g.fillRect(0, 0, W, H);
  const k = Math.max(W / L, H / A);
  g.setTransform(k, 0, 0, k, (W - L * k) / 2, (H - A * k) / 2);
  g.imageSmoothingQuality = "high";
  (DESENHOS[f.m.estilo] ?? cinema)({ g, f, t: tt, i, c, dentro: tt - c.ini, cenas });
  // Entra e sai do escuro
  lava(g, "#1a070d", Math.max(1 - suave(tt / 0.5), suave((tt - total + 0.7) / 0.6)));
  g.restore();
}

/** Abre as fotos (e uma cópia bem pequena, que ampliada vira o fundo desfocado) e as letras. */
export async function abreFilme(m: Montagem, lado = 1400): Promise<Filme> {
  const fontes = Promise.all([`italic 500 80px ${SERIFA}`, `700 80px ${MAO}`].map((x) => document.fonts.load(x, "Amor ção").catch(() => [])));
  const fotos = await Promise.all(
    m.fotos.map(async (f): Promise<Pronta | null> => {
      const a = await abreFoto(f.id, lado).catch(() => null);
      if (!a) return null;
      const fundo = document.createElement("canvas");
      fundo.width = 27;
      fundo.height = 48;
      const g = fundo.getContext("2d");
      if (g) {
        const k = Math.max(27 / a.w, 48 / a.h);
        g.imageSmoothingQuality = "high";
        g.filter = "blur(1.4px)";
        g.drawImage(a.img, (27 - a.w * k) / 2 - 1, (48 - a.h * k) / 2 - 1, a.w * k + 2, a.h * k + 2);
      }
      return { ...a, fundo, foco: f.foco ?? [0.5, 0.38], legenda: f.legenda ?? "" };
    }),
  );
  await fontes;
  return { m, r: fazRoteiro(m), fotos };
}
