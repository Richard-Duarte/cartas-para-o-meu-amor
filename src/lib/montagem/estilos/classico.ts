/** Clássico em papel: folhas de algodão, fotos impressas, ramos prensados e o sol da janela passando por cima. */
import { coracao, mural, papel, poeRamo, vinheta, type Ramo } from "../arte";
import { CAMERAS, foto, moldura } from "../fotos";
import { bloco, doisNomes, escreve } from "../letras";
import { passagem } from "../passagem";
import { embaca, poeSombra, solto, type Estilo, type Pincel, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { acaso, ALT, LARG, limita, mistura, mola, onda, pousa, suave, trecho } from "../util";

const PAPEIS = ["#f6eee2", "#f3dfd8", "#ecebdd", "#f5e8d6"];
const TINTA = "#43302a";
const OURO = "#b08a4e";
const RAMOS: Ramo[] = ["eucalipto", "oliveira", "mosquitinho"];
const ANTES = 0.6;
const DEPOIS = 0.45;

/** Foto impressa com margem branca. Origem no centro. */
function impressa(q: Quadro, i: number, w: number, h: number, p: number, cam: number, margem = 26) {
  const { g } = q;
  const [l, a] = [w + margem * 2, h + margem * 2];
  poeSombra(q, "impressa", -l / 2 + 8, -a / 2 + 20, l, a, 34, "rgba(66,40,24,.42)");
  poeSombra(q, "impressa-perto", -l / 2 + 2, -a / 2 + 5, l, a, 7, "rgba(66,40,24,.3)");
  g.fillStyle = "#fffdf9";
  g.fillRect(-l / 2, -a / 2, l, a);
  foto(q, i, -w / 2, -h / 2, w, h, "papel", p, CAMERAS[cam % CAMERAS.length]);
  g.strokeStyle = "rgba(60,38,28,.16)";
  g.lineWidth = 1.5;
  g.strokeRect(-w / 2, -h / 2, w, h);
}

function arco(g: Pincel, w: number, h: number) {
  g.beginPath();
  g.moveTo(-w / 2, h / 2);
  g.lineTo(-w / 2, -h / 2 + w / 2);
  g.arc(0, -h / 2 + w / 2, w / 2, Math.PI, 0);
  g.lineTo(w / 2, h / 2);
  g.closePath();
}

/** Fio de ouro que se desenha. */
function fio(g: Pincel, tamanho: number, p: number, risca: () => void, larg = 3) {
  if (p <= 0) return;
  g.save();
  g.strokeStyle = OURO;
  g.lineWidth = larg;
  g.setLineDash([tamanho, tamanho]);
  g.lineDashOffset = tamanho * (1 - p);
  risca();
  g.stroke();
  g.restore();
}

function abertura(q: Quadro, t: number, dura: number) {
  const { g, m } = q;
  const p = t / dura;
  const [w, h] = [640, 850];
  const cy = 640;
  solto(g, () => {
    g.translate(LARG / 2, cy);
    const s = mistura(1.05, 1, pousa(trecho(t, 0, 1.6)));
    g.scale(s, s);
    poeSombra(q, "arco", -w / 2 + 6, -h / 2 + 18, w, h, 36, "rgba(66,40,24,.38)", (c) => {
      c.translate(w / 2, h / 2);
      arco(c, w, h);
      c.fill();
    });
    solto(g, () => {
      arco(g, w, h);
      g.clip();
      foto(q, 0, -w / 2, -h / 2, w, h, "papel", p, CAMERAS[0]);
    });
    fio(g, 2700, suave(trecho(t, 0.15, 1.8)), () => arco(g, w + 46, h + 46));
  });
  const cresce = mola(trecho(t, 0.25, 1.7), 0.7);
  const pe = cy + h / 2 + 34;
  poeRamo(q, "mosquitinho", 1, 545, pe - 18, mistura(-1.75, -1.24, cresce), 0.62 * cresce);
  poeRamo(q, "mosquitinho", 2, 535, pe - 18, mistura(1.75, 1.24, cresce), 0.62 * cresce, true);
  poeRamo(q, "eucalipto", 1, 560, pe, mistura(-2.0, -1.5, cresce) + onda(t, 7) * 0.008, 0.66 * cresce);
  poeRamo(q, "eucalipto", 2, 520, pe, mistura(2.0, 1.5, cresce) - onda(t, 7, 0.2) * 0.008, 0.66 * cresce, true);

  const nomes = doisNomes(m.titulo);
  const sub = q.fotos[0].legenda;
  if (nomes) {
    const estilo = { fonte: "cormorant-italico" as const, corpo: 196, largura: 900, linhas: 1, cor: TINTA };
    const [a, b] = [bloco(q, "nome1", nomes[0], estilo), bloco(q, "nome2", nomes[2], estilo)];
    const corpo = Math.min(a.corpo, b.corpo);
    const junta = { ...estilo, corpo };
    escreve(q, bloco(q, "nome1b", nomes[0], junta), LARG / 2, 1300, trecho(t, 0.7, 1.7));
    const e = bloco(q, "e", nomes[1], { fonte: "cormorant-italico", corpo: 84, largura: 300, linhas: 1, cor: OURO });
    escreve(q, e, LARG / 2, 1300 + corpo * 0.74, trecho(t, 1.25, 1.7), "letras");
    const lado = suave(trecho(t, 1.3, 2.1)) * 150;
    g.fillStyle = OURO;
    g.fillRect(LARG / 2 - 60 - lado, 1300 + corpo * 0.77, lado, 2.5);
    g.fillRect(LARG / 2 + 60, 1300 + corpo * 0.77, lado, 2.5);
    escreve(q, bloco(q, "nome2b", nomes[2], junta), LARG / 2, 1300 + corpo * 1.42, trecho(t, 1.5, 2.6));
  } else if (m.titulo) {
    escreve(q, bloco(q, "titulo", m.titulo, { fonte: "cormorant-italico", corpo: 168, largura: 920, altura: 420, linhas: 3, entrelinha: 0.98, cor: TINTA }), LARG / 2, 1420, trecho(t, 0.7, 2.3));
  }
  if (sub) escreve(q, bloco(q, "sub", sub, { fonte: "cormorant", corpo: 52, largura: 860, linhas: 2, cor: "#6d554a", espaco: 0.01 }), LARG / 2, 1732, trecho(t, 2, 3), "letras");
}

function cena(q: Quadro, i: number, t: number) {
  const { g } = q;
  const c = q.r.cenas[i];
  const n = c.fotos.length;
  const p = limita((t - c.de + ANTES) / (c.ate - c.de + ANTES * 2));
  const lado = i % 2 ? 1 : -1;
  const legenda = c.fotos.map((f) => q.fotos[f].legenda).filter(Boolean).join("  ·  ");
  const tipo = RAMOS[i % 3];
  const mexe = onda(t, 6, acaso(i)) * 0.012;
  const nasce = mola(trecho(t, c.de - 0.1, c.de + 1.1), 0.6);

  const poe = (f: number, x: number, y: number, w: number, h: number, giro: number, atraso: number, cam: number) =>
    solto(g, () => {
      const pp = pousa(trecho(t, c.de - ANTES * 0.7 + atraso, c.de + 0.75 + atraso), 4);
      g.translate(x, y + (1 - pp) * 170);
      g.rotate(giro + (1 - pp) * 0.07 * lado);
      impressa(q, f, w, h, p, cam);
    });

  if (n === 2) {
    const [a, b] = c.fotos.map((f) => moldura(q.fotos[f], 860, 640, 0.16));
    const baixo = legenda ? 0 : 40;
    poeRamo(q, tipo, i, lado > 0 ? 130 : 950, 1080 + baixo, lado * 0.42 + mexe, 0.8 * nasce, lado < 0);
    poe(c.fotos[0], 540 - lado * 46, 500 + baixo, a.w, a.h, -0.034 * lado, 0, i);
    poe(c.fotos[1], 540 + lado * 40, 1196 + baixo, b.w, b.h, 0.028 * lado, 0.13, i + 1);
  } else {
    const f = c.fotos[0];
    const foto_ = q.fotos[f];
    const larga = deitada(foto_);
    const m = moldura(foto_, larga ? 960 : 860, larga ? 800 : legenda ? 1230 : 1300, larga ? 0.2 : 0.12);
    const y = larga ? (legenda ? 760 : 820) : legenda ? 806 : 900;
    if (larga) {
      poeRamo(q, tipo, i, lado > 0 ? 250 : 830, 1830, lado * 0.5 + mexe, 0.98 * nasce, lado < 0);
      poeRamo(q, RAMOS[(i + 1) % 3], i + 3, lado > 0 ? 180 : 900, 1850, lado * 0.98 - mexe, 0.8 * nasce, lado > 0);
    } else poeRamo(q, tipo, i, lado > 0 ? 1010 : 70, 1890, lado * -0.2 + mexe, 0.82 * nasce, lado < 0);
    poe(f, 540, y, m.w, m.h, 0.014 * lado, 0, i);
  }
  if (legenda) {
    const b = bloco(q, `legenda${i}`, legenda, { fonte: "cormorant-italico", corpo: 78, largura: n === 1 && !deitada(q.fotos[c.fotos[0]]) ? 760 : 820, linhas: 2, entrelinha: 1.02, cor: TINTA });
    const y = n === 2 ? 1690 : deitada(q.fotos[c.fotos[0]]) ? 1330 : 1606;
    escreve(q, b, 540, y, trecho(t, c.de + 0.3, c.de + 1.4));
    const l = suave(trecho(t, c.de + 0.2, c.de + 0.9)) * 60;
    g.fillStyle = OURO;
    g.fillRect(540 - l, y - b.h / 2 + b.margem - 26, l * 2, 2.5);
  }
}

function final(q: Quadro, t: number, de: number, ate: number) {
  const { g, m, fotos } = q;
  const todas = fotos.map((_, i) => i);
  const meio = Math.ceil(todas.length / 2);
  const nasce = mola(trecho(t, de + 0.2, de + 1.5), 0.6);
  poeRamo(q, "eucalipto", 5, 40, 1180, 0.5 + onda(t, 6) * 0.01, 0.62 * nasce);
  poeRamo(q, "oliveira", 6, 1050, 760, Math.PI - 0.4 - onda(t, 6) * 0.01, 0.66 * nasce, true);
  const casas = [...mural(fotos, todas.slice(0, meio), 24, 40, 1032, 610, 26), ...mural(fotos, todas.slice(meio), 24, 1270, 1032, 610, 26)];
  const afasta = mistura(1.06, 1, suave(trecho(t, de - 0.4, ate)));
  solto(g, () => {
    g.translate(540, 960);
    g.scale(afasta, afasta);
    g.translate(-540, -960);
    casas.forEach((c, n) => {
      const pp = pousa(trecho(t, de - 0.35 + n * (0.9 / casas.length), de + 0.35 + n * (0.9 / casas.length)), 4);
      if (pp <= 0) return;
      const borda = 14;
      solto(g, () => {
        g.globalAlpha = Math.min(1, pp * 1.6);
        g.translate(c.x + c.w / 2, c.y + c.h / 2 + (1 - pp) * 120);
        g.rotate((acaso(n + 40) - 0.5) * 0.07 + (1 - pp) * 0.12);
        const s = 1 + (1 - pp) * 0.14;
        g.scale(s, s);
        impressa(q, c.i, c.w - borda * 2, c.h - borda * 2, 0.3, 0, borda);
      });
    });
  });
  const y = 960;
  const pc = suave(trecho(t, de + 0.6, de + 1.4));
  solto(g, () => {
    g.globalAlpha = pc;
    g.fillStyle = "#e4574f";
    coracao(g, 540, y - 210, 46 * mola(trecho(t, de + 0.7, de + 1.3), 2));
    g.fill();
  });
  if (m.final)
    escreve(q, bloco(q, "final", m.final, { fonte: "cormorant-italico", corpo: 142, largura: 900, altura: 330, linhas: 3, entrelinha: 0.96, cor: TINTA }), 540, y + 6, trecho(t, de + 0.9, de + 2.8));
}

/** Sombra de folhagem na janela, por cima de tudo, balançando devagar. */
function janela(q: Quadro) {
  const c = q.cofre.tela(
    "sol-da-janela",
    1500,
    2200,
    (g, w) => {
      g.fillStyle = "#46281a";
      // Três frondes que descem do canto, com espaço para o sol entre as folhas.
      [
        [w * 0.96, -80, 2.05, 1250],
        [w * 1.02, 420, 2.4, 1180],
        [w * 0.8, -160, 1.62, 860],
      ].forEach(([x0, y0, a, comp], n) => {
        for (let i = 2; i < 15; i++) {
          const p = i / 15;
          const [x, y] = [x0 + Math.cos(a) * comp * p, y0 + Math.sin(a) * comp * p + p * p * 210];
          const c2 = 430 * Math.sin(Math.min(1, p * 0.9 + 0.22) * Math.PI) + 70;
          for (const l of [-1, 1]) {
            g.save();
            g.translate(x, y);
            g.rotate(a + l * (0.95 - p * 0.35) + (acaso(n * 40 + i) - 0.5) * 0.16);
            g.beginPath();
            g.moveTo(0, -4);
            g.quadraticCurveTo(c2 * 0.4, -26, c2, 0);
            g.quadraticCurveTo(c2 * 0.4, 26, 0, 4);
            g.fill();
            g.restore();
          }
        }
        g.lineWidth = 9;
        g.strokeStyle = "#46281a";
        g.beginPath();
        for (let i = 0; i <= 15; i++) g.lineTo(x0 + Math.cos(a) * comp * (i / 15), y0 + Math.sin(a) * comp * (i / 15) + (i / 15) ** 2 * 210);
        g.stroke();
      });
      embaca(g.canvas, 2, 2);
    },
    Math.min(1, 0.2 / q.k),
  );
  const { g, t } = q;
  solto(g, () => {
    g.globalAlpha = 0.15;
    g.translate(1180, -160);
    g.rotate(onda(t, 9) * 0.02 + onda(t, 5.3, 0.3) * 0.008);
    g.drawImage(c, -1400 + onda(t, 11) * 18, 0, 1500, 2200);
  });
}

function folha(q: Quadro, i: number) {
  const { g, t } = q;
  const c = q.r.cenas[i];
  const cor = PAPEIS[i % PAPEIS.length];
  g.drawImage(papel(q, `classico${i % PAPEIS.length}`, cor, LARG + 80, ALT + 80, { rebarba: 12 }), -40, -40, LARG + 80, ALT + 80);
  if (c.tipo === "abertura") abertura(q, t, c.ate);
  else if (c.tipo === "final") final(q, t, c.de, c.ate);
  else cena(q, i, t);
}

export const classico: Estilo = {
  id: "classico",
  nome: "Clássico em papel",
  frase: "Fotos impressas, ramos e luz de janela.",
  clima: "piano",
  fontes: ["cormorant-italico", "cormorant"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g } = q;
    const { i, p } = passagem(q.r, q.t, ANTES, DEPOIS);
    if (p < 1) {
      const e = pousa(p, 4);
      // Para cima, para o lado, para cima, para o outro lado.
      const [dx, dy] = [[0, 1], [1, 0], [0, 1], [-1, 0]][i % 4];
      solto(g, () => {
        g.translate(-dx * e * LARG * 0.16, -dy * e * ALT * 0.12);
        folha(q, i - 1);
        g.fillStyle = `rgba(52,30,20,${0.26 * e})`;
        g.fillRect(-60, -60, LARG + 120, ALT + 120);
      });
      solto(g, () => {
        g.translate(dx * (1 - e) * (LARG + 60), dy * (1 - e) * (ALT + 60));
        poeSombra(q, "folha", -30, -30, LARG + 60, ALT + 60, 60, "rgba(40,22,14,.5)");
        folha(q, i);
      });
    } else folha(q, i);
    janela(q);
    vinheta(q, "70,40,24", 0.2);
  },
};
