import type { Carrossel, FotoCarrossel } from "@/lib/pages";
import { urlDaMidia } from "@/lib/midia-local";
import { borrar } from "./borrao";
import { BEIRADA, criaCena, DESCIDA, FOCO, LATERAL, PARADO, quantasPecas, type Adereco, type Peca, type Pose, type Sombra } from "./cena";

type G = CanvasRenderingContext2D;
type Img = HTMLImageElement | null;

const abre = (src: string) =>
  new Promise<Img>((ok) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ok(null);
    img.src = src;
  });
const folha = (w: number, h: number): [HTMLCanvasElement, G] => {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return [c, c.getContext("2d")!];
};

/** Papel com a sombra dele. A sombra do canvas não gira com a peça, então ela gira aqui. */
function forma(g: G, w: number, h: number, raio: number, cor: string, sombras: Sombra[] = [], rz = 0) {
  g.save();
  g.fillStyle = cor;
  g.beginPath();
  g.roundRect(0, 0, w, h, raio);
  for (const s of sombras) {
    g.shadowColor = s.cor;
    g.shadowBlur = s.b;
    g.shadowOffsetX = -Math.sin(rz) * s.y;
    g.shadowOffsetY = Math.cos(rz) * s.y;
    g.fill();
  }
  g.shadowColor = "transparent";
  g.fill();
  g.restore();
}
/** Preenche w × h com a imagem, cortando a sobra. */
function cobre(g: G, img: HTMLImageElement | HTMLCanvasElement, w: number, h: number, fx = 0.5, fy = 0.5) {
  const [iw, ih] = img instanceof HTMLImageElement ? [img.naturalWidth, img.naturalHeight] : [img.width, img.height];
  const k = Math.max(w / iw, h / ih);
  g.drawImage(img, (w - iw * k) * fx, (h - ih * k) * fy, iw * k, ih * k);
}
/** Apaga as beiradas aos poucos, na mesma descida que a tela usa. */
function beiradas(g: G, w: number, h: number, parte: number, cimaEBaixo: boolean) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = "destination-in";
  for (const [x, y] of cimaEBaixo ? [[w, 0], [0, h]] : [[w, 0]]) {
    const q = g.createLinearGradient(0, 0, x, y);
    DESCIDA.forEach((a, i) => {
      const onde = (i / (DESCIDA.length - 1)) * parte;
      q.addColorStop(onde, `rgba(0,0,0,${a})`);
      q.addColorStop(1 - onde, `rgba(0,0,0,${a})`);
    });
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
  }
  g.restore();
}

function pintaPeca(g: G, m: Peca, foto: Img, artes: Map<string, Img>, veu: number, rz: number) {
  const { w, h } = m;
  const enfeita = (atras: boolean) => {
    for (const e of m.enfeites ?? []) {
      const a = Boolean(e.atras) === atras && artes.get(e.src);
      if (a) g.drawImage(a, e.x, e.y, e.w, e.h);
    }
  };
  enfeita(true);
  if (m.papel) forma(g, w, h, m.raio, m.papel, m.sombra, rz);
  const f = m.foto;
  if (foto && (m.esmaece || m.recorte)) {
    const [c, q] = folha(w, h);
    cobre(q, foto, w, h, FOCO.x, FOCO.y);
    if (m.esmaece) beiradas(q, w, h, BEIRADA, true);
    const corte = m.recorte && artes.get(m.recorte);
    if (corte) {
      q.globalCompositeOperation = "destination-in";
      q.drawImage(corte, 0, 0, w, h);
    }
    g.drawImage(c, 0, 0);
  } else if (foto) {
    if (m.borrado) {
      g.save();
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      g.imageSmoothingQuality = "high";
      cobre(g, borrar(foto), w, h);
      g.restore();
    }
    g.save();
    g.beginPath();
    g.roundRect(f.x, f.y, f.w, f.h, m.raioFoto);
    g.clip();
    g.translate(f.x, f.y);
    g.imageSmoothingQuality = "high";
    cobre(g, foto, f.w, f.h, FOCO.x, FOCO.y);
    g.restore();
  }
  enfeita(false);
  if (veu > 0.002) forma(g, w, h, m.raio, `rgb(26 15 9 / ${veu})`);
}

/** Peça virada (rotateY): cada coluna da tela mostra uma coluna da peça, com a altura que a distância pede. */
function pintaVirada(g: G, peca: HTMLCanvasElement, o: Pose, P: number, cx: number, cy: number) {
  const [w, h] = [peca.width, peca.height];
  const a = (o.ry * Math.PI) / 180;
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const naTela = (lx: number) => ((o.x + lx * c) * P) / (P - o.z + lx * s);
  const [x0, x1] = [naTela(-w / 2), naTela(w / 2)];
  const inverte = (X: number) => (P * o.x - X * (P - o.z)) / (X * s - P * c);
  g.imageSmoothingQuality = "high";
  for (let X = Math.floor(x0); X < x1; X += 1) {
    const [a0, a1] = [Math.max(-w / 2, inverte(Math.max(X, x0))), Math.min(w / 2, inverte(Math.min(X + 1, x1)))];
    if (a1 <= a0) continue;
    const k = P / (P - o.z + ((a0 + a1) / 2) * s);
    // Um fio a mais na largura: sem emenda entre as colunas.
    g.drawImage(peca, a0 + w / 2, 0, Math.max(0.01, a1 - a0), h, cx + Math.max(X, x0), cy + (o.y - h / 2) * k, Math.min(X + 1, x1) - Math.max(X, x0) + 0.35, h * k);
  }
}

