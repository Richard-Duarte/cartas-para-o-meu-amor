/** Polaroides no varal: fim de tarde, luzinhas acesas e a câmera passeando de uma foto para a outra. */
import { mural, papel, poeLuz, vinheta } from "../arte";
import { CAMERAS, foto, moldura } from "../fotos";
import { bloco, escreve } from "../letras";
import { passagem } from "../passagem";
import { poeSombra, solto, type Estilo, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { acaso, ALT, LARG, limita, mistura, onda, pousa, suave, trecho, vai } from "../util";

const PASSO = 1300;
const VAO = 650;
const ANTES = 0.55;
const DEPOIS = 0.6;

/** Fim de tarde desfocado, em três distâncias. `cx` é onde a câmera está. */
function tarde(q: Quadro, cx: number) {
  const { g, t } = q;
  const ceu = g.createLinearGradient(0, 0, 0, ALT);
  ceu.addColorStop(0, "#241733");
  ceu.addColorStop(0.42, "#5b2b45");
  ceu.addColorStop(0.74, "#a9523f");
  ceu.addColorStop(1, "#dd8f4f");
  g.fillStyle = ceu;
  g.fillRect(0, 0, LARG, ALT);
  poeLuz(q, "255,190,110", 700, 1750, 1100, 0.4);
  const CORES = ["255,186,104", "255,140,96", "255,214,150", "240,110,120"];
  for (let i = 0; i < 34; i++) {
    const longe = 0.1 + acaso(i) * 0.3;
    const larg = 1500;
    const x = ((((acaso(i + 90) * larg - cx * longe) % larg) + larg) % larg) - 210;
    const y = 240 + acaso(i + 200) * 1600 + onda(t, 9 + i, acaso(i)) * 12;
    poeLuz(q, CORES[i % 4], x, y, 34 + longe * 260 * acaso(i + 300), 0.1 + 0.16 * acaso(i + 400) + 0.05 * onda(t, 4, acaso(i + 7)), 0.82);
  }
}

const cordaY = (x: number, base: number, fase: number) => {
  const u = ((((x + fase) / PASSO) % 1) + 1) % 1;
  return base + 62 * (1 - (2 * u - 1) ** 2);
};
/** Corda com luzinhas, em coordenadas do mundo, só no pedaço visível. */
function varal(q: Quadro, base: number, de: number, ate: number, fase = VAO, tam = 1) {
  const { g, t } = q;
  g.strokeStyle = "#2a1a1c";
  g.lineWidth = 7 * tam;
  g.beginPath();
  for (let x = de; x <= ate + 40; x += 40) g.lineTo(x, cordaY(x, base, fase));
  g.stroke();
  const cada = 162 * tam;
  for (let n = Math.floor(de / cada); n * cada < ate; n++) {
    const x = n * cada + 40;
    const y = cordaY(x, base, fase) + 30 * tam;
    const brilho = 0.75 + 0.25 * onda(t, 2.6 + acaso(n) * 2, acaso(n + 9));
    g.fillStyle = "#2a1a1c";
    g.fillRect(x - 7 * tam, y - 30 * tam, 14 * tam, 22 * tam);
    poeLuz(q, "255,178,84", x, y + 8, 120 * tam, 0.5 * brilho);
    g.fillStyle = "#ffe9bd";
    g.beginPath();
    g.ellipse(x, y + 8 * tam, 13 * tam, 18 * tam, 0, 0, 6.3);
    g.fill();
  }
}

/** Cartão instantâneo pendurado: origem no pregador. `revela` de 0 a 1 = a imagem aparecendo no papel. */
function cartao(q: Quadro, i: number, w: number, h: number, o: { p: number; cam: number; revela: number; texto?: string; grande?: boolean; chave: string; tam?: number }) {
  const { g } = q;
  const tam = o.tam ?? 1;
  const m = 44 * tam;
  const pe = (o.grande ? 270 : 176) * tam;
  const [l, a] = [w + m * 2, h + m + pe];
  poeSombra(q, "cartao", -l / 2 + 16 * tam, 26 * tam, l, a, 40 * tam, "rgba(20,6,14,.6)");
  g.drawImage(papel(q, "cartao", "#fbf7ee", 900, 1300, { fibras: 30, contraste: 0.6 }), -l / 2, 0, l, a);
  foto(q, i, -w / 2, m, w, h, "instantanea", o.p, CAMERAS[o.cam % 4]);
  if (o.revela < 1) {
    g.globalAlpha = (1 - o.revela) ** 1.3;
    g.fillStyle = "#6d6a5c";
    g.fillRect(-w / 2, m, w, h);
    g.globalAlpha = 1;
  }
  g.strokeStyle = "rgba(40,24,18,.22)";
  g.lineWidth = 2 * tam;
  g.strokeRect(-w / 2, m, w, h);
  if (o.texto) {
    const b = bloco(q, o.chave, o.texto, { fonte: "caveat", corpo: o.grande ? 190 : 104, largura: w * 0.94, altura: pe - 30 * tam, linhas: 2, entrelinha: 0.86, cor: "#3a2a33" });
    escreve(q, b, 0, m + h + pe / 2, limita(o.revela * 1.35 - 0.35));
  }
  // Pregador de madeira.
  g.fillStyle = "#8a5a34";
  g.fillRect(-17 * tam, -36 * tam, 34 * tam, 92 * tam);
  g.fillStyle = "#c08a55";
  g.fillRect(-17 * tam, -36 * tam, 15 * tam, 92 * tam);
  g.fillStyle = "#5d5a58";
  g.fillRect(-20 * tam, -2 * tam, 40 * tam, 9 * tam);
}

function cena(q: Quadro, i: number) {
  const { g, t } = q;
  const c = q.r.cenas[i];
  const x = i * PASSO;
  const desde = t - c.de + ANTES;
  const p = limita(desde / (c.ate - c.de + ANTES * 2));
  // A câmera freia e os cartões ainda balançam.
  const solta = t - c.de - 0.1;
  const balanco = (solta > 0 ? 0.075 * Math.exp(-1.5 * solta) * Math.sin(solta * 4.6) : 0) + (solta <= 0 ? 0.05 * trecho(t, c.de - ANTES, c.de) * trecho(solta, 0, -0.3) : 0) + onda(t, 5, acaso(i)) * 0.007;
  const revela = i ? suave(trecho(t, c.de - 0.35, c.de + 0.75)) : 0.5 + 0.5 * suave(trecho(t, 0, 1.4));
  const pendura = (f: number, y: number, w: number, h: number, dx: number, giro: number, n: number, texto: string, grande = false) =>
    solto(g, () => {
      g.translate(x + dx, cordaY(x + dx, y, VAO) + 4);
      g.rotate(giro + balanco * (n ? -0.8 : 1));
      cartao(q, f, w, h, { p, cam: i + n, revela, texto, grande, chave: `c${i}-${n}` });
    });
  if (c.fotos.length === 2) {
    c.fotos.forEach((f, n) => {
      const m = moldura(q.fotos[f], 740, 540, 0.18);
      pendura(f, n ? 1050 : 160, m.w, m.h, n ? 34 : -34, n ? 0.02 : -0.02, n, q.fotos[f].legenda);
    });
    return;
  }
  const f = c.fotos[0] ?? 0;
  const capa = c.tipo === "abertura";
  const larga = deitada(q.fotos[f]);
  const m = moldura(q.fotos[f], larga ? 900 : 800, capa ? 1010 : 1200, larga ? 0.24 : 0.14);
  const alto = m.h + (capa ? 314 : 220);
  pendura(f, limita((ALT - alto) / 2 - 110, 190, 600), m.w, m.h, 0, i % 2 ? 0.014 : -0.014, 0, capa ? q.m.titulo : q.fotos[f].legenda, capa);
  if (capa && q.fotos[0].legenda) {
    const b = bloco(q, "sub", q.fotos[0].legenda, { fonte: "caveat", corpo: 84, largura: 900, linhas: 2, cor: "#ffe9c9", aura: ["rgba(40,10,20,.7)", 0.3] });
    escreve(q, b, x, 1790, trecho(t, 1.6, 2.6));
  }
}

function final(q: Quadro, x0: number, de: number) {
  const { g, t, fotos, m } = q;
  const n = fotos.length;
  const filas = n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const area = m.final ? 1330 : 1640;
  const alto = area / filas;
  let k = 0;
  for (let f = 0; f < filas; f++) {
    const nesta = Math.floor(n / filas) + (f >= filas - (n % filas) ? 1 : 0);
    const y = 90 + f * alto;
    varal(q, y, x0 - 700, x0 + 700, VAO + f * 210, 0.6);
    const casas = mural(fotos, Array.from({ length: nesta }, () => k++), 40, 0, 1000, alto - 150, 40);
    const linha = casas.every((c) => Math.abs(c.y - casas[0].y) < alto / 3) ? casas : casas.map((c, i) => ({ ...c, x: 40 + (i * 1000) / nesta, w: 1000 / nesta - 40, h: alto - 170 }));
    linha.forEach((c, j) => {
      const x = x0 - 540 + c.x + c.w / 2;
      solto(g, () => {
        g.translate(x, cordaY(x, y, VAO + f * 210) + 3);
        const chega = t - de - 0.1 * j;
        g.rotate((acaso(c.i + 60) - 0.5) * 0.09 + onda(t, 4.6, acaso(c.i)) * 0.012 + (chega > 0 ? 0.06 * Math.exp(-1.4 * chega) * Math.sin(chega * 5) : 0));
        cartao(q, c.i, c.w - 26, Math.min(c.h - 74, (c.w - 26) * 1.4), { p: 0.3, cam: 0, revela: 1, chave: "", tam: 0.36 });
      });
    });
  }
  if (m.final) {
    const noite = g.createLinearGradient(0, 1300, 0, 1500);
    const escuro = suave(trecho(t, de, de + 1)) * 0.62;
    noite.addColorStop(0, "rgba(60,18,36,0)");
    noite.addColorStop(1, `rgba(60,18,36,${escuro})`);
    g.fillStyle = noite;
    g.fillRect(x0 - 800, 1300, 1600, 900);
    const b = bloco(q, "final", m.final, { fonte: "caveat", corpo: 190, largura: 960, altura: 400, linhas: 3, entrelinha: 0.88, cor: "#fff1d6", aura: ["rgba(50,12,24,.75)", 0.28] });
    escreve(q, b, x0, 1640, trecho(t, de + 0.8, de + 2.6));
  }
}

export const polaroides: Estilo = {
  id: "polaroides",
  nome: "Polaroides no varal",
  frase: "Cartões pendurados e luzinhas ao entardecer.",
  clima: "violao",
  fontes: ["caveat"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g, t, r } = q;
    const { i, p } = passagem(r, t, ANTES, DEPOIS);
    const ultima = r.cenas.length - 1;
    const anda = vai(p, 3);
    const cx = i ? mistura(i - 1, i, anda) * PASSO : 0;
    const c = r.cenas[i];
    const perto = 1 + 0.035 * trecho(t, c.de, c.ate) + (i ? 0.035 * (1 - anda) : 0);
    const abre = i === ultima ? mistura(1.32, 1, pousa(trecho(t, c.de - ANTES, c.de + 1.5), 3)) : perto - 0.12 * Math.sin(anda * Math.PI) * (i ? 1 : 0);
    tarde(q, cx);
    solto(g, () => {
      g.translate(LARG / 2, ALT / 2);
      g.scale(abre, abre);
      g.translate(-cx, -ALT / 2);
      const [de, ate] = [cx - 760, cx + 760];
      const vistas = i ? [i - 1, i] : [0];
      for (const n of vistas) {
        if (n === ultima || Math.abs(n * PASSO - cx) >= PASSO - 1) continue;
        const cc = r.cenas[n];
        const f = cc.fotos[0] ?? 0;
        const y = cc.fotos.length === 2 ? 160 : alturaDe(q, f, cc.tipo === "abertura");
        const [a, b] = [Math.max(de, n * PASSO - VAO), Math.min(ate, n * PASSO + VAO)];
        varal(q, y, n === 0 ? a - 200 : a, b);
        if (cc.fotos.length === 2) varal(q, 1050, a, b);
        cena(q, n);
      }
      if (vistas.includes(ultima)) final(q, ultima * PASSO, r.cenas[ultima].de);
    });
    vinheta(q, "24,8,20", 0.42);
  },
};
function alturaDe(q: Quadro, f: number, capa: boolean) {
  const larga = deitada(q.fotos[f]);
  const m = moldura(q.fotos[f], larga ? 900 : 800, capa ? 1010 : 1200, larga ? 0.24 : 0.14);
  return limita((ALT - m.h - (capa ? 314 : 220)) / 2 - 110, 190, 600);
}
