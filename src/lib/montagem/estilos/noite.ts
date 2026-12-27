/** Noite estrelada: a foto na lua, a câmera subindo pelo céu e um coração de constelação no fim. */
import { coracao, poeLuz, vinheta } from "../arte";
import { CAMERAS, foto, moldura } from "../fotos";
import { bloco, escreve } from "../letras";
import { passagem } from "../passagem";
import { cantos, poeSombra, solto, type Estilo, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { acaso, ALT, LARG, limita, mistura, onda, pousa, suave, trecho, vai } from "../util";

const PRATA = "#eef0ff";
const ANTES = 0.75;
const DEPOIS = 0.7;

const estrelas = (q: Quadro, n: number, quantas: number, tam: number) =>
  q.cofre.tela(`estrelas${n}`, LARG, ALT, (g, w, h) => {
    for (let i = 0; i < quantas; i++) {
      const s = tam * (0.35 + acaso(i * 3 + n) ** 3 * 1.6);
      g.fillStyle = ["#ffffff", "#cfd8ff", "#ffe9cf"][i % 3];
      g.globalAlpha = 0.35 + acaso(i * 5 + n) * 0.65;
      g.beginPath();
      g.arc(acaso(i * 7 + n * 999) * w, acaso(i * 11 + n * 777) * h, s, 0, 6.3);
      g.fill();
    }
  });

function ceu(q: Quadro, alto: number, sobe: number) {
  const { g, t } = q;
  const c = g.createLinearGradient(0, 0, 0, ALT);
  // Quanto mais alto, mais fundo e violeta.
  const h = limita(alto / Math.max(1, q.r.cenas.length - 1));
  const tom = (a: number[], b: number[]) => `rgb(${a.map((v, i) => Math.round(mistura(v, b[i], h))).join(",")})`;
  c.addColorStop(0, tom([10, 16, 48], [9, 8, 34]));
  c.addColorStop(0.55, tom([31, 45, 104], [38, 25, 84]));
  c.addColorStop(1, tom([88, 84, 150], [92, 48, 118]));
  g.fillStyle = c;
  g.fillRect(0, 0, LARG, ALT);
  // Via láctea.
  const via = q.cofre.tela(
    "via-lactea",
    LARG,
    ALT + 400,
    (v) => {
      const d = { ...q, g: v };
      for (let i = 0; i < 9; i++) poeLuz(d, i % 2 ? "150,130,235" : "90,130,230", 80 + i * 125, 1600 - i * 150, 380, 0.15);
    },
    Math.min(1, 0.25 / q.k),
  );
  solto(g, () => {
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.86 + 0.14 * onda(t, 11);
    g.drawImage(via, 0, -200 + 100 * Math.sin(sobe / 1900), LARG, ALT + 400);
  });
  [[1, 260, 2.6, 0.08], [2, 120, 3.8, 0.2], [3, 34, 5.6, 0.42]].forEach(([n, qt, tam, par]) => {
    const y = (sobe * par + t * 5 * par) % ALT;
    const e = estrelas(q, n, qt, tam);
    g.drawImage(e, 0, y, LARG, ALT);
    g.drawImage(e, 0, y - ALT, LARG, ALT);
  });
  for (let i = 0; i < 14; i++) {
    const y = (acaso(i + 50) * ALT + sobe * 0.42) % ALT;
    const b = Math.max(0, onda(t, 2.4 + acaso(i) * 2.6, acaso(i + 20)));
    poeLuz(q, "214,224,255", acaso(i + 70) * LARG, y, 16 + 34 * b, 0.35 + 0.65 * b);
  }
}

/** Estrela cadente que cruza o quadro. */
function cadente(q: Quadro, quando: number, x: number, y: number) {
  const p = trecho(q.t, quando, quando + 0.75);
  if (p <= 0 || p >= 1) return;
  const { g } = q;
  const [dx, dy] = [-760 * p, 420 * p];
  solto(g, () => {
    const r = g.createLinearGradient(x + dx, y + dy, x + dx + 330, y + dy - 182);
    r.addColorStop(0, `rgba(255,255,255,${Math.sin(p * Math.PI)})`);
    r.addColorStop(1, "rgba(200,214,255,0)");
    g.strokeStyle = r;
    g.lineWidth = 5;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(x + dx, y + dy);
    g.lineTo(x + dx + 330, y + dy - 182);
    g.stroke();
    poeLuz(q, "255,255,255", x + dx, y + dy, 34, Math.sin(p * Math.PI));
  });
}

/** Linhas finas de estrela em estrela; `p` é o quanto já se ligou. */
function constelacao(q: Quadro, pontos: number[][], p: number, fecha = false) {
  const { g, t } = q;
  const lista = fecha ? [...pontos, pontos[0]] : pontos;
  g.strokeStyle = "rgba(222,228,255,.55)";
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(lista[0][0], lista[0][1]);
  const ate = p * (lista.length - 1);
  for (let i = 1; i < lista.length && i - 1 < ate; i++) {
    const u = Math.min(1, ate - i + 1);
    g.lineTo(mistura(lista[i - 1][0], lista[i][0], u), mistura(lista[i - 1][1], lista[i][1], u));
  }
  g.stroke();
  pontos.forEach(([x, y], i) => {
    const e = limita(ate - i + 1);
    if (e <= 0) return;
    poeLuz(q, "206,216,255", x, y, 46 * e, 0.7 + 0.25 * onda(t, 2.2, i * 0.21));
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x, y, 6 * e, 0, 6.3);
    g.fill();
  });
}

