/** Materiais desenhados por nós: papel, grão, folhagem, coração. Cada um é pintado uma vez e guardado. */
import { novaTela, pincel, type Foto, type Pincel, type Quadro, type Tela } from "./quadro";
import { ALT, dados, LARG } from "./util.ts";

/** Ladrilho de pontinhos claros e escuros, para grão de filme e textura de papel. */
export function grao(q: Quadro, forca = 0.16, lado = 240): Tela {
  return q.cofre.conta(`grao:${forca}:${lado}`, () => {
    const c = novaTela(lado, lado);
    const g = pincel(c);
    const im = g.createImageData(lado, lado);
    const r = dados(lado * 7);
    for (let i = 0; i < im.data.length; i += 4) {
      const v = (r() + r() + r()) / 1.5 - 1;
      const tom = v > 0 ? 255 : 20;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = tom;
      im.data[i + 3] = Math.abs(v) * forca * 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  });
}
/** Cobre uma área com o grão. `dx`/`dy` mudam o lugar dele (filme). */
export function poeGrao(g: Pincel, tile: Tela, x: number, y: number, w: number, h: number, escala = 1.6, dx = 0, dy = 0) {
  const p = g.createPattern(tile, "repeat");
  if (!p) return;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x + dx, y + dy);
  g.scale(escala, escala);
  g.fillStyle = p;
  g.fillRect(-dx / escala, -dy / escala, w / escala, h / escala);
  g.restore();
}

/** Papel de algodão: manchas largas, fibras e grão fino. `rebarba` = borda irregular em volta. */
export function papel(q: Quadro, chave: string, cor: string, w = LARG, h = ALT, op: { rebarba?: number; fibras?: number; contraste?: number } = {}) {
  const { rebarba = 0, fibras = 170, contraste = 1 } = op;
  return q.cofre.tela(`papel:${chave}:${cor}:${w}x${h}`, w, h, (g) => {
    const r = dados(chave.length * 31 + w);
    if (rebarba) {
      g.beginPath();
      const n = 90;
      const lado = (a: number, b: number, horiz: boolean, fixo: number, dir: number) => {
        for (let i = 0; i <= n; i++) {
          const v = a + ((b - a) * i) / n;
          const d = fixo + dir * rebarba * (0.25 + 0.55 * r() + 0.2 * Math.sin(i * 0.7));
          if (horiz) g.lineTo(v, d);
          else g.lineTo(d, v);
        }
      };
      lado(0, w, true, 0, 1);
      lado(0, h, false, w, -1);
      lado(w, 0, true, h, -1);
      lado(h, 0, false, 0, 1);
      g.closePath();
      g.clip();
    }
    g.fillStyle = cor;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const [x, y, s] = [r() * w, r() * h, 180 + r() * 420];
      const m = g.createRadialGradient(x, y, 0, x, y, s);
      const c = i % 2 ? "255,255,255" : "120,84,52";
      m.addColorStop(0, `rgba(${c},${(i % 2 ? 0.16 : 0.05) * contraste})`);
      m.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = m;
      g.fillRect(x - s, y - s, s * 2, s * 2);
    }
    poeGrao(g, grao(q, 0.11), 0, 0, w, h, 1.4);
    g.lineCap = "round";
    for (let i = 0; i < fibras; i++) {
      const [x, y, a, c] = [r() * w, r() * h, r() * 6.3, 14 + r() * 46];
      g.strokeStyle = i % 3 ? `rgba(110,80,54,${0.05 + r() * 0.07})` : `rgba(255,255,255,${0.16 + r() * 0.2})`;
      g.lineWidth = 0.7 + r() * 0.8;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a) * c * 0.5 + (r() - 0.5) * 22, y + Math.sin(a) * c * 0.5 + (r() - 0.5) * 22, x + Math.cos(a) * c, y + Math.sin(a) * c);
      g.stroke();
    }
    if (rebarba) {
      // A espessura da folha pega luz na borda.
      g.strokeStyle = "rgba(255,255,255,.55)";
      g.lineWidth = 5;
      g.strokeRect(rebarba * 0.5, rebarba * 0.5, w - rebarba, h - rebarba);
    }
  });
}

/** Escurece os cantos. */
export function vinheta(q: Quadro, cor = "30,16,10", forca = 0.32, w = LARG, h = ALT) {
  const c = q.cofre.tela(
    `vinheta:${cor}:${forca}:${w}x${h}`,
    w,
    h,
    (g) => {
      g.scale(1, h / w);
      const v = g.createRadialGradient(w / 2, w / 2, w * 0.36, w / 2, w / 2, w * 0.76);
      v.addColorStop(0, `rgba(${cor},0)`);
      v.addColorStop(0.6, `rgba(${cor},${forca * 0.35})`);
      v.addColorStop(1, `rgba(${cor},${forca})`);
      g.fillStyle = v;
      g.fillRect(0, 0, w, w);
    },
    Math.min(1, 0.25 / q.k),
  );
  q.g.drawImage(c, 0, 0, w, h);
}

