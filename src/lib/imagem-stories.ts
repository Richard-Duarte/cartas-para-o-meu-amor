/**
 * Imagem de 1080×1920 para Stories e publicações, desenhada no próprio aparelho: a primeira página da carta ou
 * só o envelope escolhido, sobre um fundo tirado das cores dele. Nada sai daqui para o servidor.
 */
import { drawItem, drawPaper, graphemes, loadPaper, measureSheet, sheetReady } from "@/lib/letter-measure";
import { SITE_NAME } from "@/lib/share-meta";
import { SITE_URL } from "@/lib/site-url";

export const LARGURA = 1080;
export const ALTURA = 1920;
/** O Instagram cobre o alto e o pé da tela com a interface dele: tudo que importa fica entre estas linhas. */
const TOPO = 250;
const PE = ALTURA - 340;
const MEIO = LARGURA / 2;

type Pincel = CanvasRenderingContext2D;
type Tom = { h: number; s: number; escuro: boolean };

function tela(w: number, h: number): [HTMLCanvasElement, Pincel] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  if (!g) throw new Error("canvas");
  return [c, g];
}

/** Devolve a vez à tela quando o desenho passa de ~8 ms seguidos: a folha continua respondendo ao dedo. */
function fatias() {
  let desde = performance.now();
  return async (sempre = false) => {
    if (!sempre && performance.now() - desde < 8) return;
    await new Promise((r) => setTimeout(r, 0));
    desde = performance.now();
  };
}

async function carrega(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

/** Matiz que manda na arte e se ela é escura. Arte quase sem cor fica com o rosa da marca. */
function tomDe(arte: CanvasImageSource): Tom {
  const amostra = document.createElement("canvas");
  amostra.width = 24;
  amostra.height = 32;
  // Fica na memória comum: ler os pontos não espera a placa de vídeo, que pode estar ocupada com o 3D.
  const g = amostra.getContext("2d", { willReadFrequently: true }) as Pincel;
  g.drawImage(arte, 0, 0, 24, 32);
  const p = g.getImageData(0, 0, 24, 32).data;
  const caixas = Array.from({ length: 24 }, () => ({ peso: 0, h: 0, s: 0 }));
  let luz = 0;
  let n = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 128) continue;
    const [r, v, b] = [p[i] / 255, p[i + 1] / 255, p[i + 2] / 255];
    const max = Math.max(r, v, b);
    const c = max - Math.min(r, v, b);
    luz += 0.21 * r + 0.72 * v + 0.07 * b;
    n++;
    if (c < 0.05) continue;
    const h = (60 * (max === r ? (v - b) / c + 6 : max === v ? (b - r) / c + 2 : (r - v) / c + 4)) % 360;
    // Pouca tinta viva pesa mais que muito creme.
    const peso = c ** 2.2;
    const q = caixas[Math.floor(h / 15) % 24];
    q.peso += peso;
    q.h += h * peso;
    q.s += c * peso;
  }
  const escuro = luz / Math.max(1, n) < 0.42;
  const forte = caixas.reduce((a, b) => (b.peso > a.peso ? b : a));
  if (forte.peso < 0.8) return { h: 348, s: 46, escuro };
  return { h: forte.h / forte.peso, s: Math.min(58, Math.max(30, (forte.s / forte.peso) * 90)), escuro };
}

