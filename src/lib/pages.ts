export type TextAlign = "left" | "center" | "right" | "justify";
export type VAlign = "top" | "middle" | "bottom";
export type BlockKind = "text" | "sticker" | "voz" | "carrossel";

/** Recado de voz: o arquivo fica em lib/midia; aqui vão a duração (s) e os picos da onda (0 a 100). */
export type Voz = { id: string; s: number; picos: number[] };

/** Carrossel de fotos: troca sozinho a cada `segundos`. O desenho de cada layout fica em components/carrossel. */
export type FotoCarrossel = { id: string; w: number; h: number };
export type Carrossel = { fotos: FotoCarrossel[]; layout: string; segundos: 3 | 5 | 10 };

export type TextBlock = {
  id: string;
  kind: BlockKind;
  x: number;
  y: number;
  w: number;
  h: number;
  size: number;
  text: string;
  fontFamily?: string;
  weight: 400 | 600 | 700;
  italic: boolean;
  underline: boolean;
  align: TextAlign;
  valign: VAlign;
  color: string;
  lineHeight: number;
  letterSpacing: number;
  rotate: number;
  src?: string;
  flipX?: boolean;
  /** Texto que se ajusta ao conteúdo (largura até a margem, altura automática). */
  fit?: boolean;
  /** Onde a linha quebra (% da folha) depois de mover ou aumentar: cresce com a letra, então as linhas não mudam. */
  maxW?: number;
  voz?: Voz;
  carrossel?: Carrossel;
};

/** Texto? O resto (adesivo, foto, recado de voz, carrossel) é objeto: caixa que se move, aumenta e gira inteira. */
export function isText(block: Pick<TextBlock, "kind">) {
  return !block.kind || block.kind === "text";
}
/** Objeto que se mexe ou toca na carta (não é imagem parada). */
export function isLive(block: Pick<TextBlock, "kind">) {
  return block.kind === "voz" || block.kind === "carrossel";
}

/** Largura máxima (%) de um texto ajustado: até a margem direita, espelhando a esquerda (máx. 10%). */
export function fitMaxWidth(block: Pick<TextBlock, "x"> & { maxW?: number }) {
  if (block.maxW) return block.maxW;
  const x = Math.max(0, block.x);
  return Math.max(20, 100 - x - Math.min(x, 10));
}

export type LetterPage = {
  id: string;
  blocks: TextBlock[];
};

export function newBlock(partial: Partial<TextBlock> = {}): TextBlock {
  return {
    id: crypto.randomUUID().slice(0, 8),
    kind: "text",
    x: 10,
    y: 18,
    w: 80,
    h: 16,
    size: 22,
    text: "",
    weight: 400,
    italic: false,
    underline: false,
    align: "left",
    valign: "top",
    color: "",
    lineHeight: 1.35,
    letterSpacing: 0,
    rotate: 0,
    ...partial,
  };
}

export function headingBlock(fontFamily?: string): TextBlock {
  return newBlock({ y: 12, size: 36, weight: 700, h: 12, text: "", fontFamily, fit: true });
}

export function subheadingBlock(fontFamily?: string): TextBlock {
  return newBlock({ y: 28, size: 24, weight: 600, h: 12, text: "", fontFamily, fit: true });
}

export function bodyBlock(fontFamily?: string): TextBlock {
  return newBlock({ y: 42, size: 18, weight: 400, h: 28, text: "", fontFamily, fit: true });
}

export function stickerBlock(src: string): TextBlock {
  return newBlock({
    kind: "sticker",
    src,
    x: 36,
    y: 36,
    w: 28,
    h: 22,
    text: "",
    size: 16,
  });
}

export function vozBlock(voz: Voz): TextBlock {
  return newBlock({ kind: "voz", voz, x: 14, y: 70, w: 72, h: 11, size: 16 });
}