/** Bola de luz macia, para brilhos, bokeh e vazamentos de luz. */
export function luz(q: Quadro, cor: string, miolo = 0): Tela {
  return q.cofre.tela(
    `luz:${cor}:${miolo}`,
    256,
    256,
    (g) => {
      const r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      r.addColorStop(0, `rgba(${cor},1)`);
      if (miolo) r.addColorStop(miolo, `rgba(${cor},.92)`);
      r.addColorStop(miolo + (1 - miolo) * 0.4, `rgba(${cor},.32)`);
      r.addColorStop(1, `rgba(${cor},0)`);
      g.fillStyle = r;
      g.fillRect(0, 0, 256, 256);
    },
    Math.max(0.4, 0.5 / q.k),
  );
}
export function poeLuz(q: Quadro, cor: string, x: number, y: number, raio: number, forca: number, miolo = 0, soma = true) {
  if (forca <= 0.003) return;
  const { g } = q;
  const antes = g.globalAlpha;
  const modo = g.globalCompositeOperation;
  g.globalAlpha = Math.min(1, forca) * antes;
  if (soma) g.globalCompositeOperation = "lighter";
  g.drawImage(luz(q, cor, miolo), x - raio, y - raio, raio * 2, raio * 2);
  g.globalAlpha = antes;
  g.globalCompositeOperation = modo;
}

/** Contorno de coração com centro em (x, y) e largura `l`. */
export function coracao(g: Pincel, x: number, y: number, l: number) {
  const s = l / 2;
  g.beginPath();
  g.moveTo(x, y + s * 0.86);
  g.bezierCurveTo(x - s * 1.5, y - s * 0.16, x - s * 0.86, y - s * 1.12, x, y - s * 0.38);
  g.bezierCurveTo(x + s * 0.86, y - s * 1.12, x + s * 1.5, y - s * 0.16, x, y + s * 0.86);
  g.closePath();
}

/** Folha de planta deitada para a direita a partir da origem. */
function folha(g: Pincel, x: number, y: number, ang: number, comp: number, larg: number, claro: string, escuro: string) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  const contorno = () => {
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(comp * 0.2, -larg * 0.72, comp * 0.74, -larg * 0.66, comp, 0);
    g.bezierCurveTo(comp * 0.74, larg * 0.66, comp * 0.2, larg * 0.72, 0, 0);
  };
  const c = g.createLinearGradient(0, -larg * 0.5, comp * 0.7, larg * 0.5);
  c.addColorStop(0, claro);
  c.addColorStop(1, escuro);
  contorno();
  g.fillStyle = c;
  g.fill();
  g.save();
  contorno();
  g.clip();
  g.fillStyle = "rgba(24,44,34,.13)";
  g.fillRect(0, 0, comp, larg);
  g.strokeStyle = "rgba(24,44,34,.2)";
  g.lineWidth = larg * 0.05;
  contorno();
  g.stroke();
  g.restore();
  g.strokeStyle = "rgba(255,255,255,.34)";
  g.lineWidth = Math.max(0.8, comp * 0.016);
  g.beginPath();
  g.moveTo(comp * 0.04, 0);
  g.quadraticCurveTo(comp * 0.5, -larg * 0.05, comp * 0.93, 0);
  g.stroke();
  g.restore();
}

export type Ramo = "eucalipto" | "oliveira" | "mosquitinho";
/**
 * Ramo prensado, com a sombra dele no papel. Nasce embaixo, no meio (w/2, h - 30), e cresce para cima.
 * 420×900 unidades.
 */
