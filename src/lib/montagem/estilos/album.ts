/** Álbum que se folheia: capa de linho com nomes em ouro, páginas grossas, cantoneiras e tinta branca. */
import { coracao, grao, mural, papel, poeGrao, poeLuz, vinheta } from "../arte";
import { CAMERAS, foto, moldura } from "../fotos";
import { bloco, escreve } from "../letras";
import { passagem } from "../passagem";
import { poeSombra, solto, type Estilo, type Pincel, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { acaso, ALT, LARG, limita, mistura, onda, pousa, suave, trecho, vai } from "../util";

const PAGINAS = ["#b48a62", "#5f6c5c", "#8a4d52", "#4b5a6b"];
const VERSOS = ["#a07a55", "#525e50", "#784247", "#404d5c"];
const TINTA = "#fff8ea";
const ANTES = 0.7;
const DEPOIS = 0.55;

const OURO = (g: Pincel, w: number, h: number) => {
  const o = g.createLinearGradient(0, 0, w, h);
  ["#c89a4a", "#f7e0a0", "#d6a955", "#fbeab8", "#bd8c3c"].forEach((c, i) => o.addColorStop(i / 4, c));
  return o;
};

/** Traço de caneta branca que se desenha. */
function risca(q: Quadro, tamanho: number, p: number, caminho: () => void, larg = 5) {
  if (p <= 0) return;
  const { g } = q;
  solto(g, () => {
    g.strokeStyle = TINTA;
    g.globalAlpha *= 0.88;
    g.lineWidth = larg;
    g.lineCap = "round";
    g.setLineDash([tamanho, tamanho]);
    g.lineDashOffset = tamanho * (1 - p);
    caminho();
    g.stroke();
  });
}

function colada(q: Quadro, i: number, w: number, h: number, p: number, cam: number, borda = 16, canto = 78) {
  const { g } = q;
  const [l, a] = [w + borda * 2, h + borda * 2];
  poeSombra(q, "colada", -l / 2 + 5, -a / 2 + 11, l, a, 18, "rgba(20,10,4,.6)");
  g.fillStyle = "#fbf5e9";
  g.fillRect(-l / 2, -a / 2, l, a);
  foto(q, i, -w / 2, -h / 2, w, h, "album", p, CAMERAS[cam % 4]);
  // Cantoneiras.
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    solto(g, () => {
      g.translate((x * l) / 2, (y * a) / 2);
      g.scale(-x, -y);
      g.fillStyle = "rgba(20,10,4,.3)";
      g.beginPath();
      g.moveTo(-9, -5);
      g.lineTo(canto + 6, -5);
      g.lineTo(-9, canto + 12);
      g.fill();
      g.fillStyle = "#efe2c8";
      g.beginPath();
      g.moveTo(-9, -9);
      g.lineTo(canto, -9);
      g.lineTo(-9, canto);
      g.fill();
      g.strokeStyle = "rgba(150,118,76,.55)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(canto - 16, -5);
      g.lineTo(-5, canto - 16);
      g.stroke();
    });
  }
}

function capa(q: Quadro, t: number) {
  const { g, m, r } = q;
  g.drawImage(
    q.cofre.tela("linho", LARG, ALT, (c, w, h) => {
      c.fillStyle = "#74222f";
      c.fillRect(0, 0, w, h);
      for (let i = 0; i < 480; i++) {
        c.fillStyle = `rgba(${i % 2 ? "255,190,180" : "30,0,8"},${0.03 + acaso(i) * 0.07})`;
        c.fillRect(0, (i * h) / 480, w, 2.2);
        if (i < 270) c.fillRect((i * w) / 270, 0, 2.2, h);
      }
      poeGrao(c, grao(q, 0.16), 0, 0, w, h, 1.5);
      // Vinco da lombada.
      const v = c.createLinearGradient(0, 0, 130, 0);
      v.addColorStop(0, "rgba(0,0,0,.34)");
      v.addColorStop(0.62, "rgba(0,0,0,.05)");
      v.addColorStop(0.72, "rgba(0,0,0,.42)");
      v.addColorStop(0.82, "rgba(255,200,190,.16)");
      v.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = v;
      c.fillRect(0, 0, 130, h);
      c.strokeStyle = OURO(c, w, h);
      c.lineWidth = 5;
      c.strokeRect(150, 64, w - 214, h - 128);
      c.lineWidth = 2;
      c.strokeRect(168, 82, w - 250, h - 164);
    }),
    0,
    0,
    LARG,
    ALT,
  );
  const cx = 612;
  const f = moldura(q.fotos[0], 640, 800, 0.24);
  const cy = 620;
  solto(g, () => {
    g.translate(cx, cy);
    // Foto num rebaixo, com fio de ouro em volta.
    g.fillStyle = "rgba(30,0,8,.55)";
    g.fillRect(-f.w / 2 - 20, -f.h / 2 - 20, f.w + 40, f.h + 40);
    foto(q, 0, -f.w / 2, -f.h / 2, f.w, f.h, "album", t / r.cenas[0].ate, CAMERAS[0]);
    const s = g.createLinearGradient(0, -f.h / 2, 0, -f.h / 2 + 46);
    s.addColorStop(0, "rgba(20,0,6,.5)");
    s.addColorStop(1, "rgba(20,0,6,0)");
    g.fillStyle = s;
    g.fillRect(-f.w / 2, -f.h / 2, f.w, 46);
    g.strokeStyle = OURO(g, f.w, f.h);
    g.lineWidth = 5;
    g.strokeRect(-f.w / 2 - 22, -f.h / 2 - 22, f.w + 44, f.h + 44);
  });
  if (m.titulo) {
    const b = bloco(q, "capa", m.titulo, { fonte: "aurore", corpo: 210, largura: 740, altura: 460, linhas: 3, entrelinha: 0.98, cor: OURO, aura: ["rgba(30,0,8,.75)", 0.06, 0.03] });
    escreve(q, b, cx, 1390, trecho(t, 0.4, 2.3));
  }
  if (q.fotos[0].legenda) escreve(q, bloco(q, "sub", q.fotos[0].legenda, { fonte: "aurore", corpo: 74, largura: 720, linhas: 2, cor: "#eccb86" }), cx, 1700, trecho(t, 2, 3));
  // Um brilho passa pelo ouro.
  const b = trecho(t, 0.6, 3.2);
  poeLuz(q, "255,226,160", mistura(-300, 1400, b), mistura(1700, 700, b), 560, 0.3 * Math.sin(b * Math.PI));
}

