/** Revista: cor chapada, letra enorme e corte seco no tempo da música. */
import { grao, mural, poeGrao } from "../arte";
import { CAMERAS, foto, moldura } from "../fotos";
import { bloco, doisNomes, escreve } from "../letras";
import { cenaEm } from "../roteiro";
import { solto, type Estilo, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { ALT, LARG, limita, pousa, trecho } from "../util";

/** Fundo, letra e destaque de cada página. */
const CORES = [
  ["#e4402c", "#ffe9dc", "#ffc9b4"],
  ["#f3d9d2", "#b3261e", "#e4402c"],
  ["#1f3d36", "#f6e7c8", "#f2a65a"],
  ["#f4c64f", "#4a1d2b", "#c8322b"],
  ["#5a1a33", "#ffd6dc", "#ff8b7b"],
  ["#dfe6d8", "#1f3d36", "#e4402c"],
];
const NUM = (n: number) => String(n).padStart(2, "0");
const pag = (q: Quadro, chave: string, texto: string, corpo: number, cor: string, larg = 900) => bloco(q, `m${chave}${cor}`, texto, { fonte: "figtree", corpo, largura: larg, linhas: 1, cor, espaco: 0.02 });

/** Janela que abre como uma cortina, de um lado para o outro. */
function abre(q: Quadro, x: number, y: number, w: number, h: number, p: number, lado: number, faz: () => void) {
  if (p <= 0) return;
  const { g } = q;
  solto(g, () => {
    g.beginPath();
    if (lado % 2) g.rect(lado === 1 ? x : x + w * (1 - p), y, w * p, h);
    else g.rect(x, lado ? y : y + h * (1 - p), w, h * p);
    g.clip();
    faz();
  });
}

function abertura(q: Quadro) {
  const { g, t, m, r } = q;
  const [fundo, letra, viva] = CORES[0];
  g.fillStyle = fundo;
  g.fillRect(0, 0, LARG, ALT);
  const p = t / r.cenas[0].ate;
  const nomes = doisNomes(m.titulo);
  const e = { fonte: "instrument" as const, corpo: 470, largura: 1010, linhas: 1, entrelinha: 0.9, espaco: -0.03, cor: letra };
  const a = nomes ? nomes[0] : m.titulo;
  const k = moldura(q.fotos[0], 760, 960, 0.2);
  const y = nomes ? 960 : 1130;
  if (a) {
    const b = bloco(q, "a", a, nomes ? e : { ...e, corpo: 330, altura: y - k.h / 2 - 90, linhas: 3 });
    escreve(q, b, 540, nomes ? Math.max(70 + b.h / 2 - b.margem, y - k.h / 2 - b.corpo * 0.18) : (y - k.h / 2) / 2 + 20, trecho(t, 0.05, 0.75), "linhas");
  }
  const s = pousa(trecho(t, 0.25, 1), 4);
  abre(q, 540 - k.w / 2, y - k.h / 2, k.w, k.h, s, 0, () => foto(q, 0, 540 - k.w / 2, y - k.h / 2, k.w, k.h, "natural", p, CAMERAS[0]));
  if (nomes) {
    const b = bloco(q, "b", nomes[2], e);
    escreve(q, b, 540, Math.min(ALT - 150 - b.corpo * 0.3, y + k.h / 2 + b.corpo * 0.24), trecho(t, 0.6, 1.3), "linhas");
    const c = bloco(q, "e", nomes[1], { fonte: "instrument-italico", corpo: 200, largura: 300, cor: viva });
    escreve(q, c, 940, y + k.h / 2 - 230, trecho(t, 0.9, 1.3), "linhas");
  }
  if (q.fotos[0].legenda) escreve(q, pag(q, "sub", q.fotos[0].legenda, 44, letra), 540, 1838, trecho(t, 1.3, 1.8), "linhas");
}

function pagina(q: Quadro, i: number) {
  const { g, t, r } = q;
  const c = r.cenas[i];
  const [fundo, letra, viva] = CORES[i % CORES.length];
  g.fillStyle = fundo;
  g.fillRect(0, 0, LARG, ALT);
  const p = limita((t - c.de) / (c.ate - c.de));
  const abriu = (d = 0) => 0.42 + 0.58 * pousa(trecho(t, c.de + d, c.de + 0.5 + d), 4);
  const pl = trecho(t, c.de + 0.12, c.de + 0.7);
  const texto = c.fotos.map((f) => q.fotos[f].legenda).filter(Boolean).join(" · ");
  const numero = (x: number, y: number, corpo: number, cor = viva) => escreve(q, bloco(q, `n${i}`, NUM(i), { fonte: "instrument", corpo, largura: 1200, espaco: -0.05, cor }), x, y, pl, "linhas");
  const f = c.fotos[0];
  const italico = { fonte: "instrument-italico" as const, linhas: 2, entrelinha: 0.95, espaco: -0.01, cor: letra };
  if (c.fotos.length === 2) {
    c.fotos.forEach((k, n) => {
      const y = n ? 1010 : 60;
      abre(q, n ? 60 : 0, y, 1020, 790, abriu(n * 0.1), n ? 3 : 1, () => foto(q, k, n ? 60 : 0, y, 1020, 790, "natural", p, CAMERAS[(i + n) % 4]));
    });
    if (texto) escreve(q, bloco(q, `l${i}`, texto, { ...italico, corpo: 130, largura: 960, linhas: 1 }), 540, 930, pl, "linhas");
    else escreve(q, pag(q, `p${i}`, `${NUM(i)} — ${NUM(i + 1)}`, 60, letra), 540, 930, pl, "linhas");
    return;
  }
  if (deitada(q.fotos[f])) {
    const k = moldura(q.fotos[f], LARG, 900, 0.34);
    const y = i % 2 ? 560 : 420;
    abre(q, 0, y, LARG, k.h, abriu(), i % 2 ? 1 : 3, () => foto(q, f, 0, y, LARG, k.h, "natural", p, CAMERAS[i % 4]));
    numero(i % 2 ? 250 : 830, y * 0.5 + 30, 430);
    if (texto) escreve(q, bloco(q, `l${i}`, texto, { ...italico, corpo: 230, largura: 980, altura: 460, linhas: 3 }), 540, (y + k.h + ALT) / 2, pl, "linhas");
    else if (q.m.titulo) escreve(q, bloco(q, `t${i}`, q.m.titulo, { ...italico, corpo: 210, largura: 980, altura: 420 }), 540, (y + k.h + ALT) / 2, pl, "linhas");
    return;
  }
  if (i % 3 === 1 && !texto) {
    // Página inteira de foto.
    abre(q, 0, 0, LARG, ALT, abriu(), 0, () => foto(q, f, 0, 0, LARG, ALT, "natural", p, CAMERAS[i % 4]));
    return;
  }
  const k = moldura(q.fotos[f], 850, texto ? 1310 : 1430, 0.14);
  const direita = i % 2 === 0;
  const x = direita ? LARG - k.w : 0;
  const y = direita ? 0 : ALT - k.h;
  numero(direita ? 190 : LARG - 210, direita ? ALT - 230 : 250, 380);
  abre(q, x, y, k.w, k.h, abriu(), direita ? 2 : 0, () => foto(q, f, x, y, k.w, k.h, "natural", p, CAMERAS[i % 4]));
  if (texto) {
    const vazio = ALT - k.h;
    const b = bloco(q, `l${i}`, texto, { ...italico, corpo: 200, largura: 640, altura: Math.max(240, vazio - 130), linhas: 3, alinha: direita ? "direita" : "esquerda" });
    escreve(q, b, direita ? LARG - 50 - b.w / 2 + b.margem : 60 + b.w / 2 - b.margem, direita ? ALT - vazio / 2 : vazio / 2, pl, "linhas");
  }
}

function final(q: Quadro, de: number) {
  const { g, t, fotos, m } = q;
  const [fundo, letra] = CORES[0];
  g.fillStyle = fundo;
  g.fillRect(0, 0, LARG, ALT);
  const todas = fotos.map((_, i) => i);
  const casas = mural(fotos, todas, 0, 0, LARG, m.final ? 1200 : ALT, 0, true);
  // Mosaico sem respiro: cada foto entra num tempo.
  casas.forEach((c, n) => {
    const a = de + n * (1.2 / casas.length);
    const e = 0.5 + 0.5 * pousa(trecho(t, a, a + 0.4), 4);
    if (t < a && n) return;
    abre(q, c.x, c.y, c.w + 1, c.h + 1, e, n % 4, () => foto(q, c.i, c.x, c.y, c.w + 1, c.h + 1, "natural", trecho(t, de, de + 6), CAMERAS[n % 4]));
  });
  if (m.final) escreve(q, bloco(q, "final", m.final, { fonte: "instrument", corpo: 260, largura: 1000, altura: 620, linhas: 4, entrelinha: 0.92, espaco: -0.025, cor: letra }), 540, 1560, trecho(t, de + 0.5, de + 1.5), "linhas");
}

export const revista: Estilo = {
  id: "revista",
  nome: "Capa de revista",
  frase: "Cores fortes, letra gigante e corte seco.",
  clima: "alegre",
  fontes: ["instrument", "instrument-italico", "figtree"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g, t, r } = q;
    const i = cenaEm(r, t);
    const c = r.cenas[i];
    solto(g, () => {
      // O corte dá um pequeno impulso, que assenta.
      const s = 1 + 0.035 * (1 - pousa(trecho(t, c.de, c.de + 0.45), 4)) * (i ? 1 : 0);
      g.translate(LARG / 2, ALT / 2);
      g.scale(s, s);
      g.translate(-LARG / 2, -ALT / 2);
      if (c.tipo === "abertura") abertura(q);
      else if (c.tipo === "final") final(q, c.de);
      else pagina(q, i);
    });
    poeGrao(g, grao(q, 0.07), 0, 0, LARG, ALT, 1.6);
  },
};
