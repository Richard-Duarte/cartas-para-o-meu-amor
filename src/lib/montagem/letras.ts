/**
 * Letras da montagem. As fontes são nossas cópias (public/montagem/fontes, licença OFL): a carta antiga
 * toca igual sempre e a gravação em segundo plano consegue usá-las.
 */
import { novaTela, pincel, type Pincel, type Quadro, type Tela } from "./quadro";
import { limita, pousa, trecho } from "./util.ts";

export type Fonte = "cormorant" | "cormorant-italico" | "caveat" | "caprasimo" | "aurore" | "italiana" | "pinyon" | "instrument" | "instrument-italico" | "figtree";
const familia = (f: Fonte) => `montagem-${f}`;
export const arquivoDaFonte = (f: Fonte) => `/montagem/fontes/${f}.woff2`;

const pedidas = new Map<Fonte, Promise<void>>();
/** Traz as fontes do estilo. Sem internet a letra padrão assume: o vídeo nunca deixa de tocar. */
export function carregaFontes(fontes: Fonte[], base = ""): Promise<void> {
  const lista = (typeof document === "undefined" ? (self as unknown as { fonts: FontFaceSet }).fonts : document.fonts) as FontFaceSet | undefined;
  if (!lista) return Promise.reject(new Error("sem fontes aqui"));
  return Promise.all(
    fontes.map((f) => {
      let p = pedidas.get(f);
      if (!p) {
        const face = new FontFace(familia(f), `url(${base}${arquivoDaFonte(f)}) format("woff2")`);
        lista.add(face);
        p = face.load().then(
          () => undefined,
          () => void pedidas.delete(f),
        );
        pedidas.set(f, p);
      }
      return p;
    }),
  ).then(() => undefined);
}

type Linha = { texto: string; x: number; y: number; w: number; letras: { x: number; w: number }[] };
export type Bloco = { c: Tela; w: number; h: number; margem: number; corpo: number; linhas: Linha[] };

export type Escrita = {
  fonte: Fonte;
  /** Tamanho máximo da letra; diminui até caber em `largura`×`altura`. */
  corpo: number;
  largura: number;
  altura?: number;
  linhas?: number;
  entrelinha?: number;
  /** Espaço entre letras, em fração do corpo. */
  espaco?: number;
  alinha?: "centro" | "esquerda" | "direita";
  cor: string | ((g: Pincel, w: number, h: number) => string | CanvasGradient);
  /** Luz ou sombra atrás da letra: [cor, tamanho em fração do corpo, desce]. */
  aura?: [string, number, number?];
};

let regua: Pincel | undefined;

function medir(g: Pincel, texto: string, espaco: number) {
  const n = [...texto].length;
  return g.measureText(texto).width + Math.max(0, n - 1) * espaco;
}

/** Divide em `n` linhas o mais parecidas possível. */
function equilibra(g: Pincel, palavras: string[], n: number, espaco: number): string[] {
  const largura = (a: number, b: number) => medir(g, palavras.slice(a, b).join(" "), espaco);
  const memo = new Map<string, [number, number]>();
  const melhor = (de: number, linhas: number): [number, number] => {
    if (linhas === 1) return [largura(de, palavras.length), palavras.length];
    const chave = `${de}|${linhas}`;
    const ja = memo.get(chave);
    if (ja) return ja;
    let r: [number, number] = [Infinity, de + 1];
    for (let i = de + 1; i <= palavras.length - linhas + 1; i++) {
      const pior = Math.max(largura(de, i), melhor(i, linhas - 1)[0]);
      if (pior < r[0]) r = [pior, i];
    }
    memo.set(chave, r);
    return r;
  };
  const saida: string[] = [];
  for (let de = 0, l = n; l > 0; l--) {
    const ate = melhor(de, l)[1];
    saida.push(palavras.slice(de, ate).join(" "));
    de = ate;
  }
  return saida;
}