/** O carrossel parado na primeira foto, para a folha impressa, a imagem baixada e os efeitos de abertura. */
export async function pintaCarrossel(canvas: HTMLCanvasElement, c: Carrossel) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const { width: W, height: H } = canvas;
  let fotos: FotoCarrossel[] = c.fotos;
  const prontas = new Map<string, Img>();
  for (;;) {
    if (!fotos.length) return;
    const n = fotos.length;
    const cena = criaCena(c.layout, W, H, fotos);
    const vistas = Array.from({ length: quantasPecas(c.layout, n) }, (_, k) => ({ k, i: k % n, o: cena.pose(k, 0, PARADO) }))
      .filter((x) => x.o.o > 0.002)
      .sort((a, b) => a.o.z - b.o.z);
    await Promise.all(
      [...new Set(vistas.map((x) => fotos[x.i].id))]
        .filter((id) => !prontas.has(id))
        .map(async (id) => prontas.set(id, await urlDaMidia(id).then(abre, () => null))),
    );
    // Foto que não abre sai da conta, como na tela.
    const boas = fotos.filter((f) => !prontas.has(f.id) || prontas.get(f.id));
    if (boas.length < n) {
      fotos = boas;
      continue;
    }
    const pecas = new Map(vistas.map((x) => [x.i, cena.peca(x.i)]));
    const artes = new Map<string, Img>();
    const srcs = [...cena.aderecos.map((a) => a.src), ...[...pecas.values()].flatMap((m) => [m.recorte, ...(m.enfeites ?? []).map((e) => e.src)])];
    await Promise.all([...new Set(srcs)].map(async (s) => s && artes.set(s, await abre(s))));

    const tinta = getComputedStyle(canvas).color;
    const adereca = (onde: Adereco["onde"], porCima = false) => {
      for (const a of cena.aderecos) {
        if (a.onde !== onde || (onde === "dentro" && Boolean(a.src && !a.repete) !== porCima)) continue;
        const o = a.pose(0, PARADO);
        if (o.o < 0.002) continue;
        g.save();
        g.globalAlpha = o.o;
        const base = onde === "dentro" ? cena.palco : { x: 0, y: 0 };
        g.translate(W / 2 + base.x + o.x - a.w / 2, H / 2 + base.y + o.y - a.h / 2);
        const img = a.src && artes.get(a.src);
        if (img && a.repete) for (let x = 0; x < a.w; x += a.repete) g.drawImage(img, x, 0, a.repete, a.h);
        else if (img) g.drawImage(img, 0, 0, a.w, a.h);
        else forma(g, a.w, a.h, a.raio ?? 0, a.cor === "tinta" ? tinta : (a.cor ?? tinta), a.sombra);
        g.restore();
      }
    };
    const q = cena.palco;
    const [cx, cy] = [W / 2 + q.x, H / 2 + q.y];
    g.clearRect(0, 0, W, H);
    adereca("atras");
    g.save();
    if (q.recorta) {
      g.translate(cx - q.w / 2, cy - q.h / 2);
      if (q.sombra) forma(g, q.w, q.h, q.raio, "#e9ddd0", q.sombra);
      g.beginPath();
      g.roundRect(0, 0, q.w, q.h, q.raio);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clip();
    }
    adereca("dentro");
    for (const { i, o } of vistas) {
      const m = pecas.get(i)!;
      const foto = prontas.get(fotos[i].id) ?? null;
      g.save();
      g.globalAlpha = o.o;
      if (cena.perspectiva) {
        const folga = Math.min(W, H) * 0.09;
        const [peca, k] = folha(m.w + folga * 2, m.h + folga * 2);
        k.translate((peca.width - m.w) / 2, (peca.height - m.h) / 2);
        pintaPeca(k, m, foto, artes, o.veu, 0);
        pintaVirada(g, peca, o, cena.perspectiva, cx, cy);
      } else {
        const rz = (o.rz * Math.PI) / 180;
        g.translate(cx + o.x, cy + o.y);
        g.rotate(rz);
        g.scale(o.s, o.s);
        g.translate(-m.w / 2, -m.h / 2);
        pintaPeca(g, m, foto, artes, o.veu, rz);
      }
      g.restore();
    }
    adereca("dentro", true);
    g.restore();
    adereca("frente");
    if (cena.esmaeceLados) beiradas(g, W, H, LATERAL, false);
    return;
  }
}
