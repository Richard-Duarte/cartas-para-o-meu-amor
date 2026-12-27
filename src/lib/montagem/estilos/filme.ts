/** Filme antigo: a película corre pela tela, com contagem, luz vazando e a folha de contato no fim. */
import { coracao, grao, mural, papel, poeGrao, poeLuz, vinheta } from "../arte";
import { CAMERAS, foto, moldura, nevoa } from "../fotos";
import { bloco, doisNomes, escreve } from "../letras";
import { passagem } from "../passagem";
import { cantos, poeSombra, solto, type Estilo, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { acaso, ALT, LARG, limita, mistura, onda, pousa, suave, trecho } from "../util";

const PASSO = 1760;
const [JX, JW, JH] = [128, 824, 1660];
const CREME = "#ffe7b8";
const ANTES = 0.42;
const DEPOIS = 0.4;
const CONTA = 1.5;

/** Base da película com os furos vazados. Um passo de altura, para correr em ciclo. */
const pelicula = (q: Quadro) =>
  q.cofre.tela("pelicula", LARG, PASSO, (g, w, h) => {
    const b = g.createLinearGradient(0, 0, w, 0);
    b.addColorStop(0, "#1f120c");
    b.addColorStop(0.1, "#3a2115");
    b.addColorStop(0.9, "#3a2115");
    b.addColorStop(1, "#1f120c");
    g.fillStyle = b;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#ffeecb";
    for (let i = 0; i < 11; i++) {
      for (const x of [30, w - 98]) {
        const y = (i + 0.5) * (h / 11) - 46;
        g.shadowColor = "rgba(255,190,110,.8)";
        g.shadowBlur = 16 * q.k;
        cantos(g, x, y, 68, 92, 15);
        g.fill();
      }
    }
    g.shadowBlur = 0;
    g.fillStyle = "#e8a04f";
    g.font = "600 19px monospace";
    g.textAlign = "center";
    for (const [x, y, n] of [[113, 420, "12"], [w - 113, 1180, "12A"]] as const) {
      g.save();
      g.translate(x, y);
      g.rotate(Math.PI / 2);
      g.fillText(`▸ ${n}   AMOR 400`, 0, 8);
      g.restore();
    }
  });

/** Uma janela da película; origem no canto dela. */
function janela(q: Quadro, pinta: () => void) {
  const { g } = q;
  solto(g, () => {
    g.translate(JX, (PASSO - JH) / 2);
    cantos(g, 0, 0, JW, JH, 34);
    g.clip();
    pinta();
  });
}

function legenda(q: Quadro, chave: string, texto: string, y: number, p: number) {
  if (!texto) return;
  const { g } = q;
  const s = g.createLinearGradient(0, y - 330, 0, y + 170);
  s.addColorStop(0, "rgba(38,14,8,0)");
  s.addColorStop(1, "rgba(38,14,8,.72)");
  g.fillStyle = s;
  g.fillRect(0, y - 330, JW, JH - y + 330);
  escreve(q, bloco(q, chave, texto, { fonte: "caprasimo", corpo: 82, largura: 700, linhas: 2, entrelinha: 1.05, cor: CREME, aura: ["rgba(30,8,4,.9)", 0.16, 0.05] }), JW / 2, y, p, "linhas");
}

function quadroDeFotos(q: Quadro, i: number) {
  const { g, t } = q;
  const c = q.r.cenas[i];
  const p = limita((t - c.de + ANTES) / (c.ate - c.de + ANTES * 2));
  const texto = c.fotos.map((f) => q.fotos[f].legenda).filter(Boolean).join(" · ");
  const pl = trecho(t, c.de + 0.35, c.de + 0.95);
  if (c.fotos.length === 2) {
    c.fotos.forEach((f, n) => foto(q, f, 0, n * (JH / 2 + 5), JW, JH / 2 - 5, "filme", p, CAMERAS[(i + n) % 4]));
    legenda(q, `l${i}`, texto, JH - 150, pl);
    return;
  }
  const f = c.fotos[0];
  if (!deitada(q.fotos[f]) && q.fotos[f].w / q.fotos[f].h < 0.86) {
    foto(q, f, 0, 0, JW, JH, "filme", p, CAMERAS[i % 4]);
    legenda(q, `l${i}`, texto, JH - 170, pl);
    return;
  }
  // Foto larga: inteira no meio, sobre a própria luz dela.
  const z = mistura(1.25, 1.1, p);
  g.drawImage(nevoa(q, f, "filme", JW, JH), (JW * (1 - z)) / 2, (JH * (1 - z)) / 2, JW * z, JH * z);
  g.fillStyle = "rgba(58,22,12,.28)";
  g.fillRect(0, 0, JW, JH);
  const m = moldura(q.fotos[f], JW, 1080, 0.36);
  const y = (JH - m.h) / 2 - (texto ? 90 : 0);
  poeSombra(q, "faixa", 0, y, JW, m.h, 40, "rgba(24,6,2,.6)");
  foto(q, f, 0, y, JW, m.h, "filme", p, CAMERAS[i % 4]);
  legenda(q, `l${i}`, texto, y + m.h + 190, pl);
}

function abertura(q: Quadro) {
  const { g, t, m, r } = q;
  const p = t / r.cenas[0].ate;
  if (t < CONTA) {
    // Contagem regressiva, com o ponteiro varrendo.
    const n = 3 - Math.floor(t / (CONTA / 3));
    const u = (t % (CONTA / 3)) / (CONTA / 3);
    g.drawImage(papel(q, "contagem", "#e9d5aa", LARG, ALT, { fibras: 40 }), 0, 0, JW, JH);
    const [x, y] = [JW / 2, JH / 2];
    g.fillStyle = "rgba(74,36,18,.3)";
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, 1200, -Math.PI / 2, -Math.PI / 2 + u * Math.PI * 2);
    g.fill();
    g.strokeStyle = "#4a2412";
    g.lineWidth = 7;
    for (const raio of [300, 336]) {
      g.beginPath();
      g.arc(x, y, raio, 0, 6.3);
      g.stroke();
    }
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(JW, y);
    g.moveTo(x, 0);
    g.lineTo(x, JH);
    g.stroke();
    escreve(q, bloco(q, `n${n}`, String(n), { fonte: "caprasimo", corpo: 430, largura: 600, cor: "#4a2412" }), x, y + 8);
    return;
  }
  const f = q.fotos[0];
  if (f.w / f.h > 0.86) {
    g.drawImage(nevoa(q, 0, "filme", JW, JH), 0, 0, JW, JH);
    const a = moldura(f, JW, 1000, 0.36);
    foto(q, 0, 0, 90, JW, a.h, "filme", p, CAMERAS[0]);
  } else foto(q, 0, 0, 0, JW, JH, "filme", p, CAMERAS[0]);
  const s = g.createLinearGradient(0, 640, 0, JH);
  s.addColorStop(0, "rgba(48,16,8,0)");
  s.addColorStop(0.62, "rgba(48,16,8,.66)");
  s.addColorStop(1, "rgba(48,16,8,.86)");
  g.fillStyle = s;
  g.fillRect(0, 640, JW, JH - 640);
  const nomes = doisNomes(m.titulo);
  const e = { fonte: "caprasimo" as const, corpo: 176, largura: 740, entrelinha: 1, cor: CREME, aura: ["rgba(40,10,4,.8)", 0.12, 0.04] as [string, number, number] };
  const de = CONTA + 0.1;
  if (nomes) {
    const corpo = Math.min(bloco(q, "a", nomes[0], { ...e, linhas: 1 }).corpo, bloco(q, "b", nomes[2], { ...e, linhas: 1 }).corpo);
    const [a, b] = [bloco(q, "a2", nomes[0], { ...e, corpo, linhas: 1 }), bloco(q, "b2", nomes[2], { ...e, corpo, linhas: 1 })];
    escreve(q, a, JW / 2, 1130, trecho(t, de, de + 0.6), "linhas");
    g.fillStyle = "#e8583f";
    coracao(g, JW / 2, 1130 + corpo * 0.86, 70 * pousa(trecho(t, de + 0.3, de + 0.7)) * (1 + 0.06 * onda(t, 0.9)));
    g.fill();
    escreve(q, b, JW / 2, 1130 + corpo * 1.66, trecho(t, de + 0.3, de + 0.9), "linhas");
  } else if (m.titulo) escreve(q, bloco(q, "titulo", m.titulo, { ...e, corpo: 160, altura: 430, linhas: 3 }), JW / 2, 1240, trecho(t, de, de + 0.9), "linhas");
  if (f.legenda) escreve(q, bloco(q, "sub", f.legenda, { fonte: "caprasimo", corpo: 56, largura: 700, linhas: 2, cor: "#f5c27c" }), JW / 2, 1565, trecho(t, de + 0.8, de + 1.3), "linhas");
}