/** Texto composto e pintado uma vez, pronto para aparecer com movimento. */
export function bloco(q: Quadro, chave: string, texto: string, e: Escrita): Bloco {
  return q.cofre.conta(`bloco:${chave}:${texto}`, () => {
    const g = (regua ??= pincel(novaTela(4, 4)));
    const base = 100;
    const esp = (e.espaco ?? 0) * base;
    g.font = `${base}px "${familia(e.fonte)}", serif`;
    const entre = e.entrelinha ?? 1.12;
    const palavras = texto.split(/\s+/).filter(Boolean);
    let escolha: { linhas: string[]; corpo: number } = { linhas: [texto], corpo: 0 };
    for (let n = 1; n <= Math.min(e.linhas ?? 3, palavras.length || 1); n++) {
      const linhas = equilibra(g, palavras.length ? palavras : [""], n, esp);
      const larga = Math.max(1, ...linhas.map((l) => medir(g, l, esp)));
      const corpo = Math.min(e.corpo, (e.largura / larga) * base, (e.altura ?? Infinity) / (n * entre));
      // Mais uma linha só se a letra cresce de verdade.
      if (corpo > escolha.corpo * 1.12) escolha = { linhas, corpo };
    }
    const { corpo } = escolha;
    const k = corpo / base;
    const margem = corpo * 0.55 + (e.aura ? corpo * e.aura[1] : 0);
    const larguras = escolha.linhas.map((l) => medir(g, l, esp) * k);
    const w = Math.max(...larguras) + margem * 2;
    const h = escolha.linhas.length * corpo * entre + margem * 2;
    const linhas: Linha[] = escolha.linhas.map((t, i) => {
      const sobra = w - margem * 2 - larguras[i];
      const x = margem + (e.alinha === "esquerda" ? 0 : e.alinha === "direita" ? sobra : sobra / 2);
      const letras: Linha["letras"] = [];
      const cs = [...t];
      cs.forEach((_, j) => {
        const antes = medir(g, cs.slice(0, j).join(""), esp) + (j ? esp : 0);
        const ate = medir(g, cs.slice(0, j + 1).join(""), esp);
        letras.push({ x: antes * k, w: (ate - antes) * k });
      });
      return { texto: t, x, y: margem + (i + 0.5) * corpo * entre, w: larguras[i], letras };
    });
    const c = q.cofre.tela(`letras:${chave}:${texto}`, w, h, (p) => {
      p.font = `${corpo}px "${familia(e.fonte)}", serif`;
      p.textBaseline = "middle";
      p.fillStyle = typeof e.cor === "string" ? e.cor : e.cor(p, w, h);
      const pinta = () => {
        for (const l of linhas) {
          if (!e.espaco) p.fillText(l.texto, l.x, l.y);
          else [...l.texto].forEach((letra, j) => p.fillText(letra, l.x + l.letras[j].x, l.y));
        }
      };
      if (e.aura) {
        p.save();
        p.shadowColor = e.aura[0];
        p.shadowBlur = corpo * e.aura[1] * q.k;
        p.shadowOffsetY = corpo * (e.aura[2] ?? 0) * q.k;
        pinta();
        p.restore();
      }
      pinta();
    });
    return { c, w, h, margem, corpo, linhas };
  });
}

/**
 * Coloca o bloco com o centro em (x, y). `p` de 0 a 1 é o quanto já apareceu:
 * - "tinta": a escrita avança da esquerda para a direita, linha por linha, com a borda macia;
 * - "letras": cada letra sobe e acende na vez dela;
 * - "linhas": cada linha sobe de trás de uma régua.
 */