/** Nasce no meio da folha, com a proporção que o layout pede (largura / altura). */
export function carrosselBlock(carrossel: Carrossel, proporcao = 1): TextBlock {
  const w = 64;
  const h = Math.min(60, (w * 0.75) / proporcao);
  return newBlock({ kind: "carrossel", carrossel, x: (100 - w) / 2, y: Math.max(4, 52 - h / 2), w, h, size: 16 });
}

export function newPage(): LetterPage {
  return { id: crypto.randomUUID().slice(0, 8), blocks: [bodyBlock()] };
}

/** Onde um elemento novo cobre menos o que já está na folha. Aperta um pouco se só assim couber. */
export function lugarLivre(b: Pick<TextBlock, "x" | "y" | "w" | "h">, outros: TextBlock[]) {
  const cobre = (x: number, y: number, w: number, h: number) =>
    outros.reduce((n, o) => n + Math.max(0, Math.min(x + w, o.x + o.w + 1) - Math.max(x, o.x - 1)) * Math.max(0, Math.min(y + h, o.y + o.h + 1) - Math.max(y, o.y - 1)), 0);
  let melhor = { x: b.x, y: b.y, w: b.w, h: b.h };
  let custo = cobre(b.x, b.y, b.w, b.h);
  for (const k of [1, 0.85, 0.7]) {
    if (custo === 0) break;
    const w = b.w * k;
    const h = b.h * k;
    const xs = [b.x + (b.w - w) / 2, 8, 92 - w];
    for (let y = 5; y + h <= 95; y += 2) {
      for (const x of xs) {
        const c = cobre(x, y, w, h) + (1 - k) * 60;
        // Empate: fica o mais perto de onde nasceria.
        if (c < custo - 0.01 || (Math.abs(c - custo) <= 0.01 && Math.abs(y - b.y) < Math.abs(melhor.y - b.y))) [melhor, custo] = [{ x, y, w, h }, c];
      }
    }
    if (custo <= (1 - k) * 60 + 0.01) break;
  }
  return melhor;
}

/** Tem o que ler, ver ou ouvir? Um recado de voz, uma foto ou um carrossel já é carta. */
export function temConteudo(pages: LetterPage[] | undefined) {
  return Boolean(pages?.some((p) => p.blocks?.some((b) => (isText(b) ? b.text?.trim().length > 0 : isLive(b) || String(b.src ?? "").includes("midia")))));
}

export function enderecoCompleto(a: { pin?: unknown; cep?: string; city?: string; number?: string } | null | undefined) {
  return Boolean(a && (a.pin || (a.cep?.trim() && a.city?.trim() && a.number?.trim())));
}

export function pagesPlainText(pages: LetterPage[]) {
  return pages
    .flatMap((p) => p.blocks.filter(isText).map((b) => b.text.trim()))
    .filter(Boolean)
    .join("\n\n");
}

export type FontGroup = { label: string; fonts: { id: string; label: string }[] };

