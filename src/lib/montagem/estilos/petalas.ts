/** Pétalas ao vento: fotos que nascem da própria luz e uma rajada de pétalas levando de uma para a outra. */
import { coracao, poeLuz } from "../arte";
import { CAMERAS, foto, moldura, nevoa } from "../fotos";
import { bloco, doisNomes, escreve } from "../letras";
import { passagem } from "../passagem";
import { embaca, solto, type Estilo, type Quadro } from "../quadro";
import { deitada } from "../roteiro";
import { acaso, ALT, LARG, limita, mistura, onda, pousa, suave, trecho } from "../util";

const ANTES = 0.55;
const DEPOIS = 0.55;
const TINTA = "#7c2b49";

/** Pétala de rosa; `borrada` para as que passam perto da lente. */
const petala = (q: Quadro, n: number, borrada: boolean) =>
  q.cofre.tela(
    `petala${n}${borrada ? "b" : ""}`,
    200,
    200,
    (g) => {
      const [a, b, c] = [["#ffdbe4", "#f59bb4", "#d95f86"], ["#fff1f1", "#fbc4cd", "#ea8fa6"], ["#ffc9d3", "#ee7f9d", "#c74a74"], ["#fff8f3", "#ffdcd8", "#f3a9ae"]][n % 4];
      g.translate(100, 100);
      if (borrada) g.scale(0.72, 0.72);
      const l = 1 + (n % 3) * 0.12;
      const f = g.createRadialGradient(-12, 44, 6, 0, 0, 104);
      f.addColorStop(0, c);
      f.addColorStop(0.45, b);
      f.addColorStop(1, a);
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(0, 72);
      g.bezierCurveTo(-46 * l, 50, -78 * l, -26, -38, -64);
      g.bezierCurveTo(-20, -78, -8, -64, 3, -58);
      g.bezierCurveTo(16, -70, 32, -78, 46, -58);
      g.bezierCurveTo(78 * l, -18, 44 * l, 52, 0, 72);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,.4)";
      g.lineWidth = 2;
      for (const d of [-22, 0, 22]) {
        g.beginPath();
        g.moveTo(d * 0.2, 60);
        g.quadraticCurveTo(d * 1.5, 0, d, -46);
        g.stroke();
      }
      if (borrada) embaca(g.canvas, Math.max(2, Math.round(g.canvas.width / 26)), 2, true);
    },
    borrada ? 0.5 : 1,
  );

function poePetala(q: Quadro, n: number, x: number, y: number, s: number, giro: number, tomba: number, forca = 1, borrada = false) {
  const { g } = q;
  solto(g, () => {
    g.globalAlpha *= forca;
    g.translate(x, y);
    g.rotate(giro);
    // Tombando no ar: a largura abre e fecha.
    g.scale(s * (0.28 + 0.72 * Math.abs(Math.cos(tomba))), s);
    g.drawImage(petala(q, n, borrada), -100, -100, 200, 200);
  });
}

/** Chuva calma em três distâncias. */
function chuva(q: Quadro, plano: 0 | 1 | 2) {
  const { t } = q;
  const [qt, tam, vel, forca] = [[16, 0.26, 78, 0.6], [11, 0.44, 124, 0.95], [3, 1.25, 236, 0.5]][plano];
  for (let i = 0; i < qt; i++) {
    const s = i + plano * 100;
    const ciclo = ALT + 500;
    const y = ((acaso(s) * ciclo + t * vel * (0.8 + acaso(s + 9) * 0.5)) % ciclo) - 250;
    // As que passam perto da lente ficam nas beiradas, longe dos rostos.
    const x = (plano === 2 ? (i % 2 ? LARG - 40 : -90) + acaso(s + 31) * 60 : acaso(s + 31) * (LARG + 200) - 100) + onda(t, 5 + acaso(s) * 4, acaso(s + 3)) * 90 + (plano === 2 ? 0 : y * 0.12);
    poePetala(q, s, x, y, tam * (0.7 + acaso(s + 5) * 0.7), acaso(s + 6) * 6 + t * (acaso(s + 7) - 0.5) * 1.4, t * (0.8 + acaso(s + 8)) + s, forca, plano === 2);
  }
}

