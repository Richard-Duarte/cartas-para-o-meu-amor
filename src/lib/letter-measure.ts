/**
 * Lê a carta que está na tela (posição, fonte e cor de cada palavra e adesivo) e desenha a
 * mesma folha num canvas. Serve para a folha que sai do envelope e para os efeitos de
 * abertura: nada é recalculado à parte, então o que se vê é exatamente o que foi escrito.
 */
import { loadLetterFonts } from "@/lib/letter-fonts";

export type SheetWord = {
  kind: "word";
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  base: number;
  font: string;
  px: number;
  color: string;
  spacing: number;
  underline: boolean;
  /** Caracteres com a posição de cada um (relativa a x). */
  chars: { c: string; x: number; w: number }[];
  rot: number;
  cx: number;
  cy: number;
  line: number;
  alpha: number;
};
export type SheetPicture = {
  kind: "picture";
  img: HTMLImageElement | HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flip: boolean;
  cx: number;
  cy: number;
  line: number;
};
export type SheetItem = SheetWord | SheetPicture;
export type Sheet = { w: number; h: number; items: SheetItem[]; lines: number; paperSrc: string; light: boolean };

const seg =
  typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("pt-BR", { granularity: "grapheme" }) : null;
export const graphemes = (s: string) => (seg ? [...seg.segment(s)].map((x) => x.segment) : Array.from(s));

function rotationOf(el: HTMLElement) {
  const m = /rotate\((-?[\d.]+)deg\)/.exec(el.style.transform);
  return m ? (Number(m[1]) * Math.PI) / 180 : 0;
}