export const EDITOR_FONT_GROUPS: FontGroup[] = [
  {
    label: "Serif",
    fonts: [
      { id: "Fraunces, serif", label: "Fraunces" },
      { id: "Playfair Display, serif", label: "Playfair Display" },
      { id: "Cormorant Garamond, serif", label: "Cormorant Garamond" },
      { id: "EB Garamond, serif", label: "EB Garamond" },
      { id: "Libre Baskerville, serif", label: "Libre Baskerville" },
      { id: "Lora, serif", label: "Lora" },
      { id: "Spectral, serif", label: "Spectral" },
      { id: "Cinzel, serif", label: "Cinzel" },
      { id: "Yeseva One, serif", label: "Yeseva One" },
      { id: "Abril Fatface, serif", label: "Abril Fatface" },
    ],
  },
  {
    label: "Manuscrita",
    fonts: [
      { id: "Caveat, cursive", label: "Caveat" },
      { id: "Great Vibes, cursive", label: "Great Vibes" },
      { id: "Dancing Script, cursive", label: "Dancing Script" },
      { id: "Pacifico, cursive", label: "Pacifico" },
      { id: "Sacramento, cursive", label: "Sacramento" },
      { id: "Allura, cursive", label: "Allura" },
      { id: "Tangerine, cursive", label: "Tangerine" },
      { id: "Alex Brush, cursive", label: "Alex Brush" },
      { id: "Parisienne, cursive", label: "Parisienne" },
      { id: "Satisfy, cursive", label: "Satisfy" },
      { id: "Homemade Apple, cursive", label: "Homemade Apple" },
      { id: "Pinyon Script, cursive", label: "Pinyon Script" },
      { id: "Marck Script, cursive", label: "Marck Script" },
      { id: "Cookie, cursive", label: "Cookie" },
      { id: "Indie Flower, cursive", label: "Indie Flower" },
    ],
  },
  {
    label: "Letra de gente",
    fonts: [
      { id: "Reenie Beanie, cursive", label: "Reenie Beanie" },
      { id: "La Belle Aurore, cursive", label: "La Belle Aurore" },
      { id: "Cedarville Cursive, cursive", label: "Cedarville Cursive" },
      { id: "Zeyada, cursive", label: "Zeyada" },
      { id: "Nothing You Could Do, cursive", label: "Nothing You Could Do" },
      { id: "Over the Rainbow, cursive", label: "Over the Rainbow" },
      { id: "Gloria Hallelujah, cursive", label: "Gloria Hallelujah" },
      { id: "Rock Salt, cursive", label: "Rock Salt" },
      { id: "Mansalva, cursive", label: "Mansalva" },
      { id: "Playwrite BR, cursive", label: "Playwrite BR" },
      { id: "Patrick Hand, cursive", label: "Patrick Hand" },
      { id: "Kalam, cursive", label: "Kalam" },
    ],
  },
  {
    label: "Gala",
    fonts: [
      { id: "Monsieur La Doulaise, cursive", label: "Monsieur La Doulaise" },
      { id: "Mrs Saint Delafield, cursive", label: "Mrs Saint Delafield" },
      { id: "Ballet, cursive", label: "Ballet" },
      { id: "Love Light, cursive", label: "Love Light" },
      { id: "Imperial Script, cursive", label: "Imperial Script" },
      { id: "WindSong, cursive", label: "WindSong" },
      { id: "Fleur De Leah, cursive", label: "Fleur De Leah" },
    ],
  },
  {
    label: "Com personalidade",
    fonts: [
      { id: "Special Elite, monospace", label: "Special Elite" },
      { id: "Cabin Sketch, sans-serif", label: "Cabin Sketch" },
      { id: "Fredericka the Great, serif", label: "Fredericka the Great" },
      { id: "Londrina Solid, sans-serif", label: "Londrina Solid" },
      { id: "Pirata One, serif", label: "Pirata One" },
      { id: "Meow Script, cursive", label: "Meow Script" },
      { id: "Emilys Candy, cursive", label: "Emilys Candy" },
      { id: "Cinzel Decorative, serif", label: "Cinzel Decorative" },
      { id: "Limelight, serif", label: "Limelight" },
      { id: "Cherry Bomb One, cursive", label: "Cherry Bomb One" },
      { id: "Butterfly Kids, cursive", label: "Butterfly Kids" },
      { id: "Jacquard 24, serif", label: "Jacquard 24" },
      { id: "Twinkle Star, cursive", label: "Twinkle Star" },
      { id: "Rubik Doodle Shadow, sans-serif", label: "Rubik Doodle Shadow" },
      { id: "Baloo 2, sans-serif", label: "Baloo 2" },
    ],
  },
  {
    label: "Sans",
    fonts: [
      { id: "Figtree, sans-serif", label: "Figtree" },
      { id: "Nunito, sans-serif", label: "Nunito" },
      { id: "Quicksand, sans-serif", label: "Quicksand" },
      { id: "Comfortaa, sans-serif", label: "Comfortaa" },
      { id: "Outfit, sans-serif", label: "Outfit" },
      { id: "DM Sans, sans-serif", label: "DM Sans" },
      { id: "Karla, sans-serif", label: "Karla" },
    ],
  },
];