function morros(q: Quadro) {
  const { g } = q;
  [["#1b2350", 1560, 0.4], ["#121839", 1680, 1.7], ["#0a0e26", 1790, 3.1]].forEach(([cor, y, f]) => {
    g.fillStyle = cor as string;
    g.beginPath();
    g.moveTo(-40, ALT + 60);
    for (let x = -40; x <= LARG + 40; x += 40) g.lineTo(x, (y as number) + Math.sin(x / 210 + (f as number)) * 46 + Math.sin(x / 97 + (f as number) * 2) * 14);
    g.lineTo(LARG + 40, ALT + 60);
    g.fill();
  });
}

function abertura(q: Quadro) {
  const { g, t, m, r } = q;
  const s = pousa(trecho(t, 0, 1.8), 4);
  const [x, y, raio] = [540, 640 + (1 - s) * 260, 372];
  poeLuz(q, "190,204,255", x, y, 900, 0.5 * s);
  poeLuz(q, "255,246,224", x, y, 560, 0.75 * s, 0.6);
  solto(g, () => {
    g.beginPath();
    g.arc(x, y, raio, 0, 6.3);
    g.clip();
    foto(q, 0, x - raio, y - raio, raio * 2, raio * 2, "noite", t / r.cenas[0].ate, CAMERAS[0]);
    // Borda macia, como a luz da própria lua.
    const b = g.createRadialGradient(x, y, raio * 0.72, x, y, raio);
    b.addColorStop(0, "rgba(255,246,226,0)");
    b.addColorStop(1, "rgba(255,246,226,.82)");
    g.fillStyle = b;
    g.fillRect(x - raio, y - raio, raio * 2, raio * 2);
  });
  morros(q);
  if (m.titulo) escreve(q, bloco(q, "titulo", m.titulo, { fonte: "italiana", corpo: 150, largura: 900, altura: 330, linhas: 2, entrelinha: 1.1, espaco: 0.04, cor: PRATA, aura: ["rgba(150,170,255,.9)", 0.2] }), 540, 1300, trecho(t, 0.6, 2.5), "letras");
  if (q.fotos[0].legenda) escreve(q, bloco(q, "sub", q.fotos[0].legenda, { fonte: "italiana", corpo: 58, largura: 860, linhas: 2, espaco: 0.06, cor: "#dfe4ff", aura: ["rgba(20,24,70,.9)", 0.3] }), 540, 1500, trecho(t, 1.9, 2.9), "letras");
}