/** Fundo: a própria arte bem borrada, tingida com a cor dela, com luz no alto e cantos mais fundos. */
function pintaFundo(g: Pincel, arte: CanvasImageSource, aw: number, ah: number, tom: Tom) {
  // O borrão do canvas não existe no Safari: encolher e crescer de dois em dois dá o mesmo efeito, sem quadradinhos.
  const s = Math.max(LARGURA / aw, ALTURA / ah);
  let [c] = tela(288, 512);
  c.getContext("2d")?.drawImage(arte, (aw - LARGURA / s) / 2, (ah - ALTURA / s) / 2, LARGURA / s, ALTURA / s, 0, 0, 288, 512);
  for (const w of [144, 72, 36, 18, 9, 18, 36, 72, 144, 288]) {
    const [d, e] = tela(w, (w * 16) / 9);
    e.imageSmoothingQuality = "high";
    e.drawImage(c, 0, 0, d.width, d.height);
    c = d;
  }
  const cor = (l: number, a = 1, s2 = tom.s) => `hsla(${tom.h}, ${s2}%, ${l}%, ${a})`;
  g.fillStyle = cor(tom.escuro ? 34 : 74);
  g.fillRect(0, 0, LARGURA, ALTURA);
  g.imageSmoothingQuality = "high";
  g.globalAlpha = 0.5;
  g.drawImage(c, 0, 0, LARGURA, ALTURA);
  g.globalAlpha = 1;
  const veu = g.createLinearGradient(0, 0, 0, ALTURA);
  veu.addColorStop(0, cor(tom.escuro ? 44 : 82, 0.62));
  veu.addColorStop(1, cor(tom.escuro ? 20 : 60, 0.78));
  g.fillStyle = veu;
  g.fillRect(0, 0, LARGURA, ALTURA);
  const luz = g.createRadialGradient(MEIO, 760, 100, MEIO, 860, 1180);
  luz.addColorStop(0, `rgba(255,250,244,${tom.escuro ? 0.2 : 0.42})`);
  luz.addColorStop(0.55, "rgba(255,250,244,0)");
  luz.addColorStop(0.72, cor(14, 0));
  luz.addColorStop(1, cor(14, 0.3));
  g.fillStyle = luz;
  g.fillRect(0, 0, LARGURA, ALTURA);
  // Grão fino: sem ele o degradê sai em faixas no JPEG.
  const [grao, k] = tela(128, 128);
  const d = k.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data.fill(Math.random() * 255, i, i + 3);
    d.data[i + 3] = 9;
  }
  k.putImageData(d, 0, 0);
  g.fillStyle = g.createPattern(grao, "repeat") as CanvasPattern;
  g.fillRect(0, 0, LARGURA, ALTURA);
}

/** Creme sobre fundo escuro, tinta sobre fundo claro. */
const corDoTexto = (tom: Tom) => (tom.escuro ? "#fff8f0" : "#2a1712");

/** Fontes do site usadas no desenho. Sem rede, o canvas usa a reserva e a imagem sai do mesmo jeito. */
const fontesDaMarca = () =>
  Promise.all(['600 90px "Fraunces"', 'italic 500 46px "Fraunces"', '500 54px "Cormorant Garamond"', "600 29px Figtree"].map((f) => document.fonts?.load(f, SITE_NAME).catch(() => null)));

/** Marca discreta: o envelope do logo, o nome e o endereço do site. */
function pintaMarca(g: Pincel, y: number, tom: Tom) {
  const cor = corDoTexto(tom);
  const k = 0.95;
  g.save();
  g.fillStyle = g.strokeStyle = cor;
  g.textBaseline = "alphabetic";
  g.textAlign = "left";
  g.font = '500 54px "Cormorant Garamond", serif';
  const w = g.measureText(SITE_NAME).width;
  const x = MEIO - (w + 96) / 2;
  g.fillText(SITE_NAME, x + 96, y + 12);
  g.save();
  g.translate(x, y - 42);
  g.scale(k, k);
  g.lineJoin = g.lineCap = "round";
  g.lineWidth = 2.6;
  g.stroke(new Path2D("M8 18.5h64v37.5a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V18.5zM8 18.5 40 39.5 72 18.5M12 56.5 27 46.5M68 56.5 53 46.5"));
  const coracao = new Path2D("M40 51.4c-.55 0-10.2-6.35-10.2-12.35 0-3.45 2.6-5.9 5.7-5.9 1.85 0 3.5.98 4.5 2.55 1-1.57 2.65-2.55 4.5-2.55 3.1 0 5.7 2.45 5.7 5.9 0 6-9.65 12.35-10.2 12.35z");
  g.fillStyle = "#e85a7a";
  g.fill(coracao);
  g.lineWidth = 1.6;
  g.stroke(coracao);
  g.restore();
  g.textAlign = "center";
  g.font = "600 29px Figtree, sans-serif";
  g.fillText(new URL(SITE_URL).host.replace(/^www\./, ""), MEIO, y + 66);
  g.restore();
}

/** Sombra em duas camadas (contato e distância) em volta do que `forma` pintar. */
function comSombra(g: Pincel, tom: Tom, forma: () => void) {
  for (const [borrao, desce, a] of [[96, 48, 0.42], [20, 9, 0.24]]) {
    g.save();
    g.shadowColor = `hsla(${tom.h}, 45%, 10%, ${a})`;
    g.shadowBlur = borrao;
    g.shadowOffsetY = desce;
    forma();
    g.restore();
  }
}