export const EDITOR_FONTS = EDITOR_FONT_GROUPS.flatMap((g) => g.fonts);

export type Guide = { axis: "v" | "h"; pos: number };

/** Magnetic threshold in page % — near enough shows a guide and soft-snaps. */
export const SNAP_THRESHOLD = 1.15;

/**
 * Keep at least a sliver of the block on the page so it stays selectable,
 * but do not force a padded 0–92 box (that blocked free placement).
 */
export function clampBlockPosition(block: Pick<TextBlock, "w" | "h">, x: number, y: number) {
  const minVisible = 2;
  return {
    x: Math.min(100 - minVisible, Math.max(minVisible - block.w, x)),
    y: Math.min(100 - minVisible, Math.max(minVisible - block.h, y)),
  };
}

/** Linhas que servem de guia: centro e margens do papel, e as bordas e o centro dos outros elementos. */
function guideLines(others: Pick<TextBlock, "x" | "y" | "w" | "h">[], axis: "v" | "h") {
  const lines = [50, 4, 96];
  for (const o of others) {
    const [start, size] = axis === "v" ? [o.x, o.w] : [o.y, o.h];
    lines.push(start, start + size / 2, start + size);
  }
  return lines;
}

/** O encaixe mais próximo num eixo: qual linha, e onde o bloco começa quando encosta nela. */
function nearestLine(start: number, size: number, lines: number[], threshold: number) {
  let best: { pos: number; start: number; gap: number } | null = null;
  for (const pos of lines) {
    for (const offset of [size / 2, 0, size]) {
      const gap = Math.abs(start + offset - pos);
      if (gap < threshold && (!best || gap < best.gap - 1e-6)) best = { pos, start: pos - offset, gap };
    }
  }
  return best;
}

/**
 * Soft-snap while dragging: alignment guides appear near page center, margins
 * and other blocks, but the block can sit anywhere on (or slightly past) the page.
 * Com `pull: false` as linhas aparecem do mesmo jeito, só não puxam o elemento.
 */
export function snapBlock(
  block: Pick<TextBlock, "w" | "h">,
  others: Pick<TextBlock, "x" | "y" | "w" | "h">[],
  x: number,
  y: number,
  threshold = SNAP_THRESHOLD,
  pull = true,
  keepOnPage = true,
): { x: number; y: number; guides: Guide[] } {
  const v = nearestLine(x, block.w, guideLines(others, "v"), threshold);
  const h = nearestLine(y, block.h, guideLines(others, "h"), threshold);
  const guides: Guide[] = [];
  if (v) guides.push({ axis: "v", pos: v.pos });
  if (h) guides.push({ axis: "h", pos: h.pos });
  const at = { x: pull && v ? v.start : x, y: pull && h ? h.start : y };
  return { ...(keepOnPage ? clampBlockPosition(block, at.x, at.y) : at), guides };
}

/** Caixa que envolve o elemento girado (em % da folha): é ela que encosta nas guias. */
export function rotatedSize(block: Pick<TextBlock, "w" | "h">, rotate: number, pageRatio = 3 / 4) {
  const a = (rotate * Math.PI) / 180;
  const cos = Math.abs(Math.cos(a));
  const sin = Math.abs(Math.sin(a));
  return { w: block.w * cos + (block.h / pageRatio) * sin, h: block.w * pageRatio * sin + block.h * cos };
}

/**
 * Quebra das linhas depois de um gesto: o texto que já quebrava leva a quebra junto (multiplicada por `k`);
 * o de uma linha só continua livre, a menos que a margem passe a cortá-lo.
 */
export function wrapAfter(max: number, wrapped: boolean, k: number, w: number, x: number) {
  const round = (n: number) => Math.round(n * 100) / 100;
  if (wrapped) return round(max * k);
  return w + 0.5 > fitMaxWidth({ x }) ? round(w + 1) : undefined;
}

