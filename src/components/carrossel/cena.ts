/**
 * Geometria de cada layout. O carrossel vivo (motor.ts) e o desenho parado (parado.ts) fazem a mesma conta,
 * por isso saem iguais. Medidas em px da caixa; `u` = 1% do lado do desenho, então tudo cresce junto.
 *
 * `p` é a posição do carrossel em fotos (1,5 = entre a segunda e a terceira) e nunca volta a zero;
 * `d` é a distância de uma peça até a frente: 0 = na frente, 1 = a próxima, -1 = a que acabou de sair.
 */
import {
  ARO,
  ARO_PERFIL,
  barbante,
  BRILHO_FILME,
  cantosDaCarta,
  CORACAO,
  CORACAO_PAPEL,
  CORRENTE,
  FURO,
  PREGADOR,
  RABISCO,
  SOMBRA_CHAO,
} from "./arte";

export type Medida = { w: number; h: number };
export type Caixa = Medida & { x: number; y: number };
export type Sombra = { y: number; b: number; cor: string };
/** Centro da peça a partir do centro da caixa, giro em graus, `veu` = quanto escurece. */
export type Pose = { x: number; y: number; z: number; ry: number; rz: number; s: number; o: number; veu: number };
/** Andamento de uma troca: `t` 0 a 1, `dir` o sentido (0 = parado ou no dedo), `ref` a foto de onde saiu. */
export type Momento = { t: number; dir: number; ref: number };
export type Enfeite = Caixa & { src: string; atras?: boolean };
export type Peca = Medida & {
  raio: number;
  /** Onde a foto fica dentro da peça. */
  foto: Caixa;
  raioFoto: number;
  /** Cor do papel em volta da foto. */
  papel?: string;
  /** A foto não enche a janela: a sobra é ela mesma, desfocada. */
  borrado?: boolean;
  /** A foto se desfaz no papel pelas beiradas. */
  esmaece?: boolean;
  /** Recorte (SVG). */
  recorte?: string;
  sombra?: Sombra[];
  enfeites?: Enfeite[];
};
export type Adereco = Medida & {
  onde: "atras" | "dentro" | "frente";
  src?: string;
  /** Largura do desenho que se repete na horizontal. */
  repete?: number;
  /** "tinta" = cor da letra da folha. */
  cor?: string;
  raio?: number;
  sombra?: Sombra[];
  pose: (p: number, m: Momento) => Pose;
};
export type Cena = {
  palco: Caixa & { raio: number; recorta?: boolean; sombra?: Sombra[] };
  /** Distância do olho, em px (0 = sem perspectiva). */
  perspectiva: number;
  /** Some nas laterais da caixa. */
  esmaeceLados?: boolean;
  /** A foto se aproxima devagar enquanto está na frente. */
  aproxima?: boolean;
  peca: (i: number) => Peca;
  pose: (k: number, p: number, m: Momento) => Pose;
  aderecos: Adereco[];
  /** O conjunto inteiro se mexe a cada troca (o coração bate). */
  corpo?: (m: Momento) => number;
  /** Quanto o dedo anda para passar uma foto. */
  passo: number;
  /** Duração da troca (ms) e a curva dela. */
  dur: number;
  curva: [number, number, number, number];
};

/** Peças no palco para dar a volta sem falha: com poucas fotos elas se repetem. */
const MINIMO: Record<string, number> = { classico: 3, polaroides: 4, varal: 6, coracao: 2, dissolver: 2, baralho: 3, vitrine: 5, revista: 4, filme: 8, cubo: 4, medalhao: 2 };
export const quantasPecas = (layout: string, n: number) => n * Math.ceil((MINIMO[layout] ?? 3) / n);

/** Ponto da foto que fica quando sobra: um pouco acima do meio, onde costuma estar o rosto. */
export const FOCO = { x: 0.5, y: 0.32 };
export const PARADO: Momento = { t: 1, dir: 0, ref: 0 };
/** Largura da beirada que se desfaz (parte do lado) e a descida dela, do papel para a foto. */
export const BEIRADA = 0.17;
export const DESCIDA = [0, 0.06, 0.2, 0.42, 0.66, 0.85, 0.96, 1];
/** Idem, nas laterais do varal. */
export const LATERAL = 0.12;