/** Folha de contato na mesa de luz. */
function contato(q: Quadro, de: number) {
  const { g, t, fotos, m } = q;
  g.drawImage(papel(q, "mesa", "#f3e2bd", LARG, ALT, { fibras: 20 }), 0, 0, LARG, ALT);
  poeLuz(q, "255,240,205", 540, 800, 900, 0.5);
  const n = fotos.length;
  const area = m.final ? 1390 : 1720;
  const filas = n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const alto = area / filas;
  let k = 0;
  for (let f = 0; f < filas; f++) {
    const nesta = Math.floor(n / filas) + (f >= filas - (n % filas) ? 1 : 0);
    const lista = Array.from({ length: nesta }, () => k++);
    const vem = 1 - pousa(trecho(t, de - 0.3 + f * 0.14, de + 0.7 + f * 0.14), 4);
    const h = alto - 34;
    solto(g, () => {
      g.translate(540 + (f % 2 ? 1 : -1) * (vem * 1300 + onda(t, 14, f * 0.2) * 14), 50 + (f + 0.5) * alto);
      g.rotate((f % 2 ? 1 : -1) * 0.022);
      poeSombra(q, "tira", -620, -h / 2 + 10, 1240, h, 26, "rgba(70,36,14,.5)");
      g.fillStyle = "#2c1810";
      g.fillRect(-620, -h / 2, 1240, h);
      g.fillStyle = "#f6e7c4";
      for (let i = 0; i < 25; i++)
        for (const y of [-h / 2 + 12, h / 2 - 36]) {
          cantos(g, -612 + i * 50, y, 28, 24, 6);
          g.fill();
        }
      const casas = mural(fotos, lista, -505, -h / 2 + 50, 1010, h - 100, 18, true);
      // Uma fila só: o que sobrar de altura é da película.
      const umaFila = casas.every((c) => Math.abs(c.y + c.h / 2) < 4);
      const usa = umaFila ? casas : lista.map((i, j) => ({ i, x: -505 + (j * 1010) / nesta, y: -h / 2 + 50, w: 1010 / nesta - 18, h: h - 100 }));
      for (const c of usa) foto(q, c.i, c.x, -h / 2 + 50, c.w, h - 100, "filme", 0.4, CAMERAS[0]);
    });
  }
  if (m.final) escreve(q, bloco(q, "final", m.final, { fonte: "caprasimo", corpo: 124, largura: 960, altura: 350, linhas: 3, entrelinha: 1.04, cor: "#5a2413" }), 540, 1660, trecho(t, de + 0.8, de + 1.9), "linhas");
}