/** Menor e maior letra (na folha de referência) que um gesto alcança. */
export const TYPE_SIZE = { min: 8, max: 160 };

/**
 * Aumentar o texto como nos stories: a letra e a caixa crescem juntas, pelo mesmo fator.
 * `anchor` é o ponto que fica parado, de 0 a 1 dentro da caixa (0.5, 0.5 = centro).
 */
export function scaleText(
  block: Pick<TextBlock, "x" | "y" | "w" | "h" | "size">,
  factor: number,
  anchor: { x: number; y: number } = { x: 0.5, y: 0.5 },
) {
  const size = Math.round(Math.min(TYPE_SIZE.max, Math.max(TYPE_SIZE.min, block.size * factor)) * 10) / 10;
  const k = size / block.size;
  const w = block.w * k;
  const h = block.h * k;
  return { size, w, h, x: block.x + (block.w - w) * anchor.x, y: block.y + (block.h - h) * anchor.y };
}

/**
 * Escrevendo muito, o texto não sai da folha: primeiro a caixa sobe até a margem de cima; com a folha cheia,
 * a letra diminui um pouco, até um tamanho ainda confortável de ler. Devolve o que mudar, ou nada.
 */
export function keepTextOnPage(block: Pick<TextBlock, "y" | "h" | "size" | "rotate">): Partial<TextBlock> | null {
  const margin = 4;
  const bottom = 100 - margin;
  if (block.rotate || block.y + block.h <= bottom + 0.2) return null;
  if (block.y > margin) return { y: Math.round(Math.max(margin, bottom - block.h) * 100) / 100 };
  if (block.h <= bottom - margin || block.size <= COMFORTABLE_TYPE) return null;
  return { size: Math.max(COMFORTABLE_TYPE, Math.round(block.size * 0.96 * 10) / 10) };
}
/** Menor letra que o ajuste automático usa (cerca de 12 px na folha do celular). */
export const COMFORTABLE_TYPE = 14;

/** Giro com encaixe suave em 0°, 45°, 90°… */
export function snapRotation(deg: number, snap = true) {
  const near = Math.round(deg / 45) * 45;
  const d = snap && Math.abs(deg - near) < 4 ? near : deg;
  return Math.round(((((d + 180) % 360) + 360) % 360 - 180) * 10) / 10;
}

const CANVAS_KEEP_SELECTION =
  ".canva-box, .canva-page, .canva-add-page, .canva-handle, .canva-sheet-num, button, a, input, select, textarea, label, [contenteditable='true']";

/** Empty-canvas clicks clear selection; chrome / blocks / fields keep it. */
export function canvasBackgroundClick(
  target: EventTarget | { closest: (selector: string) => unknown } | null,
): boolean {
  if (!target || typeof (target as { closest?: unknown }).closest !== "function") return false;
  return !(target as { closest: (selector: string) => unknown }).closest(CANVAS_KEEP_SELECTION);
}

export function alignOnPage(
  block: TextBlock,
  where: "left" | "center" | "right" | "top" | "middle" | "bottom",
): Partial<TextBlock> {
  const pad = 4;
  if (where === "left") return { x: pad };
  if (where === "center") return { x: (100 - block.w) / 2 };
  if (where === "right") return { x: 100 - pad - block.w };
  if (where === "top") return { y: pad };
  if (where === "middle") return { y: (100 - block.h) / 2 };
  return { y: 100 - pad - block.h };
}

/** Largura de referência (px) do papel: o `size` dos textos é medido nela. */
export const PAGE_REF_WIDTH = 420;

/**
 * Tamanho da fonte relativo à largura do papel (unidade `cqw`), para a carta
 * ficar igual no editor, no zoom, na tela cheia, no celular e na carta entregue.
 * Cartas antigas guardam `size` em px de um papel de ~420px, então continuam
 * com o mesmo tamanho no desktop e só escalam junto com o papel.
 */