export function escreve(q: Quadro, b: Bloco, x: number, y: number, p = 1, modo: "tinta" | "letras" | "linhas" = "tinta") {
  const { g } = q;
  if (p <= 0) return;
  const [x0, y0] = [x - b.w / 2, y - b.h / 2];
  if (p >= 1) {
    g.drawImage(b.c, x0, y0, b.w, b.h);
    return;
  }
  const ex = b.c.width / b.w;
  const ey = b.c.height / b.h;
  const alt = (b.h - b.margem * 2) / b.linhas.length;
  const topoDe = (i: number) => (i === 0 ? 0 : b.margem + i * alt);
  const baseDe = (i: number) => (i === b.linhas.length - 1 ? b.h : b.margem + (i + 1) * alt);
  if (modo === "tinta") {
    const total = b.linhas.reduce((s, l) => s + l.w, 0);
    const largo = b.corpo * 0.9;
    let antes = 0;
    b.linhas.forEach((l, i) => {
      const pl = trecho(p * total, antes, antes + l.w);
      antes += l.w;
      if (pl <= 0) return;
      const topo = topoDe(i);
      const a = baseDe(i) - topo;
      const { c, g: r } = q.cofre.rascunho(b.w, b.h, 1);
      r.drawImage(b.c, 0, topo * ey, b.c.width, a * ey, 0, 0, b.w, a);
      const ponta = l.x - b.margem + (l.w + b.margem * 2 + largo) * pl;
      const faixa = r.createLinearGradient(ponta - largo, 0, ponta, 0);
      faixa.addColorStop(0, "rgba(0,0,0,1)");
      faixa.addColorStop(1, "rgba(0,0,0,0)");
      r.globalCompositeOperation = "destination-in";
      r.fillStyle = faixa;
      r.fillRect(0, 0, b.w, a);
      g.drawImage(c, 0, 0, b.w * q.k, a * q.k, x0, y0 + topo, b.w, a);
    });
    return;
  }
  if (modo === "linhas") {
    b.linhas.forEach((_, i) => {
      const pl = pousa(trecho(p, (i / b.linhas.length) * 0.5, 0.5 + ((i + 1) / b.linhas.length) * 0.5), 4);
      if (pl <= 0) return;
      const topo = b.margem + i * alt - alt * 0.12;
      const a = alt * 1.24;
      const desce = (1 - pl) * a;
      g.drawImage(b.c, 0, topo * ey, b.c.width, Math.max(1, (a - desce) * ey), x0, y0 + topo + desce, b.w, a - desce);
    });
    return;
  }
  const total = b.linhas.reduce((s, l) => s + l.letras.length, 0);
  let n = 0;
  const alfa = g.globalAlpha;
  b.linhas.forEach((l, i) => {
    const [topo, base] = [topoDe(i), baseDe(i)];
    l.letras.forEach((letra, j) => {
      const de = (n++ / total) * 0.62;
      const pl = pousa(trecho(p, de, de + 0.38), 3);
      if (pl <= 0) return;
      const a = l.x + letra.x - (j ? 0 : b.margem);
      const z = l.x + letra.x + letra.w + (j === l.letras.length - 1 ? b.margem : 0);
      const [esq, dir] = [limita(a, 0, b.w), limita(z, 0, b.w)];
      g.globalAlpha = alfa * pl;
      g.drawImage(b.c, esq * ex, topo * ey, (dir - esq) * ex, (base - topo) * ey, x0 + esq, y0 + topo + (1 - pl) * b.corpo * 0.28, dir - esq, base - topo);
    });
  });
  g.globalAlpha = alfa;
}

/** "Lucas e Marina" → ["Lucas", "e", "Marina"], para compor os dois nomes grandes com um "e" pequeno. */
export function doisNomes(titulo: string): [string, string, string] | null {
  const r = /^(\S(?:.{0,20}\S)?)\s+(e|&|\+|com)\s+(\S(?:.{0,20}\S)?)$/i.exec(titulo.trim());
  return r && !/\s(e|&|\+)\s/i.test(r[1] + " " + r[3]) ? [r[1], r[2], r[3]] : null;
}