/** Riscos, poeira, tremor de luz e grão: trocam 12 vezes por segundo, sempre iguais no mesmo segundo. */
function gasto(q: Quadro) {
  const { g, t } = q;
  const n = Math.floor(t * 12);
  poeGrao(g, grao(q, 0.2), 0, 0, LARG, ALT, 2.3, -Math.floor(acaso(n) * 200), -Math.floor(acaso(n + 5000) * 200));
  g.fillStyle = `rgba(255,214,150,${0.03 + 0.05 * acaso(n + 900)})`;
  g.fillRect(0, 0, LARG, ALT);
  const risco = Math.floor(t / 0.7);
  if (acaso(risco) > 0.45) {
    g.fillStyle = "rgba(255,240,214,.24)";
    g.fillRect(180 + acaso(risco + 40) * 720 + acaso(n) * 5, 0, 2.4, ALT);
  }
  for (let i = 0; i < 4; i++) {
    if (acaso(n * 7 + i) < 0.55) continue;
    g.fillStyle = i % 2 ? "rgba(255,244,222,.6)" : "rgba(40,18,8,.5)";
    g.beginPath();
    g.ellipse(acaso(n * 11 + i) * LARG, acaso(n * 13 + i) * ALT, 3 + acaso(n + i) * 7, 3, acaso(n * 3 + i) * 6, 0, 6.3);
    g.fill();
  }
}

