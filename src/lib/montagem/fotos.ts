/** A foto dentro da moldura: recorte que protege o foco, tratamento de cor e câmera devagar. */
import type { Foto, Pincel, Quadro, Tela } from "./quadro";
import { embaca, novaTela, pincel } from "./quadro";
import { limita, mistura } from "./util.ts";

/** Sem foco marcado: rosto costuma estar no terço de cima. */
export const FOCO_PADRAO: [number, number] = [0.5, 0.36];

/** Tamanho de moldura perto da foto: no máximo `corte` dela fica de fora de um lado. */
export function moldura(f: Pick<Foto, "w" | "h">, maxW: number, maxH: number, corte = 0.12) {
  const a = f.w / f.h;
  const caixa = maxW / maxH;
  const ar = a > caixa ? Math.max(caixa, a * (1 - corte)) : Math.min(caixa, a / (1 - corte));
  const w = Math.min(maxW, maxH * ar);
  return { w, h: w / ar };
}

/** Parte da foto (em pixels dela) que preenche uma janela de proporção `ar`, com o foco dentro. */
function recorte(f: Foto, ar: number) {
  const sw = Math.min(f.w, f.h * ar);
  const sh = sw / ar;
  const x = limita(f.foco[0] * f.w - sw * 0.5, 0, f.w - sw);
  const y = limita(f.foco[1] * f.h - sh * 0.4, 0, f.h - sh);
  return { x, y, sw, sh };
}

export type Trato = "natural" | "papel" | "filme" | "noite" | "claro" | "pb" | "instantanea" | "album";

/** Acerto de cor por estilo, feito uma vez por foto. */
function trata(g: Pincel, w: number, h: number, t: Trato) {
  const camada = (modo: GlobalCompositeOperation, cor: string | CanvasGradient, forca = 1) => {
    g.globalCompositeOperation = modo;
    g.globalAlpha = forca;
    g.fillStyle = cor;
    g.fillRect(0, 0, w, h);
  };
  if (t === "papel") {
    camada("saturation", "#7f7f7f", 0.12);
    camada("multiply", "#fff3e2", 0.8);
    camada("lighten", "#2a1f1c", 0.75);
  } else if (t === "filme") {
    camada("saturation", "#7f7f7f", 0.2);
    camada("soft-light", "#ff9d4d", 0.34);
    camada("multiply", "#ffedc9", 0.85);
    camada("lighten", "#3a1f22", 0.9);
  } else if (t === "noite") {
    camada("soft-light", "#6f7dff", 0.22);
    camada("multiply", "#eceaff", 0.8);
    camada("lighten", "#0e1236", 0.8);
  } else if (t === "claro") {
    camada("soft-light", "#ffe3ea", 0.4);
    camada("lighten", "#33202a", 0.6);
  } else if (t === "instantanea") {
    camada("saturation", "#7f7f7f", 0.14);
    camada("soft-light", "#ffd9a3", 0.3);
    camada("lighten", "#24282c", 0.95);
    camada("multiply", "#fffaea", 0.9);
  } else if (t === "album") {
    camada("saturation", "#7f7f7f", 0.18);
    camada("multiply", "#ffefd6", 0.9);
    camada("lighten", "#2c201a", 0.8);
  } else if (t === "pb") {
    camada("saturation", "#7f7f7f", 1);
    camada("overlay", "#8a8078", 0.35);
    camada("multiply", "#fbf3ea", 1);
  }
  g.globalCompositeOperation = "source-over";
  g.globalAlpha = 1;
}

type Revelada = { c: Tela; /** foco dentro do recorte, de 0 a 1 */ fx: number; fy: number };

/** Foto recortada e tratada para uma janela de `w`×`h`, já no tamanho em que vai aparecer. */
export function revela(q: Quadro, i: number, w: number, h: number, trato: Trato, folga = 1.12): Revelada {
  const f = q.fotos[i];
  const r = recorte(f, w / h);
  const inteira = Boolean(f.img);
  const c = q.cofre.tela(
    `foto:${i}:${Math.round(w)}x${Math.round(h)}:${trato}:${inteira ? 1 : 0}`,
    w,
    h,
    (g) => {
      const img = f.img ?? f.mini;
      const e = img.width / f.w;
      g.fillStyle = "#cbbfb4";
      g.fillRect(0, 0, w, h);
      g.drawImage(img, r.x * e, r.y * e, r.sw * e, r.sh * e, 0, 0, w, h);
      trata(g, w, h, trato);
    },
    // Nunca mais pixels do que a foto tem.
    Math.min(folga, Math.max(0.3, r.sw / (w * q.k))),
  );
  return { c, fx: limita((f.foco[0] * f.w - r.x) / r.sw), fy: limita((f.foco[1] * f.h - r.y) / r.sh) };
}

/** Câmera: zoom e deslize (-1 a 1, dentro da sobra do zoom) no começo e no fim. */
export type Camera = { z: [number, number]; x?: [number, number]; y?: [number, number] };

/** Movimentos calmos, um diferente do outro, sempre sem tirar o foco de quadro. */
export const CAMERAS: Camera[] = [
  { z: [1.0, 1.1] },
  { z: [1.12, 1.02], x: [0.5, 0] },
  { z: [1.05, 1.12], y: [0.7, -0.1] },
  { z: [1.13, 1.03], x: [-0.5, 0] },
];

/** Desenha a foto na janela (x, y, w, h), com a câmera no ponto `p` do caminho. */
export function foto(q: Quadro, i: number, x: number, y: number, w: number, h: number, trato: Trato, p = 0, cam: Camera = { z: [1, 1] }) {
  const { c, fx, fy } = revela(q, i, w, h, trato, Math.min(1.14, Math.max(...cam.z)));
  const z = Math.max(1, mistura(cam.z[0], cam.z[1], p));
  const sobra = 1 - 1 / z;
  const anda = (foco: number, d?: [number, number]) => limita(foco * sobra + (d ? mistura(d[0], d[1], p) * sobra * 0.5 : 0), 0, sobra);
  q.g.drawImage(c, anda(fx, cam.x) * c.width, anda(fy, cam.y) * c.height, c.width / z, c.height / z, x, y, w, h);
}

/** A própria foto, bem embaçada, para encher o quadro atrás dela. */
export function nevoa(q: Quadro, i: number, trato: Trato, w = 1080, h = 1920): Tela {
  const f = q.fotos[i];
  return q.cofre.tela(
    `nevoa:${i}:${w}x${h}:${trato}`,
    w,
    h,
    (g) => {
      const mini = novaTela(w / 12, h / 12);
      const m = pincel(mini);
      const r = recorte(f, w / h);
      const e = f.mini.width / f.w;
      m.drawImage(f.mini, r.x * e, r.y * e, r.sw * e, r.sh * e, 0, 0, mini.width, mini.height);
      embaca(mini, 5, 2);
      g.drawImage(mini, 0, 0, w, h);
      trata(g, w, h, trato);
      mini.width = mini.height = 0;
    },
    Math.min(1, 0.3 / q.k),
  );
}