const PAPEL = "#fffdf8";
const ZERO: Pose = { x: 0, y: 0, z: 0, ry: 0, rz: 0, s: 1, o: 1, veu: 0 };
const TINTA = "46 28 18";
const sombra = (y: number, b: number, a: number): Sombra => ({ y, b, cor: `rgb(${TINTA} / ${a})` });

const limita = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 a 1, suave, enquanto x vai de a até b. */
const rampa = (x: number, a: number, b: number) => {
  const t = limita((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const resto = (a: number, b: number) => ((a % b) + b) % b;
/** Sorteio fixo (-1 a 1): cada foto cai torta sempre do mesmo jeito. */
const acaso = (i: number, s: number) => {
  const x = Math.sin((i + 1) * 127.1 + s * 311.7) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
};
const seno = (graus: number) => Math.sin((graus * Math.PI) / 180);
const cosseno = (graus: number) => Math.cos((graus * Math.PI) / 180);
const razao = (f: Medida) => limita((f?.w || 1) / (f?.h || 1), 0.3, 3.4);

/** Distância da peça até a frente, na volta de `total` peças. As que passam de `depois` já são as de trás. */
function volta(k: number, p: number, total: number, depois: number) {
  const d = resto(k - p, total);
  return d > depois + 1e-9 ? d - total : d;
}

/** Maior quadro dentro de w × h que corta no máximo `corte` do lado que sobra da foto. */
function quadro(foto: Medida, w: number, h: number, corte = 0.14): Medida {
  const a = razao(foto);
  const s = w / h;
  const c = a > s ? Math.max(s, a * (1 - corte)) : Math.min(s, a / (1 - corte));
  return c > s ? { w, h: w / c } : { w: h * c, h };
}
const noMeio = (q: Medida, w: number, h: number): Caixa => ({ x: (w - q.w) / 2, y: (h - q.h) / 2, ...q });

/** Fotos de larguras diferentes lado a lado: onde fica o centro de cada uma e o da fita na posição p. */
function trilho(larguras: number[], vao: number) {
  const n = larguras.length;
  const c = [0];
  for (let j = 1; j <= n; j++) c[j] = c[j - 1] + larguras[j - 1] / 2 + vao + larguras[j % n] / 2;
  const centro = (k: number) => Math.floor(k / n) * c[n] + c[resto(k, n)];
  return { centro, em: (p: number) => mistura(centro(Math.floor(p)), centro(Math.floor(p) + 1), p - Math.floor(p)) };
}

/** Pontinhos: um por foto e a marca que anda por cima deles. */
function pontos(n: number, u: number, y: number): Adereco[] {
  if (n < 2) return [];
  const r = Math.max(1.5, 1.15 * u);
  const vao = r * 4.3;
  const x = (j: number) => (j - (n - 1) / 2) * vao;
  const bola = { onde: "frente", w: r * 2, h: r * 2, raio: r, cor: "tinta" } as const;
  return [
    ...Array.from({ length: n }, (_, j): Adereco => ({ ...bola, pose: () => ({ ...ZERO, x: x(j), y, o: 0.3 }) })),
    {
      ...bola,
      w: r * 4.2,
      pose: (p) => {
        const a = Math.floor(p);
        const f = p - a;
        const [de, para] = [resto(a, n), resto(a + 1, n)];
        if (para > de) return { ...ZERO, x: mistura(x(de), x(para), f), y, o: 0.92 };
        // Da última para a primeira: some de um lado e aparece do outro, sem atravessar a fila.
        return f < 0.5 ? { ...ZERO, x: x(de), y, o: 0.92 * (1 - 2 * f) } : { ...ZERO, x: x(para), y, o: 0.92 * (2 * f - 1) };
      },
    },
  ];
}

/** Papel com a foto dentro e a mesma margem dos quatro lados (`pe` = margem de baixo). */
function moldura(q: Medida, m: number, pe = m): Pick<Peca, "w" | "h" | "foto" | "papel"> {
  return { w: q.w + 2 * m, h: q.h + m + pe, foto: { x: m, y: m, ...q }, papel: PAPEL };
}

type Monta = (W: number, H: number, fotos: Medida[], M: number) => Cena;
const caixa = (W: number, H: number) => ({ x: 0, y: 0, w: W, h: H, raio: 0 });

const CENAS: Record<string, Monta> = {
  /** Janela de cantos macios; as fotos deslizam por dentro, com pontinhos embaixo. */
  classico(W, H, fotos, M) {
    const u = Math.min(W, H) / 100;
    const pe = Math.max(8.4 * u, 11);
    const w = Math.round(W);
    const h = Math.round(H - pe);
    const vao = 3 * u;
    return {
      palco: { x: 0, y: -(H - h) / 2, w, h, raio: 4.2 * u, recorta: true, sombra: [sombra(0.5 * u, 1.2 * u, 0.2), sombra(1.8 * u, 5.5 * u, 0.2)] },
      perspectiva: 0,
      peca: (i) => {
        const q = quadro(fotos[i], w, h, 0.21);
        return { w, h, raio: 0, foto: noMeio(q, w, h), raioFoto: 0, borrado: q.w < w - 1 || q.h < h - 1 };
      },
      pose: (k, p) => {
        const d = volta(k, p, M, M / 2);
        return { ...ZERO, x: d * (w + vao), o: Math.abs(d) < 1 ? 1 : 0 };
      },
      aderecos: pontos(fotos.length, u, H / 2 - pe * 0.36),
      passo: w + vao,
      dur: 660,
      curva: [0.42, 0, 0.1, 1],
    };
  },

  /** Instantâneas jogadas numa pilha torta: a próxima chega pela direita e pousa em cima. */
  polaroides(W, H, fotos, M) {
    const u = Math.min(W, H) / 100;
    const FUNDO = 3;
    return {
      palco: caixa(W, H),
      perspectiva: 0,
      peca: (i) => {
        const p = moldura(quadro(fotos[i], 61 * u, 61 * u), 3.3 * u, 12 * u);
        return {
          ...p,
          raio: 0.9 * u,
          raioFoto: 0.4 * u,
          sombra: [sombra(0.5 * u, 1.3 * u, 0.24), sombra(2.4 * u, 6.5 * u, 0.22)],
          enfeites: i % 3 === 1 ? [{ src: RABISCO, w: 8 * u, h: 7.2 * u, x: p.w - 13.5 * u, y: p.h - 9.8 * u }] : [],
        };
      },
      pose: (k, p) => {
        const d = volta(k, p, M, 1);
        const i = k % fotos.length;
        const torta = (k % 2 ? 1 : -1) * (2.2 + 3 * Math.abs(acaso(i, 1)));
        const x = acaso(i, 2) * 4.6 * u;
        const y = acaso(i, 3) * 3 * u;
        if (d > 0) return { x: x + 58 * u * d, y: y - 15 * u * d * (2 - d), z: 20, ry: 0, rz: torta + 17 * d, s: 1 + 0.1 * d, o: rampa(1 - d, 0, 0.32), veu: 0 };
        return { x, y, z: 10 + Math.max(d, -9), ry: 0, rz: torta, s: 1, o: 1 - rampa(-d, FUNDO - 0.7, FUNDO), veu: 0.06 * Math.min(1, -d) };
      },
      aderecos: [],
      passo: 78 * u,
      dur: 780,
      curva: [0.3, 0.1, 0.16, 1],
    };
  },

  /** Fotos penduradas num barbante: a fila anda e cada uma balança até parar. */
  varal(W, H, fotos, M) {
    const u = Math.min(W / 100, H / 64);
    const m = 1.7 * u;
    const pecas = fotos.map((f) => moldura(quadro(f, 44 * u, 40 * u), m, 2.4 * u));
    const fita = trilho(
      pecas.map((q) => q.w),
      5.5 * u,
    );
    const teto = -27 * u;
    const barriga = 6 * u;
    const corda = (x: number) => teto + barriga * (1 - limita((2 * x) / W, -1, 1) ** 2);
    return {
      palco: caixa(W, H),
      perspectiva: 0,
      esmaeceLados: true,
      peca: (i) => ({
        ...pecas[i],
        raio: 0.5 * u,
        raioFoto: 0.2 * u,
        sombra: [sombra(0.4 * u, 1 * u, 0.22), sombra(2.2 * u, 4.6 * u, 0.24)],
        enfeites: [{ src: PREGADOR, w: 4 * u, h: 10.4 * u, x: pecas[i].w / 2 - 2 * u, y: -4.9 * u }],
      }),
      pose: (k, p, { t, dir }) => {
        const d = volta(k, p, M, M / 2);
        const i = k % fotos.length;
        const x = fita.centro(Math.round(p + d)) - fita.em(p);
        // Fica para trás quando a fila anda, passa do ponto quando ela para e sossega.
        const balanco = -dir * (6.5 + 1.5 * acaso(i, 5)) * Math.sin(t * Math.PI * 2.7) * (1 - t) ** 1.25;
        const rz = 1.5 * acaso(i, 4) - (x / W) * 7 + balanco;
        const braco = pecas[i].h / 2 - 0.4 * u;
        return { ...ZERO, x: x - seno(rz) * braco, y: corda(x) + cosseno(rz) * braco, rz, o: Math.abs(x) - pecas[i].w * 0.6 < W / 2 ? 1 : 0 };
      },
      aderecos: [{ onde: "atras", w: W, h: barriga + 1.6 * u, src: barbante(W / u, barriga / u), pose: () => ({ ...ZERO, y: teto + barriga / 2 - 0.6 * u }) }],
      passo: 52 * u,
      dur: 900,
      curva: [0.45, 0, 0.2, 1],
    };
  },

  /** Foto recortada em coração: ele bate duas vezes e a foto já é outra. */
  coracao(W, H, fotos, M) {
    const u = Math.min(W / 100, H / 95);
    const w = 88 * u;
    const h = w * 0.93;
    return {
      palco: { ...caixa(W, H), y: -0.6 * u },
      perspectiva: 0,
      peca: () => ({ w, h, raio: 0, foto: { x: 0, y: 0, w, h }, raioFoto: 0, recorte: CORACAO }),
      pose: (k, p) => dissolve(volta(k, p, M, 1), 0, 0.05),
      aderecos: [{ onde: "atras", w: w * 1.16, h: (h * 112) / 93, src: CORACAO_PAPEL, pose: () => ({ ...ZERO, y: 1.72 * u }) }],
      corpo: ({ t }) => 1 + 0.05 * batida(t, 0, 0.36) + 0.032 * batida(t, 0.36, 0.86),
      passo: 80 * u,
      dur: 900,
      curva: [0.4, 0, 0.5, 1],
    };
  },

  /** Beiradas que se desfazem no papel; uma foto some enquanto a outra nasce. */
  dissolver(W, H, fotos, M) {
    const u = Math.min(W, H) / 100;
    return {
      palco: caixa(W, H),
      perspectiva: 0,
      aproxima: true,
      peca: (i) => {
        const q = quadro(fotos[i], W, H, 0.16);
        return { ...q, raio: 0, foto: { x: 0, y: 0, ...q }, raioFoto: 0, esmaece: true };
      },
      pose: (k, p) => dissolve(volta(k, p, M, 1), 5 * u, 0.03),
      aderecos: [],
      passo: 80 * u,
      dur: 900,
      curva: [0.45, 0, 0.55, 1],
    };
  },

  /** Cartas de um baralho só de vocês: a de cima sai pelo lado e vai para o fim do monte. */
  baralho(W, H, fotos, M) {
    const u = Math.min(W / 100, H / 96);
    const w = 58 * u;
    const h = 78 * u;
    const eixo = h / 2 + 34 * u;
    const leque = (d: number): Pose => {
      const a = d < 1 ? mistura(-5, 3.5, d) : mistura(3.5, 11, Math.min(1, d - 1));
      const e = Math.min(2, d);
      return { ...ZERO, x: seno(a) * eixo - 1.5 * u, y: eixo * (1 - cosseno(a)) + 1 * u, z: 5 - Math.min(d, 4), rz: a, s: 1 - 0.03 * e, veu: 0.07 * e };
    };
    return {
      palco: caixa(W, H),
      perspectiva: 0,
      peca: (i) => {
        const q = quadro(fotos[i], 44.5 * u, 62 * u);
        return { w, h, raio: 4 * u, papel: PAPEL, foto: noMeio(q, w, h), raioFoto: 1.2 * u, sombra: [sombra(0.4 * u, 1 * u, 0.26), sombra(2 * u, 6 * u, 0.2)], enfeites: [{ src: cantosDaCarta(i + 1), x: 0, y: 0, w, h }] };
      },
      pose: (k, p) => {
        const d = volta(k, p, M, M - 1);
        if (d >= 0) return { ...leque(d), o: d < 3 ? 1 : 0 };
        const f = -d;
        const arco = Math.sin(Math.PI * f);
        const lugar = leque(2 * rampa(f, 0.3, 1));
        return { ...lugar, x: lugar.x - 60 * u * arco, y: lugar.y - 5 * u * arco, z: f < 0.5 ? 10 : -10, rz: lugar.rz - 13 * arco, s: lugar.s - 0.05 * arco };
      },
      aderecos: [],
      passo: 110 * u,
      dur: 840,
      curva: [0.45, 0.05, 0.25, 1],
    };
  },

  /** Fotos de pé numa vitrine: a do meio de frente, as outras viradas para ela. */
  vitrine(W, H, fotos, M) {
    const u = Math.min(W / 100, H / 60);
    const lado = 47 * u;
    const m = 1.2 * u;
    return {
      palco: { ...caixa(W, H), y: -1.4 * u },
      perspectiva: 170 * u,
      peca: (i) => {
        const p = moldura(quadro(fotos[i], lado, lado), m);
        return { ...p, raio: 1.1 * u, raioFoto: 0.5 * u, sombra: [sombra(0.4 * u, 1.4 * u, 0.26)], enfeites: [{ atras: true, src: SOMBRA_CHAO, x: -p.w * 0.07, y: p.h - 2.4 * u, w: p.w * 1.14, h: 5.6 * u }] };
      },
      pose: (k, p) => {
        const d = volta(k, p, M, M / 2);
        const a = Math.abs(d);
        const t = Math.min(a, 1);
        const r = Math.max(0, a - 1);
        const alt = quadro(fotos[k % fotos.length], lado, lado).h + 2 * m;
        return { x: Math.sign(d) * (t * 31 + r * 9.5) * u, y: (lado + 2 * m - alt) / 2, z: -(t * 26 + r * 14) * u, ry: -Math.sign(d) * 50 * rampa(a, 0, 1), rz: 0, s: 1, o: 1 - rampa(a, 1.9, 2.45), veu: 0.2 * t + 0.16 * Math.min(1, r) };
      },
      aderecos: [],
      passo: 40 * u,
      dur: 780,
      curva: [0.45, 0, 0.14, 1],
    };
  },

  /** Página de revista: uma grande e duas pequenas que vão trocando de lugar. */
  revista(W, H, fotos, M) {
    const u = Math.min(W / 100, H / 82);
    const G = { x: -18 * u, y: 0, w: 54 * u, h: 72 * u, o: 1 };
    const P = { x: 29 * u, w: 32 * u, h: 34.4 * u, o: 1 };
    const lugares =
      fotos.length === 2
        ? [G, { ...P, y: 0, h: 50 * u }, { ...P, y: 26 * u, h: 40 * u, o: 0 }, { ...P, y: 30 * u, o: 0 }]
        : [G, { ...P, y: -18.8 * u }, { ...P, y: 18.8 * u }, { ...P, y: 30 * u, w: 27 * u, h: 29 * u, o: 0 }];
    const q = fotos.map((f) => quadro(f, G.w, G.h));
    return {
      palco: caixa(W, H),
      perspectiva: 0,
      peca: (i) => ({ ...q[i], raio: 0.9 * u, foto: { x: 0, y: 0, ...q[i] }, raioFoto: 0.9 * u }),
      pose: (k, p) => {
        const d = volta(k, p, M, 3);
        const { w, h } = q[k % fotos.length];
        const cabe = (l: Medida) => Math.min(l.w / w, l.h / h);
        // A grande sai por baixo da que chega.
        if (d < 0) return { ...ZERO, x: G.x - 3 * u * -d, z: 1, s: 1 + 0.06 * d, o: d > -1 ? 1 - rampa(-d, 0.05, 0.62) : 0 };
        const j = Math.min(2, Math.floor(d));
        const [a, b, f] = [lugares[j], lugares[j + 1], d - j];
        return { ...ZERO, x: mistura(a.x, b.x, f), y: mistura(a.y, b.y, f), z: 9 - d, s: mistura(cabe(a), cabe(b), f), o: mistura(a.o, b.o, rampa(f, 0, 0.8)) };
      },
      aderecos: [{ onde: "atras", w: 100 * u, h: 82 * u, cor: PAPEL, raio: 1 * u, sombra: [sombra(0.4 * u, 1.2 * u, 0.2), sombra(2 * u, 6 * u, 0.18)], pose: () => ZERO }],
      passo: 66 * u,
      dur: 860,
      curva: [0.5, 0, 0.14, 1],
    };
  },

  /** Tira de negativo: a fita corre um quadro por vez e a foto da vez acende. */
  filme(W, H, fotos, M) {
    const u = Math.min(W / 100, H / 50);
    const w = Math.round(Math.min(W, 140 * u));
    const h = Math.round(50 * u);
    const furo = Math.max(3, Math.round(5.9 * u));
    const faixa = (furo * 8) / 6;
    const alt = h - 2 * faixa - 0.6 * u;
    const quadros = fotos.map((f) => {
      const a = razao(f);
      return { w: alt * (a < 0.8 ? Math.min(0.8, a / 0.86) : Math.max(Math.min(a, 1.36), a * 0.86)), h: alt };
    });
    const fita = trilho(
      quadros.map((q) => q.w),
      2.2 * u,
    );
    const corre = (Math.ceil((w + 70 * u) / furo) + 3) * furo;
    // Os furos andam com as fotos; o desenho se repete, então a fita só recua por furos inteiros.
    const furos = (y: number): Adereco => ({
      onde: "dentro",
      w: corre,
      h: faixa,
      src: FURO,
      repete: furo,
      pose: (p, { ref }) => ({ ...ZERO, x: (corre - w) / 2 - (fita.em(p) - Math.floor(fita.em(ref) / furo) * furo), y }),
    });
    return {
      palco: { ...caixa(w, h), raio: 0.7 * u, recorta: true },
      perspectiva: 0,
      peca: (i) => ({ ...quadros[i], raio: 0.9 * u, foto: { x: 0, y: 0, ...quadros[i] }, raioFoto: 0.9 * u }),
      pose: (k, p) => {
        const d = volta(k, p, M, M / 2);
        const x = fita.centro(Math.round(p + d)) - fita.em(p);
        return { ...ZERO, x, o: Math.abs(x) - quadros[k % fotos.length].w / 2 < w / 2 ? 1 : 0, veu: 0.5 * Math.min(1, Math.abs(d)) };
      },
      aderecos: [
        { onde: "dentro", w: w + 2, h: h - 2 * faixa + 1.5, cor: "#1d1613", pose: () => ZERO },
        furos(-(h - faixa) / 2),
        furos((h - faixa) / 2),
        { onde: "dentro", w, h, src: BRILHO_FILME, pose: () => ZERO },
      ],
      passo: 46 * u,
      dur: 820,
      curva: [0.55, 0, 0.12, 1],
    };
  },

  /** Cubo de fotos em cima da folha: dá um quarto de volta por vez. */
  cubo(W, H, fotos, M) {
    const u = Math.min(W, H) / 100;
    const s = 62 * u;
    const m = 2.7 * u;
    const GIRO = -25;
    return {
      palco: { ...caixa(W, H), y: -3 * u },
      perspectiva: 290 * u,
      peca: (i) => ({ w: s, h: s, raio: 0.7 * u, papel: PAPEL, foto: noMeio(quadro(fotos[i], s - 2 * m, s - 2 * m, 0.2), s, s), raioFoto: 0.5 * u }),
      pose: (k, p) => {
        const a = volta(k, p, M, M / 2) * 90 + GIRO;
        const c = cosseno(a);
        return { ...ZERO, x: (s / 2) * seno(a), z: (s / 2) * (c - 1), ry: a, o: Math.abs(a) < 92 ? 1 : 0, veu: 0.44 * (1 - Math.max(0, c)) ** 1.15 };
      },
      aderecos: [{ onde: "atras", w: 104 * u, h: 21 * u, src: SOMBRA_CHAO, pose: () => ({ ...ZERO, x: 1 * u, y: 28.5 * u }) }],
      passo: 70 * u,
      dur: 880,
      curva: [0.5, 0, 0.16, 1],
    };
  },

  /** Medalhão de corrente: gira no próprio eixo e mostra outra foto. */
  medalhao(W, H, fotos, M) {
    const u = Math.min(W / 78, H / 109);
    const D = 72 * u;
    const y = 14 * u;
    const a = D * 0.084;
    return {
      palco: { ...caixa(W, H), y },
      perspectiva: 250 * u,
      peca: () => ({ w: D, h: D, raio: D / 2, papel: "#d3a24a", foto: { x: a, y: a, w: D - 2 * a, h: D - 2 * a }, raioFoto: D / 2 - a, sombra: [sombra(1 * u, 2.4 * u, 0.3), sombra(3 * u, 7 * u, 0.24)], enfeites: [{ src: ARO, x: 0, y: 0, w: D, h: D }] }),
      pose: (k, p) => {
        const d = volta(k, p, M, 1);
        return { ...ZERO, ry: d * 180, o: Math.abs(d) < 0.5 ? 1 : 0, veu: 0.4 * Math.abs(seno(d * 180)) };
      },
      aderecos: [
        // De perfil o disco some por um instante: aí aparece a espessura dele.
        { onde: "atras", w: 2.6 * u, h: D, src: ARO_PERFIL, pose: (p) => ({ ...ZERO, y, o: Math.abs(p - Math.floor(p) - 0.5) < 0.2 ? 1 : 0 }) },
        { onde: "frente", w: 76 * u, h: 34 * u, src: CORRENTE, pose: () => ({ ...ZERO, y: y - D / 2 - 14.2 * u }) },
      ],
      passo: 90 * u,
      dur: 900,
      curva: [0.45, 0, 0.2, 1],
    };
  },
};

/** Uma foto some enquanto a outra nasce por cima. */
function dissolve(d: number, desvio: number, cresce: number): Pose {
  const a = Math.abs(d);
  return { ...ZERO, x: d * desvio, z: d > 0 ? 2 : 1, s: 1 + cresce * a, o: a >= 1 ? 0 : d > 0 ? rampa(1 - d, 0, 0.8) : 1 - rampa(a, 0.3, 1) };
}
const batida = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 2);

export function criaCena(layout: string, W: number, H: number, fotos: Medida[]): Cena {
  const monta = CENAS[layout] ?? CENAS.classico;
  return monta(W, H, fotos, quantasPecas(CENAS[layout] ? layout : "classico", fotos.length));
}