export function ramo(q: Quadro, tipo: Ramo, n = 0): Tela {
  return q.cofre.tela(`ramo:${tipo}:${n}`, 420, 900, (g, w, h) => {
    const r = dados(n * 97 + tipo.length * 13);
    const curva = (r() - 0.5) * 120 + (n % 2 ? 70 : -70);
    const caule = (p: number): [number, number, number] => {
      const x = w / 2 + curva * p * p;
      const y = h - 30 - (h - 110) * p;
      return [x, y, Math.atan2(-(h - 110), 2 * curva * p)];
    };
    g.shadowColor = "rgba(74,48,30,.34)";
    g.shadowBlur = 16 * q.k;
    g.shadowOffsetX = 7 * q.k;
    g.shadowOffsetY = 13 * q.k;
    const linha = (ate: number, larg: number, cor: string) => {
      g.strokeStyle = cor;
      g.lineCap = "round";
      for (let i = 0; i < 24; i++) {
        const [a, b] = [caule((i / 24) * ate), caule(((i + 1) / 24) * ate)];
        g.lineWidth = larg * (1 - i / 30);
        g.beginPath();
        g.moveTo(a[0], a[1]);
        g.lineTo(b[0], b[1]);
        g.stroke();
      }
    };
    if (tipo === "mosquitinho") {
      linha(0.8, 4, "#8d9a78");
      const galho = (x: number, y: number, a: number, c: number, nivel: number) => {
        const [x2, y2] = [x + Math.cos(a) * c, y + Math.sin(a) * c];
        g.strokeStyle = "#94a183";
        g.lineWidth = 1 + nivel * 0.8;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a) * c * 0.5 + 6, y + Math.sin(a) * c * 0.5, x2, y2);
        g.stroke();
        if (nivel) {
          for (let i = 0; i < 3; i++) galho(x2, y2, a + (i - 1) * (0.45 + r() * 0.3), c * (0.6 + r() * 0.2), nivel - 1);
          return;
        }
        for (let p = 0; p < 6; p++) {
          const b = (p / 6) * 6.283 + r();
          const s = 5.4 + r() * 2.4;
          g.fillStyle = p % 2 ? "#fffdf8" : "#f3ebe2";
          g.beginPath();
          g.ellipse(x2 + Math.cos(b) * s * 0.8, y2 + Math.sin(b) * s * 0.8, s, s * 0.72, b, 0, 6.3);
          g.fill();
        }
        g.fillStyle = "#d9c79a";
        g.beginPath();
        g.arc(x2, y2, 2.6, 0, 6.3);
        g.fill();
      };
      for (let i = 0; i < 9; i++) {
        const [x, y, a] = caule(0.26 + (i / 9) * 0.54);
        galho(x, y, a + (i % 2 ? 0.62 : -0.62) + (r() - 0.5) * 0.3, 84 * (1.1 - i * 0.05), 1);
      }
      return;
    }
    const euca = tipo === "eucalipto";
    linha(0.98, euca ? 6 : 5, euca ? "#8f8468" : "#7d7552");
    const pares = euca ? 11 : 15;
    for (let i = 0; i < pares; i++) {
      const p = 0.13 + (i / pares) * 0.85;
      const [x, y, a] = caule(p);
      const cresce = Math.sin(Math.min(1, p * 1.1 + 0.18) * Math.PI) * 0.55 + 0.45;
      for (const lado of [-1, 1]) {
        const abre = (euca ? 1.0 : 0.72) + (r() - 0.5) * 0.36;
        const comp = (euca ? 118 : 138) * cresce * (0.86 + r() * 0.28);
        const larg = euca ? comp * (0.74 + r() * 0.12) : comp * 0.27;
        const tom = r();
        const [claro, escuro] = euca ? (tom > 0.5 ? ["#b9c7b1", "#7f957f"] : ["#a8bcae", "#6d8877"]) : tom > 0.5 ? ["#a9b27f", "#6d7b4c"] : ["#97a173", "#5c6b45"];
        folha(g, x, y, a + lado * abre, comp, larg, claro, escuro);
      }
    }
    const [x, y, a] = caule(0.985);
    folha(g, x, y, a, euca ? 74 : 92, euca ? 48 : 26, "#b9c7b1", "#7f957f");
  });
}
/** Põe o ramo com o pé em (x, y), inclinado `ang` (0 = em pé), do tamanho `s`. */
export function poeRamo(q: Quadro, tipo: Ramo, n: number, x: number, y: number, ang: number, s = 1, espelho = false) {
  const { g } = q;
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.scale(espelho ? -s : s, s);
  g.drawImage(ramo(q, tipo, n), -210, -870, 420, 900);
  g.restore();
}

export type Casa = { i: number; x: number; y: number; w: number; h: number };
/** Reparte uma área entre as fotos, em fileiras, com casas parecidas com o formato delas. `cheia` = sem sobra. */
export function mural(fotos: Foto[], lista: number[], x: number, y: number, w: number, h: number, vao = 0, cheia = false): Casa[] {
  if (!lista.length) return [];
  let melhor: Casa[] = [];
  let custo = Infinity;
  for (let filas = 1; filas <= Math.min(6, lista.length); filas++) {
    const casas: Casa[] = [];
    let c = 0;
    const alto = (h - vao * (filas - 1)) / filas;
    for (let f = 0, k = 0; f < filas; f++) {
      const nesta = Math.floor(lista.length / filas) + (f >= filas - (lista.length % filas) ? 1 : 0);
      const pesos = lista.slice(k, k + nesta).map((i) => Math.min(1.5, Math.max(0.72, fotos[i].w / fotos[i].h)));
      const soma = pesos.reduce((a, b) => a + b, 0);
      const util = w - vao * (nesta - 1);
      // Fileira com poucas fotos fica no meio, em vez de esticar cada uma até virar tira.
      const ocupa = cheia ? util : Math.min(util, alto * soma * 1.2);
      let cx = x + (util - ocupa) / 2;
      for (const p of pesos) {
        const larg = (ocupa * p) / soma;
        const a = cheia ? alto : Math.min(alto, (larg / p) * 1.25);
        casas.push({ i: lista[k++], x: cx, y: y + f * (alto + vao) + (alto - a) / 2, w: larg, h: a });
        c += 1 - (larg * a) / (((w - vao * (nesta - 1)) / nesta) * alto) + 0.25 * Math.abs(Math.log(larg / a / p));
        cx += larg + vao;
      }
    }
    if (c / lista.length < custo) [melhor, custo] = [casas, c / lista.length];
  }
  return melhor;
}