export function measureSheet(article: HTMLElement): Sheet {
  // Mede sem as transformações (abertura da carta, giro dos blocos) e devolve tudo no lugar
  // no mesmo quadro: nada pisca na tela.
  const undo: (() => void)[] = [];
  const flat = (el: HTMLElement) => {
    const { transform, transition } = el.style;
    el.style.transition = "none";
    el.style.transform = "none";
    undo.push(() => {
      el.style.transform = transform;
      void el.offsetWidth;
      el.style.transition = transition;
    });
  };
  const blocks = [...article.querySelectorAll<HTMLElement>(".letter-sheet-abs")];
  const rots = new Map(blocks.map((b) => [b, rotationOf(b)]));
  for (let el: HTMLElement | null = article; el && el !== document.body; el = el.parentElement) {
    if (getComputedStyle(el).transform !== "none") flat(el);
  }
  for (const b of blocks) if (b.style.transform) flat(b);

  const box = article.getBoundingClientRect();
  const items: SheetItem[] = [];
  const g = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
  let line = -1;
  try {
    const owners = [...article.querySelectorAll<HTMLElement>(".letter-sheet-date, .letter-sheet-abs, .letter-sheet-body, .letter-sheet-sign, .letter-sheet-draw")];
    // ordem de leitura: de cima para baixo, da esquerda para a direita
    const order = owners.map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
    for (const { el, r } of order) {
      const rot = rots.get(el) ?? 0;
      const cx = r.left - box.left + r.width / 2;
      const cy = r.top - box.top + r.height / 2;
      if (el instanceof HTMLImageElement) {
        if (!el.complete || !el.naturalWidth || el.style.display === "none") continue;
        line++;
        const s = Math.min(r.width / el.naturalWidth, r.height / el.naturalHeight);
        const w = el.naturalWidth * s;
        const h = el.naturalHeight * s;
        items.push({ kind: "picture", img: el, x: cx - w / 2, y: cy - h / 2, w, h, rot, flip: /scaleX\(-1\)/.test(el.dataset.t ?? "") || el.dataset.flip === "1", cx, cy, line });
        continue;
      }
      if (el.classList.contains("letter-sheet-vivo")) {
        // Recado de voz e carrossel: na folha desenhada vale a cara deles parados.
        const parado = el.querySelector<HTMLCanvasElement>("canvas[data-parado]");
        if (parado?.dataset.parado !== "pronto") continue;
        line++;
        items.push({ kind: "picture", img: parado, x: cx - r.width / 2, y: cy - r.height / 2, w: r.width, h: r.height, rot, flip: false, cx, cy, line });
        continue;
      }
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let lastTop = Number.NaN;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? "";
        const css = getComputedStyle(node.parentElement as HTMLElement);
        const px = Number.parseFloat(css.fontSize) || 16;
        const font = `${css.fontStyle === "italic" ? "italic " : ""}${css.fontWeight} ${px}px ${css.fontFamily}`;
        const spacing = Number.parseFloat(css.letterSpacing) || 0;
        g.font = font;
        const fm = g.measureText("Ágj");
        const up = fm.fontBoundingBoxAscent ?? px * 0.8;
        const down = fm.fontBoundingBoxDescent ?? px * 0.2;
        const range = document.createRange();
        for (const m of text.matchAll(/\S+/g)) {
          // A palavra pode quebrar no meio (palavra longa): agrupa os trechos por linha.
          let at = m.index ?? 0;
          let part: { s: string; x0: number; x1: number; top: number; h: number; chars: SheetWord["chars"] } | null = null;
          const flush = () => {
            if (!part) return;
            const top = part.top - box.top;
            if (!(Math.abs(top - lastTop) < part.h * 0.5)) line++;
            lastTop = top;
            items.push({
              kind: "word",
              text: part.s,
              x: part.x0 - box.left,
              y: top,
              w: part.x1 - part.x0,
              h: part.h,
              base: top + (part.h - (up + down)) / 2 + up,
              font,
              px,
              color: css.color,
              spacing,
              underline: el.style.textDecoration.includes("underline"),
              chars: part.chars,
              rot,
              cx,
              cy,
              line,
              alpha: Number(css.opacity) || 1,
            });
            part = null;
          };
          for (const c of graphemes(m[0])) {
            range.setStart(node, at);
            range.setEnd(node, at + c.length);
            at += c.length;
            const cr = [...range.getClientRects()].pop() ?? range.getBoundingClientRect(); // Safari: letra que abre a linha traz também um pedaço vazio da linha de cima
            if (part && Math.abs(cr.top - (part as { top: number }).top) > cr.height * 0.5) flush();
            if (!part) part = { s: "", x0: cr.left, x1: cr.right, top: cr.top, h: cr.height, chars: [] };
            part.s += c;
            part.x1 = Math.max(part.x1, cr.right);
            part.chars.push({ c, x: cr.left - part.x0, w: cr.width });
          }
          flush();
        }
      }
    }
  } finally {
    for (const f of undo.reverse()) f();
  }
  const bg = /url\("?([^")]+)"?\)/.exec(getComputedStyle(article).backgroundImage)?.[1] ?? "";
  return { w: box.width, h: box.height, items, lines: line + 1, paperSrc: bg, light: article.classList.contains("is-light") };
}

/** Desenha um item na posição da folha (unidades = px da carta na tela). */
export function drawItem(g: CanvasRenderingContext2D, it: SheetItem, opts?: { chars?: number; color?: string }) {
  g.save();
  if (it.rot) {
    g.translate(it.cx, it.cy);
    g.rotate(it.rot);
    g.translate(-it.cx, -it.cy);
  }
  if (it.kind === "picture") {
    if (it.flip) {
      g.translate(it.x + it.w / 2, 0);
      g.scale(-1, 1);
      g.translate(-(it.x + it.w / 2), 0);
    }
    g.drawImage(it.img, it.x, it.y, it.w, it.h);
  } else {
    g.globalAlpha *= it.alpha;
    g.font = it.font;
    g.fillStyle = opts?.color ?? it.color;
    g.textBaseline = "alphabetic";
    g.textAlign = "left";
    const n = opts?.chars ?? it.chars.length;
    // Sem espaçamento extra a palavra sai inteira: mantém ligaduras e o desenho das letras de mão.
    if (n >= it.chars.length && !it.spacing) g.fillText(it.text, it.x, it.base);
    else if (!it.spacing) g.fillText(it.chars.slice(0, n).map((c) => c.c).join(""), it.x, it.base);
    else for (const c of it.chars.slice(0, n)) g.fillText(c.c, it.x + c.x, it.base);
    if (it.underline) {
      const last = it.chars[Math.min(n, it.chars.length) - 1];
      g.fillRect(it.x, it.base + it.px * 0.09, last ? last.x + last.w : it.w, Math.max(1, it.px * 0.055));
    }
  }
  g.restore();
}