function cantos(g: Pincel, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(r, 0);
  g.arcTo(w, 0, w, h, r);
  g.arcTo(w, h, 0, h, r);
  g.arcTo(0, h, 0, 0, r);
  g.arcTo(0, 0, w, 0, r);
  g.closePath();
}

const nomeDoArquivo = (oque: Versao, para: string) => {
  const nome = para.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return `${oque}${nome ? `-para-${nome}` : ""}.jpg`;
};

async function arquivo(c: HTMLCanvasElement, nome: string) {
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
  c.width = c.height = 0;
  if (!blob) throw new Error("imagem vazia");
  return new File([blob], nome, { type: "image/jpeg" });
}

export type Versao = "carta" | "envelope";

/**
 * O Safari mede a primeira letra de uma linha junto com o fim da linha de cima, e ela sai descolada da palavra.
 * Com cada palavra no seu próprio `span` a medida é a mesma em todo navegador. Só nesta cópia fora da tela.
 */
function separaPalavras(folha: HTMLElement) {
  const textos = document.createTreeWalker(folha, NodeFilter.SHOW_TEXT);
  const nos: Text[] = [];
  while (textos.nextNode()) nos.push(textos.currentNode as Text);
  for (const no of nos) {
    const partes = no.data.split(/(\s+)/).map((t) => {
      if (!t.trim()) return t;
      const span = document.createElement("span");
      span.textContent = t;
      return span;
    });
    no.replaceWith(...partes);
  }
}

/** A primeira página inteira. `folha` é a carta montada fora da tela (ver ShareLetterFolha). */
export async function imagemDaCarta(folha: HTMLElement, { para, paginas, insiste }: { para: string; paginas: number; /** segunda tentativa: vai mesmo com foto que não abre, como na tela */ insiste?: boolean }) {
  const passo = fatias();
  await Promise.all([sheetReady(folha, 8000), fontesDaMarca()]);
  if (!insiste && folha.querySelector('img[data-midia]:not([src]), canvas[data-parado]:not([data-parado="pronto"])')) throw new Error("foto não carregou");
  separaPalavras(folha);
  await passo(true);
  const m = measureSheet(folha);
  if (m.w < 10 || m.h < 10) throw new Error("folha sem medida");
  await passo(true);
  const papel = await loadPaper(m.paperSrc);
  if (!papel) throw new Error("papel não carregou");

  const max = { w: 890, h: PE - TOPO - 195 };
  // Carta antiga, de texto corrido e folha comprida: vão só linhas inteiras, sem encolher a letra até sumir.
  const altura = Math.min(m.h, (max.h / 660) * m.w);
  const itens = altura < m.h ? m.items.filter((it) => it.y + it.h < altura - 40) : m.items;
  const k = Math.min(max.w / m.w, max.h / altura);
  const w = Math.round(m.w * k);
  const h = Math.round(altura * k);
  const [liso, gl] = tela(w, h);
  drawPaper(gl, papel, w, h);
  await passo(true);
  const tom = tomDe(papel);
  await passo(true);
  const [c, g] = tela(LARGURA, ALTURA);
  pintaFundo(g, liso, w, h, tom);
  await passo(true);
  const centro = TOPO + 20 + max.h / 2;
  const base = (giro: number) => {
    g.translate(MEIO, centro);
    g.rotate((giro * Math.PI) / 180);
    g.translate(-w / 2, -h / 2);
  };
  const r = w * 0.022;
  // As outras páginas aparecem só pela borda, atrás.
  for (const giro of [3.4, -3.6].slice(0, Math.min(2, paginas - 1)).concat(-1.1)) {
    const frente = giro === -1.1;
    g.save();
    base(giro);
    comSombra(g, tom, () => {
      cantos(g, w, h, r);
      g.fillStyle = "#fff";
      g.fill();
    });
    cantos(g, w, h, r);
    g.clip();
    g.drawImage(liso, 0, 0);
    if (!frente) {
      g.fillStyle = `hsla(${tom.h}, 40%, 12%, .14)`;
      g.fillRect(0, 0, w, h);
    } else {
      // Fio de luz na borda: separa o papel escuro do fundo.
      cantos(g, w, h, r);
      g.lineWidth = 3;
      g.strokeStyle = tom.escuro ? "rgba(255,248,240,.28)" : "rgba(255,255,255,.5)";
      g.stroke();
      g.scale(k, k);
      for (const it of itens) {
        drawItem(g, it);
        await passo();
      }
      if (altura < m.h) {
        const ult = itens.filter((it) => it.kind === "word").pop();
        if (ult?.kind === "word") {
          g.font = ult.font;
          g.fillStyle = ult.color;
          g.fillText("…", ult.x + ult.w + 2, ult.base);
        }
      }
    }
    g.restore();
    await passo(true);
  }
  pintaMarca(g, PE - 74, tom);
  await passo(true);
  return arquivo(c, nomeDoArquivo("carta", para));
}