function cena(q: Quadro, i: number) {
  const { g, t } = q;
  const c = q.r.cenas[i];
  const p = limita((t - c.de + ANTES) / (c.ate - c.de + ANTES * 2));
  const dupla = c.fotos.length === 2;
  const texto = c.fotos.map((f) => q.fotos[f].legenda).filter(Boolean).join("  ·  ");
  const casas = c.fotos.map((f, n) => {
    const larga = deitada(q.fotos[f]);
    const k = dupla ? moldura(q.fotos[f], 860, 600, 0.16) : moldura(q.fotos[f], larga ? 940 : 840, larga ? 860 : 1260, larga ? 0.26 : 0.12);
    return { f, ...k, y: dupla ? (n ? 1160 : 500) : larga ? 800 : 820 };
  });
  casas.forEach((k, n) => {
    const boia = onda(t, 8, acaso(i + n)) * 9;
    const [x, y] = [540 - k.w / 2, k.y - k.h / 2 + boia];
    poeSombra(q, "brilho", x, y, k.w, k.h, 70, "rgba(132,150,255,.75)");
    solto(g, () => {
      cantos(g, x, y, k.w, k.h, 26);
      g.clip();
      foto(q, k.f, x, y, k.w, k.h, "noite", p, CAMERAS[(i + n) % 4]);
    });
    g.strokeStyle = "rgba(236,240,255,.8)";
    g.lineWidth = 3;
    cantos(g, x, y, k.w, k.h, 26);
    g.stroke();
  });
  const topo = casas[0].y - casas[0].h / 2;
  const fim = casas[casas.length - 1].y + casas[casas.length - 1].h / 2;
  const pc = suave(trecho(t, c.de + 0.1, c.de + 1.8));
  const v = (n: number) => (acaso(i * 17 + n) - 0.5) * 44;
  const inv = i % 2 ? 1 : -1;
  const px = (x: number) => (inv > 0 ? x : LARG - x);
  constelacao(q, [[px(60), topo + 250], [px(96 + v(1)), topo + 40], [px(300), topo - 46 + v(2)], [px(560), topo - 26 + v(3) * 0.5], [px(760), topo - 80]], pc);
  const y = texto ? Math.min(1640, fim + 170) : fim + 90;
  if (!texto) constelacao(q, [[px(380), y + v(4)], [px(620), y + 60], [px(800), y + 10 + v(5)], [px(985), y + 90], [px(1020), y - 160]], pc);
  else escreve(q, bloco(q, `l${i}`, texto, { fonte: "italiana", corpo: 84, largura: 900, linhas: 2, espaco: 0.03, cor: PRATA, aura: ["rgba(30,30,90,.9)", 0.25] }), 540, y, trecho(t, c.de + 0.35, c.de + 1.5), "letras");
  cadente(q, c.de + 0.9, i % 2 ? 1100 : 900, 60 + acaso(i) * 200);
}