export function blockFontSize(size: number) {
  const n = Number.isFinite(size) && size > 0 ? size : 22;
  return `${Math.round((n / PAGE_REF_WIDTH) * 100 * 1000) / 1000}cqw`;
}

export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export type BlockBox = { x: number; y: number; w: number; h: number; rotate: number };

/**
 * Redimensiona pelo puxador escolhido, mesmo com o bloco girado: o lado (ou
 * canto) oposto fica parado. Deltas em px da tela; resultado em % do papel.
 */
export function resizeBox(
  start: BlockBox,
  handle: ResizeHandle,
  dxPx: number,
  dyPx: number,
  pageW: number,
  pageH: number,
  opts: { keepRatio?: boolean; minPct?: number } = {},
): BlockBox {
  if (pageW <= 0 || pageH <= 0) return start;
  const rad = ((start.rotate || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // Delta do ponteiro no eixo do próprio bloco.
  const lx = dxPx * cos + dyPx * sin;
  const ly = -dxPx * sin + dyPx * cos;
  const ex = handle.includes("e") ? 1 : handle.includes("w") ? -1 : 0;
  const ey = handle.includes("s") ? 1 : handle.includes("n") ? -1 : 0;
  const minPx = Math.max(6, (pageW * (opts.minPct ?? 4)) / 100);
  const w0 = (start.w / 100) * pageW;
  const h0 = (start.h / 100) * pageH;
  let w1 = Math.max(minPx, w0 + ex * lx);
  let h1 = Math.max(minPx, h0 + ey * ly);
  if (opts.keepRatio && ex !== 0 && ey !== 0 && w0 > 0 && h0 > 0) {
    const scale = Math.max(w1 / w0, h1 / h0, minPx / Math.min(w0, h0));
    w1 = w0 * scale;
    h1 = h0 * scale;
  }
  const dw = w1 - w0;
  const dh = h1 - h0;
  // O centro anda metade do crescimento, para o lado do puxador.
  const sx = (ex * dw) / 2;
  const sy = (ey * dh) / 2;
  const cx = (start.x / 100) * pageW + w0 / 2 + sx * cos - sy * sin;
  const cy = (start.y / 100) * pageH + h0 / 2 + sx * sin + sy * cos;
  return {
    x: ((cx - w1 / 2) / pageW) * 100,
    y: ((cy - h1 / 2) / pageH) * 100,
    w: (w1 / pageW) * 100,
    h: (h1 / pageH) * 100,
    rotate: start.rotate || 0,
  };
}

/**
 * Ângulo do bloco a partir do ponteiro (o puxador de giro fica em cima).
 * `step` trava em degraus (Shift = 15°); `snap` só puxa de leve para 0/45/90…
 */
export function rotationFromPointer(
  cx: number,
  cy: number,
  px: number,
  py: number,
  opts: { step?: number; snap?: boolean } = {},
) {
  let deg = (Math.atan2(py - cy, px - cx) * 180) / Math.PI + 90;
  if (opts.step && opts.step > 0) deg = Math.round(deg / opts.step) * opts.step;
  else if (opts.snap) {
    const near = Math.round(deg / 45) * 45;
    if (Math.abs(deg - near) < 3) deg = near;
  }
  deg = ((((deg + 180) % 360) + 360) % 360) - 180;
  return Math.round(deg * 10) / 10;
}

/** Ordem no array = camada na página (o último fica por cima). */
export function reorderBlock(blocks: TextBlock[], id: string, where: "front" | "back"): TextBlock[] {
  const target = blocks.find((b) => b.id === id);
  if (!target) return blocks;
  const rest = blocks.filter((b) => b.id !== id);
  return where === "front" ? [...rest, target] : [target, ...rest];
}

export function duplicateBlock(block: TextBlock): TextBlock {
  const offset = 4;
  return {
    ...block,
    id: crypto.randomUUID().slice(0, 8),
    x: Math.min(100 - 2, block.x + offset),
    y: Math.min(100 - 2, block.y + offset),
  };
}