/** Rajada que atravessa a tela no corte. */
function rajada(q: Quadro, i: number, p: number) {
  if (p <= 0 || p >= 1) return;
  const lado = i % 2 ? 1 : -1;
  for (let n = 0; n < 64; n++) {
    const s = i * 97 + n;
    const u = limita(p * 1.5 - acaso(s) * 0.5);
    if (u <= 0 || u >= 1) continue;
    const x = mistura(-420, LARG + 420, u) + (acaso(s + 1) - 0.5) * 340;
    const y = acaso(s + 2) * (ALT + 500) - 100 - u * 420 + Math.sin(u * 5 + s) * 90;
    const perto = n % 7 === 0;
    poePetala(q, s, lado > 0 ? x : LARG - x, y, perto ? 2.3 : 0.5 + acaso(s + 3) * 0.95, u * 7 * lado + s, u * 8 + s, perto ? 0.85 : 1, perto);
  }
}

/** Foto de bordas esfumadas, sem moldura. */
function esfumada(q: Quadro, i: number, cx: number, cy: number, w: number, h: number, p: number, cam: number, redonda = false) {
  const mascara = q.cofre.tela(
    `esfuma:${Math.round(w)}x${Math.round(h)}:${redonda}`,
    w,
    h,
    (g) => {
      g.fillStyle = "#000";
      const b = Math.min(w, h) * 0.1;
      if (redonda) {
        g.beginPath();
        g.ellipse(w / 2, h / 2, w / 2 - b * 1.2, h / 2 - b * 1.2, 0, 0, 6.3);
        g.fill();
      } else g.fillRect(b, b, w - b * 2, h - b * 2);
      // Margem transparente em volta: a média da borda termina em nada.
      embaca(g.canvas, Math.max(2, Math.round((b * g.canvas.width) / w / 1.25)), 1, true);
    },
    Math.min(1, 0.22 / q.k),
  );
  const { c, g } = q.cofre.rascunho(w, h, 2);
  foto({ ...q, g }, i, 0, 0, w, h, "claro", p, CAMERAS[cam % 4]);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(mascara, 0, 0, w, h);
  q.g.drawImage(c, 0, 0, w * q.k, h * q.k, cx - w / 2, cy - h / 2, w, h);
}

function fundo(q: Quadro, f: number, p: number, claro: number) {
  const { g } = q;
  const z = mistura(1.18, 1.04, p);
  g.drawImage(nevoa(q, f, "claro"), (LARG * (1 - z)) / 2, (ALT * (1 - z)) / 2, LARG * z, ALT * z);
  g.fillStyle = `rgba(255,238,240,${claro})`;
  g.fillRect(0, 0, LARG, ALT);
}

function abertura(q: Quadro) {
  const { t, m, r } = q;
  const p = t / r.cenas[0].ate;
  fundo(q, 0, p, 0.62);
  const e = pousa(trecho(t, 0, 1.8));
  esfumada(q, 0, 540, 640, 960 * mistura(1.08, 1, e), 1080 * mistura(1.08, 1, e), p, 0, true);
  const nomes = doisNomes(m.titulo);
  const base = { fonte: "pinyon" as const, corpo: 230, largura: 940, linhas: 1, cor: TINTA, aura: ["rgba(255,244,244,.95)", 0.16] as [string, number] };
  if (nomes) {
    const corpo = Math.min(bloco(q, "a", nomes[0], base).corpo, bloco(q, "b", nomes[2], { ...base, largura: 800 }).corpo);
    escreve(q, bloco(q, "a2", nomes[0], { ...base, corpo }), 450, 1310, trecho(t, 0.6, 1.6));
    escreve(q, bloco(q, "b2", `${nomes[1]} ${nomes[2]}`, { ...base, corpo }), 590, 1310 + corpo * 0.98, trecho(t, 1.4, 2.7));
  } else if (m.titulo) escreve(q, bloco(q, "titulo", m.titulo, { ...base, altura: 460, corpo: 190, linhas: 3, entrelinha: 0.95 }), 540, 1420, trecho(t, 0.6, 2.4));
  if (q.fotos[0].legenda) escreve(q, bloco(q, "sub", q.fotos[0].legenda, { fonte: "cormorant", corpo: 66, largura: 860, linhas: 2, cor: "#8a4660", aura: ["rgba(255,244,244,.9)", 0.3] }), 540, 1740, trecho(t, 2.1, 3), "letras");
}