function final(q: Quadro, de: number) {
  const { g, t, fotos, m } = q;
  const n = fotos.length;
  const pontos = Array.from({ length: n }, (_, i) => {
    // A primeira na ponta de baixo e as outras a distâncias iguais: o coração se lê com qualquer número.
    const a = curva[Math.floor((((i + 0.5 * n) / n) % 1) * curva.length)];
    return [540 + a[0] * 25.5, 740 - a[1] * 31];
  });
  const vizinha = Math.min(...pontos.map(([x, y], i) => Math.min(...pontos.map(([a, b], j) => (i === j ? 9999 : Math.hypot(x - a, y - b))))));
  const raio = limita(vizinha * 0.46, 40, 132);
  const pc = suave(trecho(t, de - 0.1, de + 1.9));
  const bate = 1 + 0.012 * onda(t, 2.4) + 0.05 * (1 - pousa(trecho(t, de - 0.5, de + 1.6)));
  solto(g, () => {
    g.translate(540, 740);
    g.scale(bate, bate);
    g.translate(-540, -740);
    poeLuz(q, "150,140,255", 540, 740, 760, 0.35 * pc);
    solto(g, () => {
      g.globalAlpha = 0.85 * pc;
      g.strokeStyle = "#dfe4ff";
      g.lineWidth = 3;
      g.beginPath();
      curva.slice(0, Math.ceil(curva.length * pc)).forEach(([x, y]) => g.lineTo(540 + x * 25.5, 740 - y * 31));
      g.stroke();
    });
    for (let i = 0; i < curva.length * pc; i += 7) {
      const [x, y] = [540 + curva[i][0] * 25.5, 740 - curva[i][1] * 31];
      poeLuz(q, "226,232,255", x, y, 17 + 9 * onda(t, 2, i * 0.13), 0.95);
    }
    pontos.forEach(([x, y], i) => {
      const e = pousa(trecho(t, de + (i / n) * 1.5, de + 0.6 + (i / n) * 1.5), 4);
      if (e <= 0) return;
      const s = raio * e;
      poeLuz(q, "190,204,255", x, y, s * 1.7, 0.75);
      solto(g, () => {
        g.beginPath();
        g.arc(x, y, s, 0, 6.3);
        g.clip();
        foto(q, i, x - s, y - s, s * 2, s * 2, "noite", 0.4, CAMERAS[0]);
      });
      g.strokeStyle = "#f3f4ff";
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y, s, 0, 6.3);
      g.stroke();
    });
    g.fillStyle = `rgba(255,214,226,${pc * 0.95})`;
    if (n < 15) {
      coracao(g, 540, 850, 66);
      g.fill();
    }
  });
  if (m.final) escreve(q, bloco(q, "final", m.final, { fonte: "italiana", corpo: 122, largura: 960, altura: 380, linhas: 3, entrelinha: 1.12, espaco: 0.03, cor: PRATA, aura: ["rgba(40,30,100,.9)", 0.24] }), 540, 1630, trecho(t, de + 1, de + 3), "letras");
  cadente(q, de + 0.4, 1150, 120);
  cadente(q, de + 2.6, 900, 40);
}
/** Contorno do coração em passos do mesmo tamanho. */
const curva = (() => {
  const bruto = Array.from({ length: 721 }, (_, i) => {
    const a = (i / 720) * Math.PI * 2;
    return [16 * Math.sin(a) ** 3, 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)];
  });
  const saida = [bruto[0]];
  let anda = 0;
  for (let i = 1; i < bruto.length; i++) {
    anda += Math.hypot(bruto[i][0] - bruto[i - 1][0], bruto[i][1] - bruto[i - 1][1]);
    if (anda > 0.45) {
      saida.push(bruto[i]);
      anda -= 0.45;
    }
  }
  return saida;
})();

export const noite: Estilo = {
  id: "noite",
  nome: "Noite estrelada",
  frase: "A foto de vocês na lua e entre constelações.",
  clima: "cordas",
  fontes: ["italiana"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g, t, r } = q;
    const { i, p } = passagem(r, t, ANTES, DEPOIS);
    const e = vai(p, 3);
    const onde = i ? i - 1 + e : 0;
    const PASSO = 2150;
    const sobe = onde * PASSO;
    ceu(q, onde, sobe);
    for (const n of i ? [i - 1, i] : [0]) {
      const y = sobe - n * PASSO;
      if (Math.abs(y) > PASSO - 4) continue;
      solto(g, () => {
        g.translate(0, y);
        const c = r.cenas[n];
        if (c.tipo === "abertura") abertura(q);
        else if (c.tipo === "final") final(q, c.de);
        else cena(q, n);
      });
    }
    if (i && p < 1) {
      // Entre um céu e outro, a câmera atravessa as nuvens.
      const nuvem = Math.sin(p * Math.PI);
      for (let n = 0; n < 11; n++)
        poeLuz(q, n % 3 ? "186,190,240" : "150,140,220", acaso(i * 40 + n) * LARG, sobe - i * PASSO + PASSO / 2 + 880 + (acaso(i * 60 + n) - 0.5) * 620, 330 + acaso(n) * 260, 0.42 * nuvem, 0, false);
    }
    vinheta(q, "4,4,22", 0.45);
  },
};