function enfeite(q: Quadro, i: number, x: number, y: number, p: number) {
  const { g } = q;
  const s = 1 + 0.02 * onda(q.t, 3, i * 0.3);
  solto(g, () => {
    g.translate(x, y);
    g.scale(s, s);
    if (i % 3 === 0) {
      risca(q, 420, p, () => coracao(g, 0, 0, 120));
      risca(q, 300, trecho(p, 0.4, 1), () => coracao(g, 96, 46, 64), 4);
    } else if (i % 3 === 1) {
      risca(q, 700, p, () => {
        g.beginPath();
        g.moveTo(-150, 20);
        for (let n = 0; n < 4; n++) g.bezierCurveTo(-130 + n * 75, -60, -70 + n * 75, -50, -78 + n * 75, 6);
      });
    } else {
      for (let n = 0; n < 5; n++) {
        const [dx, dy, r] = [(n - 2) * 74, Math.abs(n - 2) * 20 - 20, 14 + (n % 2) * 12];
        risca(q, 200, trecho(p, n * 0.14, n * 0.14 + 0.4), () => {
          g.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 4;
            g.moveTo(dx - Math.cos(a) * r, dy - Math.sin(a) * r);
            g.lineTo(dx + Math.cos(a) * r, dy + Math.sin(a) * r);
          }
        }, 4);
      }
    }
  });
}

function pagina(q: Quadro, i: number) {
  const { g, t, r, fotos, m } = q;
  const c = r.cenas[i];
  if (c.tipo === "abertura") return capa(q, t);
  g.drawImage(papel(q, `album${i % 4}`, PAGINAS[i % 4], LARG, ALT, { fibras: 420, contraste: 0.75 }), 0, 0, LARG, ALT);
  const p = limita((t - c.de + ANTES) / (c.ate - c.de + ANTES * 2));
  const lado = i % 2 ? 1 : -1;
  if (c.tipo === "final") {
    const area = m.final ? 1290 : 1720;
    const casas = mural(fotos, c.fotos, 70, 80, 960, area, 34);
    casas.forEach((k, n) => {
      const e = pousa(trecho(t, c.de - 0.1 + n * (1.1 / casas.length), c.de + 0.5 + n * (1.1 / casas.length)), 4);
      if (e <= 0) return;
      solto(g, () => {
        g.globalAlpha = Math.min(1, e * 2);
        g.translate(k.x + k.w / 2, k.y + k.h / 2);
        g.rotate((acaso(n + 11) - 0.5) * 0.05 + (1 - e) * 0.08);
        g.scale(1.25 - 0.25 * e, 1.25 - 0.25 * e);
        colada(q, k.i, k.w - 22, k.h - 22, 0.3, 0, 9, Math.min(44, k.w * 0.2));
      });
    });
    if (m.final) {
      escreve(q, bloco(q, "final", m.final, { fonte: "aurore", corpo: 156, largura: 900, altura: 360, linhas: 3, entrelinha: 1, cor: TINTA }), 550, 1590, trecho(t, c.de + 0.9, c.de + 3));
      solto(g, () => {
        g.translate(550, 1830);
        risca(q, 260, suave(trecho(t, c.de + 2.6, c.de + 3.3)), () => coracao(g, 0, 0, 70));
      });
    }
    return;
  }
  const texto = c.fotos.map((f) => fotos[f].legenda).filter(Boolean).join("  ·  ");
  const pl = trecho(t, c.de + 0.4, c.de + 1.6);
  if (c.fotos.length === 2) {
    c.fotos.forEach((f, n) => {
      const k = moldura(fotos[f], 850, 620, 0.16);
      solto(g, () => {
        g.translate(560 + (n ? -26 : 26) * lado, n ? 1170 : 470);
        g.rotate((n ? -0.03 : 0.024) * lado);
        colada(q, f, k.w, k.h, p, i + n);
      });
    });
    if (texto) escreve(q, bloco(q, `l${i}`, texto, { fonte: "aurore", corpo: 100, largura: 860, linhas: 2, cor: TINTA }), 560, 1690, pl);
    else enfeite(q, i, 560, 1680, pl);
    return;
  }
  const f = c.fotos[0];
  const larga = deitada(fotos[f]);
  const k = moldura(fotos[f], larga ? 920 : 830, larga ? 780 : 1230, larga ? 0.22 : 0.12);
  const y = larga ? 730 : 780;
  solto(g, () => {
    g.translate(562, y);
    g.rotate(0.016 * lado);
    colada(q, f, k.w, k.h, p, i);
  });
  const baixo = y + k.h / 2;
  if (texto) {
    const meio = Math.min(baixo + 210, 1660);
    escreve(q, bloco(q, `l${i}`, texto, { fonte: "aurore", corpo: 112, largura: 840, altura: 250, linhas: 2, entrelinha: 0.95, cor: TINTA }), 560, meio, pl);
    if (larga) enfeite(q, i, 560, meio + 270, trecho(t, c.de + 1.2, c.de + 2.4));
  } else enfeite(q, i, 560, Math.min(1700, baixo + 220), pl);
}