function cena(q: Quadro, i: number) {
  const { t } = q;
  const c = q.r.cenas[i];
  const p = limita((t - c.de + ANTES) / (c.ate - c.de + ANTES * 2));
  const texto = c.fotos.map((f) => q.fotos[f].legenda).filter(Boolean).join("  ·  ");
  fundo(q, c.fotos[0], p, 0.44);
  let baixo = 0;
  if (c.fotos.length === 2) {
    c.fotos.forEach((f, n) => {
      const k = moldura(q.fotos[f], 1060, 780, 0.2);
      esfumada(q, f, 540 + (n ? 14 : -14), (n ? 1200 : 490) + (1 - p) * (n ? 40 : 10), k.w, k.h, p, i + n);
    });
    baixo = 1560;
  } else {
    const f = c.fotos[0];
    const larga = deitada(q.fotos[f]);
    const k = moldura(q.fotos[f], 1070, larga ? 1000 : 1500, larga ? 0.32 : 0.16);
    const y = larga ? 820 : k.h / 2 + 50;
    esfumada(q, f, 540, y, k.w, k.h, p, i);
    baixo = y + k.h / 2;
  }
  if (texto) escreve(q, bloco(q, `l${i}`, texto, { fonte: "pinyon", corpo: 122, largura: 940, altura: 260, linhas: 2, entrelinha: 0.98, cor: TINTA, aura: ["rgba(255,242,243,1)", 0.28] }), 540, Math.min(1720, baixo + 120), trecho(t, c.de + 0.4, c.de + 1.7));
}