/** Envelope e selo escolhidos, sem uma palavra da carta. É a única imagem que existe antes de ela chegar. */
export async function imagemDoEnvelope({ para, envelopeId, sealId, chegou, animal }: { para: string; envelopeId: string; sealId: string; chegou: boolean; animal: string }) {
  const passo = fatias();
  const peca = (tipo: string, id: string, reserva: string) => carrega(`/stories/${tipo}-${id}.webp`).catch(() => carrega(`/stories/${tipo}-${reserva}.webp`));
  const [envelope, selo] = await Promise.all([
    peca("envelope", envelopeId, "classico"),
    peca("selo", sealId, "coracao"),
    fontesDaMarca(),
  ]);
  await passo(true);
  // Envelope e selo viram uma objeto só, para a sombra ser uma também.
  const [objeto, p] = tela(envelope.naturalWidth, envelope.naturalHeight);
  p.drawImage(envelope, 0, 0);
  await passo(true);
  const tom = tomDe(envelope);
  await passo(true);
  if (envelopeId === "azulejo") {
    // A etiqueta deste envelope é onde vão os nomes: aqui ela leva um coração.
    p.fillStyle = "#3565ab";
    p.save();
    p.translate(600 - 40 * 1.5, 716 - 42 * 1.5);
    p.scale(1.5, 1.5);
    p.fill(new Path2D("M40 51.4c-.55 0-10.2-6.35-10.2-12.35 0-3.45 2.6-5.9 5.7-5.9 1.85 0 3.5.98 4.5 2.55 1-1.57 2.65-2.55 4.5-2.55 3.1 0 5.7 2.45 5.7 5.9 0 6-9.65 12.35-10.2 12.35z"));
    p.restore();
  }
  p.drawImage(selo, 0, 0);
  if (sealId === "inicial") {
    // Letra em relevo na cera, como no selo 3D: luz de um lado, sombra do outro.
    const letra = graphemes(para.trim()).find((l) => /[\p{L}\p{N}]/u.test(l))?.toUpperCase() ?? "♥";
    p.font = '600 150px "Fraunces", serif';
    p.textAlign = "center";
    const t = p.measureText(letra);
    const y = 463 + (t.actualBoundingBoxAscent - t.actualBoundingBoxDescent) / 2;
    for (const [cor, d] of [["rgba(60,36,4,.75)", 4], ["#ffeeb0", -3], ["#c9992f", 0]] as const) {
      p.fillStyle = cor;
      p.fillText(letra, 603 + d, y + d);
    }
  }
  await passo(true);
  const [c, g] = tela(LARGURA, ALTURA);
  pintaFundo(g, envelope, envelope.naturalWidth, envelope.naturalHeight, tom);
  await passo(true);

  g.fillStyle = corDoTexto(tom);
  g.textAlign = "center";
  const titulo = chegou ? "Chegou uma carta" : "Tem uma carta a caminho";
  let px = 100;
  do g.font = `600 ${px}px "Fraunces", serif`;
  while (g.measureText(titulo).width > 900 && (px -= 2) > 40);
  g.fillText(titulo, MEIO, 440);
  const nome = animal.toLowerCase();
  g.font = 'italic 500 46px "Fraunces", serif';
  g.fillText(`${chegou ? "Quem trouxe foi" : "Quem traz é"} ${/^\S*a(\s|$)/.test(nome) ? "uma" : "um"} ${nome}`, MEIO, 520);

  const w = 990;
  const h = (w * objeto.height) / objeto.width;
  g.save();
  g.translate(MEIO, 960);
  g.rotate((-4 * Math.PI) / 180);
  comSombra(g, tom, () => g.drawImage(objeto, -w / 2, -h / 2, w, h));
  g.restore();
  await passo(true);
  pintaMarca(g, PE - 74, tom);
  await passo(true);
  return arquivo(c, nomeDoArquivo("envelope", para));
}