/** Sombra da lombada em cima da página. */
function lombada(q: Quadro, i: number) {
  if (!i) return;
  const { g } = q;
  const s = g.createLinearGradient(0, 0, 150, 0);
  s.addColorStop(0, "rgba(16,6,2,.55)");
  s.addColorStop(0.4, "rgba(16,6,2,.16)");
  s.addColorStop(1, "rgba(16,6,2,0)");
  g.fillStyle = s;
  g.fillRect(0, 0, 150, ALT);
}

export const album: Estilo = {
  id: "album",
  nome: "Álbum de recordações",
  frase: "Um álbum de verdade, virando página por página.",
  clima: "caixinha",
  fontes: ["aurore"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g, t, r } = q;
    const { i, p } = passagem(r, t, ANTES, DEPOIS);
    pagina(q, i);
    lombada(q, i);
    if (p < 1) {
      // A folha vira presa na lombada: a ponta vem primeiro e o papel entorta no caminho.
      const { c, g: folha } = q.cofre.rascunho(LARG, ALT, 3);
      const alfa = vai(p, 2) * Math.PI;
      const dura = i === 1;
      pagina({ ...q, g: folha }, i - 1);
      lombada({ ...q, g: folha }, i - 1);
      const N = 64;
      const L = LARG / N;
      const torce = (dura ? 0.12 : 0.95) * Math.sin(alfa);
      let x = 0;
      let z = 0;
      const sombraEm = Math.cos(alfa) * LARG;
      const s = g.createLinearGradient(0, 0, Math.max(60, sombraEm + 420), 0);
      s.addColorStop(0, `rgba(16,6,2,${0.62 * Math.sin(alfa)})`);
      s.addColorStop(0.6, `rgba(16,6,2,${0.4 * Math.sin(alfa)})`);
      s.addColorStop(1, "rgba(16,6,2,0)");
      g.fillStyle = s;
      g.fillRect(0, 0, LARG, ALT);
      for (let n = 0; n < N; n++) {
        const u = (n + 0.5) / N;
        const a = limita(alfa + torce * (u - 0.45) * 1.3, 0, Math.PI);
        const passo = Math.cos(a) * L;
        const perto = 1 + z * 0.00026;
        const alto = ALT * perto;
        const y = (ALT - alto) * 0.5;
        // Tiras encostadas no pixel certo: sem fresta nem emenda escura.
        const px = (v: number) => Math.round(v * q.k) / q.k;
        const [x1, x2] = [px(x * perto), px((x + passo) * (1 + (z + Math.sin(a) * L) * 0.00026))];
        if (passo > 0) {
          g.drawImage(c, n * L * q.k, 0, Math.max(1, L * q.k), ALT * q.k, x1, y, x2 - x1, alto);
          const luz = Math.sin(a);
          g.fillStyle = `rgba(20,8,2,${0.42 * luz * (1 - u * 0.4)})`;
          g.fillRect(x1, y, x2 - x1, alto);
        } else {
          g.fillStyle = dura ? "#e7d9bd" : VERSOS[(i - 1) % 4];
          g.fillRect(x2, y, x1 - x2, alto);
          g.fillStyle = `rgba(20,8,2,${0.35 * Math.sin(a)})`;
          g.fillRect(x2, y, x1 - x2, alto);
        }
        x += passo;
        z += Math.sin(a) * L;
      }
    }
    poeLuz(q, "255,214,160", 900 + onda(t, 17) * 120, 120, 900, 0.14);
    vinheta(q, "24,8,4", 0.36);
  },
};