/** Pétalas que se juntam num coração, com as fotos passando dentro dele. */
function final(q: Quadro, de: number, ate: number) {
  const { g, t, fotos, m } = q;
  fundo(q, fotos.length - 1, trecho(t, de, ate), 0.7);
  const [cx, cy, l] = [540, 730, 960];
  const abre = pousa(trecho(t, de - 0.1, de + 1.2));
  const cada = Math.max(0.2, (ate - de - 2.2) / fotos.length);
  const u = limita((t - de) / cada, 0, fotos.length - 1);
  const a = Math.floor(u);
  solto(g, () => {
    coracao(g, cx, cy, l * 0.94 * abre);
    g.clip();
    // Um pouco para baixo: a fenda do coração não pode cair em cima de um rosto.
    g.drawImage(nevoa(q, a, "claro"), 0, 150, LARG, 1200);
    esfumada(q, a, cx, cy + 95, 1180, 980, 0.4, 0);
    const mix = suave(trecho(u - a, 0.55, 1));
    if (mix > 0 && a + 1 < fotos.length) {
      g.globalAlpha = mix;
      g.drawImage(nevoa(q, a + 1, "claro"), 0, 150, LARG, 1200);
      esfumada(q, a + 1, cx, cy + 95, 1180, 980, 0.4, 0);
    }
  });
  const N = 120;
  for (let n = 0; n < N; n++) {
    const ang = (n / N) * Math.PI * 2;
    const [hx, hy] = noCoracao(n / N, l / 2);
    const e = pousa(trecho(t, de - 0.2 + acaso(n) * 0.5, de + 1 + acaso(n) * 0.7), 3);
    const [x0, y0] = [cx + Math.cos(ang + 1) * 1300, cy + Math.sin(ang + 1) * 1500];
    const solta = 7 * onda(t, 3 + acaso(n) * 2, acaso(n + 4));
    poePetala(q, n, mistura(x0, cx + hx + (acaso(n + 1) - 0.5) * 34, e) + solta, mistura(y0, cy + hy + (acaso(n + 2) - 0.5) * 34, e) + solta * 0.5, 0.42 + acaso(n + 3) * 0.3, acaso(n + 6) * 6.3 + (1 - e) * 5, (1 - e) * 7 + 0.5 * acaso(n + 8) + 0.12 * solta);
  }
  if (m.final) escreve(q, bloco(q, "final", m.final, { fonte: "pinyon", corpo: 176, largura: 960, altura: 440, linhas: 3, entrelinha: 0.98, cor: TINTA, aura: ["rgba(255,244,244,1)", 0.2] }), 540, 1570, trecho(t, de + 1, de + 3.1));
}
/** Ponto no contorno do mesmo coração de `coracao`. */
function noCoracao(p: number, s: number): [number, number] {
  const B = (a: number[], u: number) => (1 - u) ** 3 * a[0] + 3 * (1 - u) ** 2 * u * a[1] + 3 * (1 - u) * u * u * a[2] + u ** 3 * a[3];
  const esq = p < 0.5;
  const v = esq ? p * 2 : 2 - p * 2;
  // O lado longo leva mais pétalas que a curva de cima.
  const x = B([0, 1.5, 0.86, 0], v);
  const y = B([0.86, -0.16, -1.12, -0.38], v);
  return [(esq ? -x : x) * s * 0.98, y * s * 0.98];
}

export const petalas: Estilo = {
  id: "petalas",
  nome: "Pétalas ao vento",
  frase: "Rosa claro, letra de convite e pétalas voando.",
  clima: "cordas",
  fontes: ["pinyon", "cormorant"],
  capaComFoto: true,
  duplas: true,
  pinta(q) {
    const { g, t, r } = q;
    const { i, p } = passagem(r, t, ANTES, DEPOIS);
    const uma = (d: Quadro, n: number) => {
      const c = r.cenas[n];
      if (c.tipo === "abertura") abertura(d);
      else if (c.tipo === "final") final(d, c.de, c.ate);
      else cena(d, n);
    };
    const e = suave(trecho(p, 0.3, 0.72));
    if (e < 1) uma(q, i - 1);
    if (e >= 1) uma(q, i);
    else if (e > 0) {
      const { c, g: outra } = q.cofre.rascunho(LARG, ALT, 3);
      uma({ ...q, g: outra }, i);
      // A cena nova vem na frente da rajada, do mesmo lado.
      const lado = i % 2 ? 1 : -1;
      const x = mistura(-500, LARG + 500, e);
      const m = outra.createLinearGradient(lado > 0 ? x + 420 : LARG - x - 420, 0, lado > 0 ? x - 420 : LARG - x + 420, 200);
      m.addColorStop(0, "rgba(0,0,0,0)");
      m.addColorStop(1, "rgba(0,0,0,1)");
      outra.globalCompositeOperation = "destination-in";
      outra.globalAlpha = 1;
      outra.fillStyle = m;
      outra.fillRect(0, 0, LARG, ALT);
      g.drawImage(c, 0, 0, LARG * q.k, ALT * q.k, 0, 0, LARG, ALT);
    }
    chuva(q, 0);
    chuva(q, 1);
    if (i) rajada(q, i, p);
    chuva(q, 2);
    poeLuz(q, "255,236,214", 140 + onda(t, 15) * 80, 60, 820, 0.3);
  },
};