export const filme: Estilo = {
  id: "filme",
  nome: "Filme antigo",
  frase: "Película correndo, luz vazando e cor de cinema.",
  clima: "piano",
  fontes: ["caprasimo"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g, t, r } = q;
    const { i, p } = passagem(r, t, ANTES, DEPOIS);
    const ultima = r.cenas.length - 1;
    const n = Math.floor(t * 12);
    const c = r.cenas[i];
    // A película corre, passa um tico do ponto e encaixa.
    const e = i ? suave(Math.min(1, p / 0.86)) + 0.02 * Math.sin(trecho(p, 0.7, 1) * Math.PI) : 1;
    const posto = i ? i - 1 + e : 0;
    if (!(i === ultima && p >= 1)) {
      const fim = i === ultima ? i - 1 : i;
      const lugar = Math.min(posto, i === ultima ? i - 1 : posto);
      solto(g, () => {
        const treme = p < 1 ? 5 : 1.6;
        g.translate(540 + (acaso(n) - 0.5) * treme, 960 + (acaso(n + 77) - 0.5) * treme);
        const s = 1.012 + 0.012 * trecho(t, c.de, c.ate);
        g.scale(s, s);
        g.translate(-540, -960 + (ALT - PASSO) / 2 - lugar * PASSO);
        for (let k = Math.max(-1, Math.floor(lugar) - 1); k <= Math.ceil(lugar) + 1; k++) g.drawImage(pelicula(q), 0, k * PASSO - 1, LARG, PASSO + 2);
        for (const k of i ? [i - 1, i] : [0]) {
          if (k > fim || Math.abs(k - lugar) > 1.1) continue;
          solto(g, () => {
            g.translate(0, k * PASSO);
            janela(q, () => (k ? quadroDeFotos(q, k) : abertura(q)));
          });
        }
      });
    }
    if (i === ultima) {
      solto(g, () => {
        g.globalAlpha = suave(trecho(p, 0.35, 0.9));
        contato(q, c.de);
      });
    }
    // Luz vazando: forte no corte, um resto quente nos cantos o tempo todo.
    const corte = i ? Math.sin(p * Math.PI) : t < CONTA + 0.5 ? 1 - trecho(Math.abs(t - CONTA), 0, 0.3) : 0;
    const lado = i % 2 ? 1 : 0;
    poeLuz(q, "255,110,40", lado * LARG, mistura(300, 1600, p), 900, 0.75 * corte);
    poeLuz(q, "255,214,130", (1 - lado) * LARG, mistura(1500, 200, p), 760, 0.7 * corte);
    if (i !== ultima) {
      poeLuz(q, "255,120,50", 1080 + onda(t, 13) * 90, 380 + onda(t, 17) * 260, 520, 0.2);
      vinheta(q, "20,6,2", 0.42);
    } else vinheta(q, "96,48,16", 0.3);
    gasto(q);
  },
};