const papers = new Map<string, Promise<HTMLImageElement | null>>();
/** Papel da carta como imagem (o próprio SVG da tela, com medida garantida para o canvas). */
export function loadPaper(src: string) {
  let p = papers.get(src);
  if (!p) {
    p = (async () => {
      let url = src;
      try {
        if (/\.svg(\?|$)/i.test(src)) {
          let svg = await (await fetch(src)).text();
          const head = /<svg[^>]*>/i.exec(svg)?.[0] ?? "";
          if (head && !/\swidth=/i.test(head)) svg = svg.replace(/<svg/i, '<svg width="900" height="1200"');
          url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        }
      } catch {
        url = src;
      }
      return new Promise<HTMLImageElement | null>((done) => {
        const img = new Image();
        img.onload = () => done(img);
        img.onerror = () => {
          papers.delete(src);
          done(null);
        };
        img.src = url;
      });
    })();
    papers.set(src, p);
  }
  return p;
}

export function drawPaper(g: CanvasRenderingContext2D, paper: HTMLImageElement | null, w: number, h: number) {
  g.fillStyle = "#fbf6f0";
  g.fillRect(0, 0, w, h);
  if (!paper) return;
  const s = Math.max(w / paper.naturalWidth, h / paper.naturalHeight);
  const dw = paper.naturalWidth * s;
  const dh = paper.naturalHeight * s;
  g.drawImage(paper, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** Espera fontes e imagens da folha (com teto de tempo) antes de medir. */
export async function sheetReady(article: HTMLElement, ms = 3500) {
  const fim = Date.now() + ms;
  // Fotos da pessoa ainda sem endereço e desenhos de voz e carrossel ainda não prontos.
  while (Date.now() < fim && article.querySelector('img[data-midia]:not([src]), canvas[data-parado]:not([data-parado="pronto"])')) await new Promise((r) => setTimeout(r, 40));
  const wait = new Promise<void>((r) => setTimeout(r, Math.max(0, fim - Date.now())));
  const imgs = [...article.querySelectorAll("img")].map((i) => (i.complete ? null : new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); })));
  const fams = [...article.querySelectorAll<HTMLElement>("p, em"), article].map((el) => getComputedStyle(el).fontFamily);
  await Promise.race([Promise.all([...imgs, loadLetterFonts(fams).then(() => document.fonts?.ready)]), wait]);
  // um quadro para o texto se acomodar na fonte nova
  await new Promise<void>((r) => requestAnimationFrame(() => r()));
}

export type PaintedSheet = { ok: true; aspecto: number };

/**
 * Pintor da folha do envelope: procura a carta já montada em `find()` e copia para o canvas.
 * Com efeito de abertura (`blank`) sai só o papel: o texto nasce na tela, na frente da pessoa.
 */
export function sheetPainterFrom(find: () => HTMLElement | null, blank: () => boolean) {
  return async (canvas: HTMLCanvasElement): Promise<PaintedSheet | false> => {
    let article: HTMLElement | null = null;
    for (let i = 0; i < 60 && !(article = find()); i++) await new Promise((r) => setTimeout(r, 50));
    if (!article) return false;
    await sheetReady(article);
    const sheet = measureSheet(article);
    if (sheet.w < 10 || sheet.h < 10) return false;
    const paper = await loadPaper(sheet.paperSrc);
    canvas.width = 900;
    canvas.height = Math.round((900 * sheet.h) / sheet.w);
    const g = canvas.getContext("2d");
    if (!g) return false;
    drawPaper(g, paper, canvas.width, canvas.height);
    if (!blank()) {
      g.scale(canvas.width / sheet.w, canvas.width / sheet.w);
      for (const it of sheet.items) drawItem(g, it);
    }
    return { ok: true, aspecto: canvas.width / canvas.height };
  };
}
