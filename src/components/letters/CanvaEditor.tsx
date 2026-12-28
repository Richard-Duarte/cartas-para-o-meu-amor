"use client";

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import {
  ALargeSmall,
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignHorizontalJustifyEnd,
  AlignHorizontalJustifyStart,
  AlignJustify,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyStart,
  Bold,
  Check,
  ChevronLeft,
  Copy,
  FlipHorizontal2,
  ImagePlus,
  Images,
  Italic,
  LayoutTemplate,
  Magnet,
  Maximize2,
  Mic,
  Minimize2,
  Move,
  PanelBottomClose,
  PanelBottomOpen,
  Plus,
  RotateCcw,
  RotateCw,
  Sticker,
  Trash2,
  Type,
  Underline,
  Undo2,
  X,
} from "lucide-react";
import { DESIGNS, getDesign, inTheme, PAPER_THEMES, type PaperTheme } from "@/lib/designs";
import { ensureLetterFonts } from "@/lib/letter-fonts";
import { formatBrl } from "@/lib/cart";
import {
  EDITOR_FONT_GROUPS,
  alignOnPage,
  blockFontSize,
  bodyBlock,
  canvasBackgroundClick,
  carrosselBlock,
  clampBlockPosition,
  duplicateBlock,
  fitMaxWidth,
  keepTextOnPage,
  headingBlock,
  isLive,
  isText,
  newPage,
  pagesPlainText,
  reorderBlock,
  resizeBox,
  TYPE_SIZE,
  scaleText,
  lugarLivre,
  rotatedSize,
  snapRotation,
  wrapAfter,
  snapBlock,
  stickerBlock,
  subheadingBlock,
  vozBlock,
  type BlockBox,
  type Guide,
  type LetterPage,
  type ResizeHandle,
  type TextBlock,
} from "@/lib/pages";
import { STICKER_GROUPS, STICKERS } from "@/lib/stickers";
import { cn } from "@/lib/utils";
import { MeasuredBar } from "@/components/ui/MeasuredBar";
import { toque } from "@/lib/toque";
import { getLayout } from "@/components/carrossel/layouts";
import { BlocoVivo } from "@/components/midia/BlocoVivo";
import { FotoDaCarta } from "@/components/midia/FotoDaCarta";
import { LIMITES, srcDaFoto } from "@/lib/midia";
import { prepararFoto } from "@/lib/midia-local";
import "./editor-midia.css";

const GravadorVoz = lazy(() => import("@/components/voz/GravadorVoz"));
const CarrosselEstudio = lazy(() => import("@/components/carrossel/CarrosselEstudio"));

type Panel = "design" | "text" | "stickers" | "photos" | "font" | "size";

/** O seletor de papel abre sozinho só na primeira carta; depois fica no botão "Papel". */
const PICKER_SEEN_KEY = "cartas-papel-visto";
const MOBILE_EDITOR = "(max-width: 860px)";

function isMobileEditor() {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_EDITOR).matches;
}

function pickerSeen() {
  try {
    return window.localStorage.getItem(PICKER_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markPickerSeen() {
  try {
    window.localStorage.setItem(PICKER_SEEN_KEY, "1");
  } catch {
    /* modo privado: abre de novo na próxima, sem problema */
  }
}

type FsDocument = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => void;
};
type FsElement = HTMLElement & { webkitRequestFullscreen?: () => void };

function fullscreenElement() {
  const doc = document as FsDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

/** Tela cheia de verdade quando o navegador deixa; no iPhone fica o overlay em CSS. */
function requestNativeFullscreen() {
  const root = document.documentElement as FsElement;
  try {
    if (typeof root.requestFullscreen === "function") {
      void root.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
    } else if (typeof root.webkitRequestFullscreen === "function") {
      root.webkitRequestFullscreen();
    }
  } catch {
    /* sem API (ou bloqueado no iframe): o overlay em CSS continua valendo */
  }
}

function exitNativeFullscreen() {
  const doc = document as FsDocument;
  try {
    if (doc.fullscreenElement && typeof doc.exitFullscreen === "function") {
      void doc.exitFullscreen().catch(() => {});
    } else if (doc.webkitFullscreenElement && typeof doc.webkitExitFullscreen === "function") {
      doc.webkitExitFullscreen();
    }
  } catch {
    /* já saiu */
  }
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return Boolean(target.closest("input, textarea, select, [contenteditable='true']"));
}

function usePresence(open: boolean, ms = 340) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!open) {
      setShown(false);
      const timer = window.setTimeout(() => setMounted(false), ms);
      return () => window.clearTimeout(timer);
    }
    setMounted(true);
    return undefined;
  }, [open, ms]);
  useEffect(() => {
    if (!mounted || !open) return;
    const frame = window.requestAnimationFrame(() => setShown(true));
    return () => window.cancelAnimationFrame(frame);
  }, [mounted, open]);
  return { mounted, shown };
}

/**
 * No celular o editor se comporta como um app: preso à parte visível da tela, a página atrás não rola.
 * Com o teclado aberto, a "câmera" aproxima o texto que está sendo escrito e o resto da folha apaga um pouco;
 * ao fechar o teclado, a vista volta para a folha inteira. A carta em si nunca muda de tamanho.
 * Vale para os dois jeitos de abrir o teclado: Safari (a página fica por baixo) e Chrome (a página encolhe).
 */
function useAppScreen(typing: boolean, onKeyboardHidden: () => void) {
  const [keyboard, setKeyboard] = useState(false);
  const typingRef = useRef(typing);
  typingRef.current = typing;
  const hiddenRef = useRef(onKeyboardHidden);
  hiddenRef.current = onKeyboardHidden;
  const syncRef = useRef<() => void>(() => {});

  useEffect(() => {
    const html = document.documentElement;
    const mq = window.matchMedia(MOBILE_EDITOR);
    const vv = window.visualViewport;
    let full = 0;
    let width = 0;
    let frame = 0;
    let open = false;
    const cam: { page: HTMLElement | null; box: HTMLElement | null; s: number; y: number } = { page: null, box: null, s: 1, y: 0 };

    // O iPhone aproxima a página sozinho quando a letra do campo é pequena; aqui quem aproxima é a câmera.
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    const metaBefore = meta?.content;
    if (meta && metaBefore && mq.matches && /iP(hone|ad|od)/.test(navigator.userAgent) && !/maximum-scale/.test(metaBefore)) {
      meta.content = `${metaBefore}, maximum-scale=1`;
    }

    const release = () => {
      const page = cam.page;
      cam.page = cam.box = null;
      if (!page) return;
      page.style.transform = "";
      window.setTimeout(() => {
        if (cam.page === page) return;
        page.style.transition = "";
        page.style.transformOrigin = "";
      }, 460);
    };

    /** Linha do cursor dentro da caixa, em medidas da folha (sem a aproximação). */
    const caretLine = (box: HTMLElement) => {
      const sel = window.getSelection();
      if (!sel?.rangeCount || !sel.anchorNode || !box.contains(sel.anchorNode)) return null;
      const range = sel.getRangeAt(0).cloneRange();
      range.collapse(false);
      let rect: DOMRect | undefined = range.getClientRects()[0];
      if (!rect) {
        const node = sel.anchorNode;
        const at = node instanceof Element ? (node.childNodes[sel.anchorOffset] ?? node.lastChild ?? node) : node.parentElement;
        if (at instanceof Element) rect = at.getBoundingClientRect();
      }
      if (!rect) return null;
      const outer = box.getBoundingClientRect();
      const k = outer.height / box.offsetHeight || 1;
      return { top: (rect.top - outer.top) / k, bottom: (rect.bottom - outer.top) / k };
    };

    const focusText = () => {
      const box = document.querySelector<HTMLElement>(".canva-box.is-editing");
      const page = box?.closest<HTMLElement>(".canva-page") ?? null;
      const area = page?.closest<HTMLElement>(".canva-workspace, .canva-full-scroll") ?? null;
      if (!open || !box || !page || !area) return release();
      // Enquanto a pessoa puxa uma alça, a vista fica parada.
      if (gestureOn) return;
      if (cam.page && cam.page !== page) release();
      const view = area.getBoundingClientRect();
      const bar = area.closest(".canva, .canva-full")?.querySelector(".canva-context")?.getBoundingClientRect();
      const seenTop = vv?.offsetTop ?? 0;
      const top = Math.max(view.top, seenTop) + 12;
      let bottom = Math.min(view.bottom, seenTop + (vv?.height ?? window.innerHeight));
      if (bar?.height && bar.top < bottom) bottom = bar.top;
      bottom -= 12;
      const left = view.left + 46;
      const right = view.right - 16;
      const w = right - left;
      const h = Math.max(40, bottom - top);
      let px = 0;
      let py = 0;
      for (let n: HTMLElement | null = page; n && n !== area; n = n.offsetParent as HTMLElement | null) {
        px += n.offsetLeft;
        py += n.offsetTop;
      }
      px += view.left - area.scrollLeft;
      py += view.top - area.scrollTop;
      // Largura da linha inteira (não a do que já foi digitado): a aproximação não muda a cada letra.
      const max = window.getComputedStyle(box).maxWidth;
      const line = max.endsWith("%") ? Math.max(box.offsetWidth, (parseFloat(max) / 100) * page.clientWidth) : box.offsetWidth;
      const fresh = cam.box !== box;
      if (fresh) cam.s = Math.min(1.9, Math.max(0.6, w / Math.max(40, line)));
      const s = cam.s;
      const tall = box.offsetHeight * s;
      const startY = top - py - s * box.offsetTop;
      let y: number;
      // Cabendo, sobra lugar para as alças de mover e girar embaixo do texto.
      if (tall <= h) y = startY + Math.max(0, h - tall - 52) / 2;
      else {
        const caret = caretLine(box);
        const lineTop = (caret?.top ?? box.offsetHeight) * s;
        const lineBottom = (caret?.bottom ?? box.offsetHeight) * s;
        const at = fresh ? NaN : cam.y - startY;
        // Só anda quando o cursor vai sair da parte confortável da tela.
        y = at + lineTop >= h * 0.1 && at + lineBottom <= h * 0.9 ? cam.y : startY + h * 0.55 - lineTop;
        y = Math.min(startY, Math.max(startY + h - tall, y));
      }
      const x = left + (w - line * s) / 2 - px - s * box.offsetLeft;
      cam.page = page;
      cam.box = box;
      cam.y = y;
      page.style.transformOrigin = "0 0";
      page.style.transition = "transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)";
      page.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
    };

    const sync = () => {
      frame = 0;
      if (!mq.matches) {
        html.classList.remove("editor-app", "tem-teclado");
        if (open) setKeyboard((open = false));
        release();
        return;
      }
      html.classList.add("editor-app");
      const h = vv?.height ?? window.innerHeight;
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        full = 0;
      }
      const focused = document.activeElement as HTMLElement | null;
      const onField = Boolean(focused?.matches?.("input:not([type=range]):not([type=file]), textarea, [contenteditable='true']"));
      const was = open;
      full = typingRef.current || onField ? Math.max(full, h) : h;
      open = (typingRef.current || onField) && full - h > 120;
      html.classList.toggle("tem-teclado", open);
      html.style.setProperty("--tela-topo", `${Math.round(vv?.offsetTop ?? 0)}px`);
      html.style.setProperty("--tela-alto", `${Math.round(h)}px`);
      html.style.setProperty("--tela-cheia", `${Math.round(full)}px`);
      if (was !== open) {
        setKeyboard(open);
        // Fechou o teclado (pelo botão do próprio teclado também): sai do modo digitar.
        if (was && typingRef.current) hiddenRef.current();
      }
      if (!open && window.scrollY) window.scrollTo({ top: 0, behavior: "instant" });
      // Um quadro depois: as barras já estão no lugar certo.
      window.requestAnimationFrame(focusText);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(sync);
    };
    syncRef.current = schedule;
    // O iPhone avisa que o teclado abriu ou fechou só depois da animação dele.
    const late = () => {
      schedule();
      window.setTimeout(schedule, 140);
      window.setTimeout(schedule, 440);
    };
    const onCaret = () => {
      if (open && typingRef.current) schedule();
    };
    sync();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", late);
    document.addEventListener("focusin", late);
    document.addEventListener("focusout", late);
    document.addEventListener("input", onCaret);
    document.addEventListener("selectionchange", onCaret);
    window.addEventListener("canva-camera", schedule);
    mq.addEventListener("change", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", late);
      document.removeEventListener("focusin", late);
      document.removeEventListener("focusout", late);
      document.removeEventListener("input", onCaret);
      document.removeEventListener("selectionchange", onCaret);
      window.removeEventListener("canva-camera", schedule);
      mq.removeEventListener("change", schedule);
      syncRef.current = () => {};
      release();
      if (meta && metaBefore) meta.content = metaBefore;
      html.classList.remove("editor-app", "tem-teclado");
      for (const v of ["--tela-topo", "--tela-alto", "--tela-cheia"]) html.style.removeProperty(v);
    };
  }, []);

  useEffect(() => {
    syncRef.current();
  }, [typing]);

  return keyboard;
}

type Props = {
  designId: string;
  onDesignId: (id: string) => void;
  pages: LetterPage[];
  onChange: (pages: LetterPage[]) => void;
  fromName: string;
  toName: string;
  onFromName: (v: string) => void;
  onToName: (v: string) => void;
  onContinue: () => void;
  canContinue: boolean;
  /** Volta para o passo anterior (barra compacta do celular). */
  onBack?: () => void;
  /** Ex.: "Passo 2 de 5". */
  stepLabel?: string;
  /** Abre direto na escolha do papel (ex.: "Ajustar" no carrinho). */
  openPapers?: boolean;
  /** Avisado quando o seletor abriu por pedido explícito ("Escolher o papel"). */
  onPapersOpened?: () => void;
};

export function CanvaEditor({
  designId,
  onDesignId,
  pages,
  onChange,
  fromName,
  toName,
  onFromName,
  onToName,
  onContinue,
  canContinue,
  onBack,
  stepLabel,
  openPapers = false,
  onPapersOpened,
}: Props) {
  const design = getDesign(designId);
  const [panel, setPanel] = useState<Panel | null>("design");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [stickerPop, setStickerPop] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [fullW, setFullW] = useState<number | null>(null);
  const [snapOn, setSnapOn] = useState(true);
  const nativeFs = useRef(false);
  const fullScroll = useRef<HTMLDivElement>(null);
  const fullSheetRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const designSheet = usePresence(pickerOpen);
  const stickerSheet = usePresence(stickerPop);
  const fullSheet = usePresence(previewOpen);
  const [pageI, setPageI] = useState(0);
  const [active, setActive] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  /** Página esperando confirmação para ser apagada (índice) ou nenhuma. */
  const [confirmPage, setConfirmPage] = useState<number | null>(null);
  const [zoom, setZoom] = useState(100);
  const zoomRef = useRef(100);
  zoomRef.current = zoom;
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState<PaperTheme>("todos");
  const [stickerQ, setStickerQ] = useState("");
  const [stickerGroup, setStickerGroup] = useState<(typeof STICKER_GROUPS)[number]["id"] | "todos">("todos");
  const uploadRef = useRef<HTMLInputElement>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const history = useRef<LetterPage[][]>([]);
  const root = useRef<HTMLDivElement>(null);
  const keyboard = useAppScreen(editing, () => {
    const focused = document.activeElement as HTMLElement | null;
    if (focused?.isContentEditable) focused.blur();
    setEditing(false);
  });
  const workspace = useRef<HTMLDivElement>(null);
  const sheetRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const page = pages[pageI] ?? pages[0];
  const selected = page?.blocks.find((b) => b.id === active);
  const floatTools = panel === "text" || panel === "photos" || panel === "font" || panel === "size";
  /** Gravador e estúdio do carrossel: `id` = trocar o que já está na folha; sem id = novo. */
  const [voz, setVoz] = useState<{ id?: string } | null>(null);
  const [carrossel, setCarrossel] = useState<{ id?: string } | null>(null);
  const [aviso, setAviso] = useState("");
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(""), 3200);
    return () => window.clearTimeout(t);
  }, [aviso]);

  // Tela cheia: trava o scroll da página por trás (inclusive no iOS, que ignora
  // overflow no body) e devolve tudo como estava ao sair.
  useEffect(() => {
    if (!previewOpen) return;
    const body = document.body;
    const html = document.documentElement;
    const scrollY = window.scrollY;
    const prev = {
      bodyOverflow: body.style.overflow,
      htmlOverflow: html.style.overflow,
      position: body.style.position,
      top: body.style.top,
      width: body.style.width,
    };
    body.classList.add("canva-full-open");
    html.classList.add("canva-full-open");
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.width = "100%";
    return () => {
      body.classList.remove("canva-full-open");
      html.classList.remove("canva-full-open");
      body.style.overflow = prev.bodyOverflow;
      html.style.overflow = prev.htmlOverflow;
      body.style.position = prev.position;
      body.style.top = prev.top;
      body.style.width = prev.width;
      window.scrollTo(0, scrollY);
    };
  }, [previewOpen]);

  // Sincroniza com a tela cheia do navegador: ESC (ou o gesto do sistema)
  // sai do modo nativo e fecha o overlay junto, sem deixar estado preso.
  useEffect(() => {
    const onChange = () => {
      if (fullscreenElement()) {
        nativeFs.current = true;
        return;
      }
      if (!nativeFs.current) return;
      nativeFs.current = false;
      setPreviewOpen(false);
      setEditing(false);
      setGuides([]);
    };
    document.addEventListener("fullscreenchange", onChange);
    document.addEventListener("webkitfullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      document.removeEventListener("webkitfullscreenchange", onChange);
      if (nativeFs.current && fullscreenElement()) exitNativeFullscreen();
      nativeFs.current = false;
    };
  }, []);

  // A folha da tela cheia ocupa o maior tamanho que cabe (largura e altura), em 3:4.
  useEffect(() => {
    if (!fullSheet.mounted) return;
    const el = fullScroll.current;
    if (!el) return;
    const measure = () => {
      const styles = window.getComputedStyle(el);
      const padX = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
      const padY = parseFloat(styles.paddingTop) + parseFloat(styles.paddingBottom);
      const availW = el.clientWidth - padX;
      const availH = el.clientHeight - padY;
      const next = Math.floor(Math.max(180, Math.min(availW, availH * 0.75, 860)));
      setFullW((prev) => (prev === next ? prev : next));
    };
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [fullSheet.mounted, dockOpen]);

  // Ao abrir a tela cheia, começa na página que estava aberta no editor.
  useEffect(() => {
    if (!fullSheet.mounted) return;
    const id = pages[pageI]?.id;
    const frame = window.requestAnimationFrame(() => {
      if (id) fullSheetRefs.current[id]?.scrollIntoView({ block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
    // Só na abertura: trocar de página dentro da tela cheia não deve rolar de volta.
  }, [fullSheet.mounted]);

  const light = design.ink === "light";
  const ink = inkOf(design);

  function openFull() {
    setEditing(false);
    setGuides([]);
    // Abre limpo: só a folha. As ferramentas ficam a um toque.
    setDockOpen(false);
    setPanel((current) => current ?? "design");
    setPreviewOpen(true);
    // Precisa ser dentro do clique (gesto do usuário) para o navegador aceitar.
    if (!fullscreenElement()) requestNativeFullscreen();
  }

  function closeFull() {
    setPreviewOpen(false);
    setEditing(false);
    setGuides([]);
    if (nativeFs.current || fullscreenElement()) {
      nativeFs.current = false;
      exitNativeFullscreen();
    }
    const id = pages[pageI]?.id;
    window.setTimeout(() => {
      if (id) sheetRefs.current[id]?.scrollIntoView({ block: "center" });
    }, 60);
  }

  function commit(nextPages: LetterPage[], record = true) {
    if (record) history.current = [...history.current.slice(-29), pages];
    onChange(nextPages);
  }

  function patchPageAt(index: number, next: LetterPage, record = true) {
    commit(
      pages.map((p, i) => (i === index ? next : p)),
      record,
    );
  }

  function patchBlock(id: string, partial: Partial<TextBlock>, index = pageI, record = true) {
    const target = pages[index];
    if (!target) return;
    patchPageAt(
      index,
      {
        ...target,
        blocks: target.blocks.map((b) => (b.id === id ? { ...b, ...partial } : b)),
      },
      record,
    );
  }

  function removeBlock(id: string, index: number) {
    const target = pages[index];
    if (!target) return;
    patchPageAt(index, { ...target, blocks: target.blocks.filter((b) => b.id !== id) });
    setActive(null);
    setEditing(false);
  }

  function removeSelected() {
    if (active) removeBlock(active, pageI);
  }

  function duplicateSelected() {
    if (!page || !selected) return;
    const copy = duplicateBlock(selected);
    patchPageAt(pageI, { ...page, blocks: [...page.blocks, copy] });
    setActive(copy.id);
    setEditing(false);
  }

  function layerSelected(where: "front" | "back") {
    if (!page || !selected) return;
    patchPageAt(pageI, { ...page, blocks: reorderBlock(page.blocks, selected.id, where) });
  }

  function applyType(partial: Partial<TextBlock>) {
    if (selected && isText(selected)) {
      patchBlock(selected.id, partial);
      return;
    }
    if (partial.fontFamily == null && partial.color == null) return;
    const target = pages[pageI];
    if (!target) return;
    patchPageAt(pageI, {
      ...target,
      blocks: target.blocks.map((b) =>
        !isText(b)
          ? b
          : {
              ...b,
              ...(partial.fontFamily != null ? { fontFamily: partial.fontFamily } : {}),
              ...(partial.color != null ? { color: partial.color } : {}),
            },
      ),
    });
  }

  function closeStickers() {
    setStickerPop(false);
    setPanel((current) => (current === "stickers" ? null : current));
  }

  function placeSticker(src: string) {
    addBlock(stickerBlock(src));
    closeStickers();
  }

  function addBlock(novo: TextBlock) {
    const target = pages[pageI] ?? pages[0];
    if (!target) return;
    // Foto, adesivo, voz e carrossel procuram um lugar livre: nada nasce em cima do texto.
    const block = isText(novo) ? novo : { ...novo, ...lugarLivre(novo, target.blocks) };
    patchPageAt(pageI, { ...target, blocks: [...target.blocks, block] });
    setActive(block.id);
    setEditing(isText(block));
    // No celular a folha de ferramentas fecha para o elemento novo aparecer inteiro.
    if (!previewOpen && isMobileEditor()) setPanel((current) => (current === "text" || current === "photos" ? null : current));
  }

  /** Dois toques (ou "Editar" na barra): texto abre o teclado; carrossel e recado abrem a própria tela. */
  function openBlock(block: TextBlock, index: number) {
    if (block.kind === "sticker") return;
    setPageI(index);
    setActive(block.id);
    if (block.kind === "carrossel") setCarrossel({ id: block.id });
    else if (block.kind === "voz") setVoz({ id: block.id });
    else setEditing(true);
  }

  function newVoice() {
    const n = pages.reduce((sum, p) => sum + p.blocks.filter((b) => b.kind === "voz").length, 0);
    if (n >= LIMITES.vozes) setAviso(`Cabem até ${LIMITES.vozes} recados de voz na carta.`);
    else {
      if (isMobileEditor()) setPanel(null);
      setVoz({});
    }
  }

  /** Apaga a página (fica no desfazer). A última página nunca sai. */
  function deletePage(index: number) {
    if (pages.length <= 1 || !pages[index]) return;
    const next = pages.filter((_, i) => i !== index);
    commit(next);
    const to = index > 0 ? index - 1 : 0;
    setPageI(to);
    setActive(null);
    setEditing(false);
    setGuides([]);
    setConfirmPage(null);
    const id = next[to]?.id;
    window.setTimeout(() => {
      if (id) (previewOpen ? fullSheetRefs : sheetRefs).current[id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 60);
  }

  /** Página com conteúdo pede confirmação; página vazia sai direto. */
  function askDeletePage(index: number) {
    const target = pages[index];
    if (!target || pages.length <= 1) return;
    const hasContent = target.blocks.some((b) => !isText(b) || Boolean(b.src) || b.text.trim().length > 0);
    if (hasContent) setConfirmPage(index);
    else deletePage(index);
  }

  function addPageAfter(index: number) {
    const p = newPage();
    const next = [...pages.slice(0, index + 1), p, ...pages.slice(index + 1)];
    commit(next);
    setPageI(index + 1);
    setActive(null);
    window.setTimeout(() => {
      sheetRefs.current[p.id]?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  function undo() {
    const prev = history.current.pop();
    if (prev) onChange(prev);
  }

  // Texto que passou do fim da folha ou entrou por cima de uma foto ou de um recado: avisa e oferece outra página.
  const [cheias, setCheias] = useState<Record<string, { bloco: string; ate: number; passou: boolean }>>({});
  const confereFolhas = useCallback(() => {
    const novas: Record<string, { bloco: string; ate: number; passou: boolean }> = {};
    for (const p of pages) {
      const folha = sheetRefs.current[p.id]?.querySelector<HTMLElement>(".canva-page");
      if (!folha?.clientHeight) continue;
      for (const b of p.blocks) {
        const el = isText(b) && !b.rotate && b.text.trim() ? folha.querySelector<HTMLElement>(`[data-bloco="${b.id}"]`) : null;
        if (!el) continue;
        const fim = b.y + (el.offsetHeight / folha.clientHeight) * 100;
        const largura = (el.offsetWidth / folha.clientWidth) * 100;
        const objeto = p.blocks
          .filter((o) => (isLive(o) || (o.src ?? "").includes("midia")) && o.y > b.y + 6 && o.y < fim - 3 && o.x < b.x + largura - 4 && o.x + o.w > b.x + 4)
          .sort((m, n) => m.y - n.y)[0];
        const passou = fim > 101;
        if (passou || objeto) {
          novas[p.id] = { bloco: b.id, ate: Math.min(94, objeto ? objeto.y - 1 : 94), passou };
          break;
        }
      }
    }
    setCheias((antes) => (JSON.stringify(antes) === JSON.stringify(novas) ? antes : novas));
    return novas;
  }, [pages]);
  useEffect(() => {
    const t = window.setTimeout(confereFolhas, 350);
    return () => window.clearTimeout(t);
  }, [confereFolhas]);

  /** Corta o texto no fim de uma palavra e leva o resto para uma ou mais páginas novas, com a mesma letra. */
  function passaAdiante(index: number) {
    const p = pages[index];
    const cheia = p && cheias[p.id];
    const b = p?.blocks.find((x) => x.id === cheia?.bloco);
    const folha = p && sheetRefs.current[p.id]?.querySelector<HTMLElement>(".canva-page");
    const caixa = b && folha?.querySelector<HTMLElement>(`[data-bloco="${b.id}"]`);
    const modelo = caixa?.querySelector<HTMLElement>(".canva-box-text");
    if (!p || !b || !cheia || !folha || !caixa || !modelo) return;
    const prova = modelo.cloneNode(false) as HTMLElement;
    prova.removeAttribute("contenteditable");
    prova.style.cssText += `;position:absolute;visibility:hidden;left:0;top:0;height:auto;min-height:0;width:${modelo.offsetWidth}px;white-space:pre-wrap`;
    folha.appendChild(prova);
    const cabe = (texto: string, alto: number) => {
      prova.textContent = texto;
      return (prova.offsetHeight / folha.clientHeight) * 100 <= alto;
    };
    const corta = (texto: string, alto: number) => {
      if (cabe(texto, alto)) return texto.length;
      let de = 0;
      let ate = texto.length;
      while (ate - de > 1) {
        const meio = (de + ate) >> 1;
        if (cabe(texto.slice(0, meio), alto)) de = meio;
        else ate = meio;
      }
      const espaco = Math.max(texto.lastIndexOf(" ", de), texto.lastIndexOf("\n", de));
      return espaco > 0 ? espaco : de;
    };
    let n = corta(b.text, cheia.ate - b.y);
    // Não cabe nem uma linha aqui (ou a caixa é que passa do fim): vai o texto inteiro.
    if (n < 24 || n >= b.text.length) n = 0;
    const novas: LetterPage[] = [];
    let resto = b.text.slice(n).trim();
    while (resto && novas.length < 30) {
      const k = Math.max(1, corta(resto, 84));
      novas.push({ ...newPage(), blocks: [{ ...b, id: crypto.randomUUID().slice(0, 8), y: 8, h: Math.min(b.h, 80), text: resto.slice(0, k).trimEnd() }] });
      resto = resto.slice(k).trim();
    }
    prova.remove();
    if (resto) setAviso("Esse texto é longo demais para uma carta só. Tire um pedaço.");
    if (!novas.length || resto) return;
    const primeira = { ...p, blocks: !n ? p.blocks.filter((x) => x.id !== b.id) : p.blocks.map((x) => (x.id === b.id ? { ...x, text: b.text.slice(0, n).trimEnd() } : x)) };
    setEditing(false);
    setActive(null);
    commit([...pages.slice(0, index), primeira, ...novas, ...pages.slice(index + 1)]);
    setAviso(novas.length > 1 ? `O resto foi para ${novas.length} páginas novas.` : "O resto foi para uma página nova.");
  }

  const avisoCheia = (p: LetterPage, i: number) =>
    cheias[p.id] ? (
      <div className="canva-cheia" role="status">
        <p>{cheias[p.id].passou ? "O texto passou do fim da folha." : "O texto está por cima do que você colou."}</p>
        <button type="button" onClick={() => passaAdiante(i)}>
          Passar o resto para outra página
        </button>
      </div>
    ) : null;

  function goPage(i: number) {
    setPageI(i);
    setActive(null);
    setEditing(false);
    const id = pages[i]?.id;
    if (id) sheetRefs.current[id]?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const startedWriting = useRef(false);

  /** Carta vazia: o primeiro texto já abre pronto para digitar (no computador, com o cursor nele). */
  function startWriting() {
    if (startedWriting.current) return;
    startedWriting.current = true;
    if (pagesPlainText(pages).length > 0) return;
    const first = pages[0]?.blocks.find(isText);
    if (!first || isMobileEditor()) return;
    setPageI(0);
    setActive(first.id);
    setEditing(true);
  }

  useEffect(() => {
    if (openPapers) {
      // Pedido explícito: abre sempre, ignorando "cartas-papel-visto".
      setPanel("design");
      if (isMobileEditor()) setPickerOpen(true);
      onPapersOpened?.();
      return;
    }
    if (isMobileEditor() && !pickerSeen()) {
      setPickerOpen(true);
      return;
    }
    startWriting();
    // Só na abertura do editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function closePicker() {
    markPickerSeen();
    setPickerOpen(false);
    startWriting();
  }

  function pickDesign(id: string) {
    onDesignId(id);
    if (isMobileEditor()) closePicker();
  }

  function openDesigns() {
    setPanel("design");
    if (isMobileEditor()) setPickerOpen(true);
  }

  function openStickers() {
    if (isMobileEditor()) {
      setStickerPop(true);
      return;
    }
    setPanel("stickers");
  }

  /**
   * Toque fora do bloco (papel vazio, margens, fundo) desmarca. Conta só toque de verdade:
   * se o dedo andou (rolagem) ou o navegador cancelou o ponteiro, nada muda. Arrastar,
   * redimensionar e girar começam no bloco e nem passam por aqui.
   */
  const outsideTap = useRef<{ x: number; y: number; id: number } | null>(null);
  function outsideDown(e: React.PointerEvent) {
    const first = outsideTap.current;
    // Pinça perto do elemento marcado, sem acertar nele: vale para ele, como nos stories.
    if (!e.isPrimary && e.pointerType === "touch" && first && !editing) {
      if (pinchSelected.current?.(first, { x: e.clientX, y: e.clientY, id: e.pointerId })) outsideTap.current = null;
      return;
    }
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    outsideTap.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  }
  function outsideUp(e: React.PointerEvent, isOutside: boolean) {
    const start = outsideTap.current;
    outsideTap.current = null;
    if (!start || start.id !== e.pointerId || !isOutside) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
    // Papel ainda sem nada escrito: tocar em qualquer ponto dele já é escrever.
    const folha = (e.target as HTMLElement).closest(".canva-page");
    const vazio = folha && !active ? pages[pageI]?.blocks.find((b) => isText(b) && !b.text.trim()) : undefined;
    if (vazio) {
      escreve(vazio.id);
      return;
    }
    clearSelection();
  }
  /** Abre o texto para digitar ainda dentro do toque: o iPhone só mostra o teclado assim. */
  function escreve(id: string) {
    flushSync(() => {
      setActive(id);
      setEditing(true);
    });
    // O mousedown que o navegador simula depois do toque tiraria o foco do texto recém-aberto.
    const segura = (e: Event) => e.preventDefault();
    document.addEventListener("mousedown", segura, { capture: true, once: true });
    window.setTimeout(() => document.removeEventListener("mousedown", segura, true), 500);
  }
  function outsideCancel() {
    outsideTap.current = null;
  }

  /** Abas da barra de baixo no celular: tocar de novo fecha a folha. */
  function togglePanel(next: Panel) {
    setPanel((current) => (current === next ? null : next));
  }

  function segue() {
    const passou = canContinue ? pages.findIndex((p) => confereFolhas()[p.id]?.passou) : -1;
    if (passou >= 0) {
      closeFull();
      setPageI(passou);
      window.setTimeout(() => sheetRefs.current[pages[passou].id]?.querySelector(".canva-cheia")?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
    } else if (canContinue) onContinue();
    else setAviso("Escreva pelo menos uma linha para continuar.");
  }

  function clearSelection() {
    // Fecha o teclado do iPhone: tira o foco do texto que estava sendo digitado.
    const focused = document.activeElement as HTMLElement | null;
    if (focused?.isContentEditable) focused.blur();
    setActive(null);
    setEditing(false);
    setGuides([]);
  }

  async function addPhotoSticker(file: File) {
    try {
      // PNG e WebP costumam ser recortes com fundo transparente: ficam como estão.
      const recorte = file.type === "image/png" || file.type === "image/webp";
      const foto = await prepararFoto(file, 1200, recorte);
      // Nasce na proporção da foto (a folha é 3:4), no meio da página.
      const w = Math.min(44, 44 * (foto.w / foto.h));
      const h = (w * 0.75 * foto.h) / foto.w;
      addBlock({ ...stickerBlock(srcDaFoto(foto.id)), w, h, x: 50 - w / 2, y: 50 - h / 2 });
      closeStickers();
    } catch (err) {
      setAviso(err instanceof Error ? err.message : "Não deu para abrir esta foto.");
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (editing) {
          // Sai do modo digitar, mas o bloco segue selecionado.
          setEditing(false);
          return;
        }
        if (active) {
          setActive(null);
          setGuides([]);
          return;
        }
        if (previewOpen) closeFull();
        return;
      }
      // Digitando (no texto da carta ou num campo): o navegador cuida do desfazer e das teclas.
      if (editing || isTypingTarget(e.target)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
        return;
      }
      if (!active || !page) return;
      if (e.key === "Backspace" || e.key === "Delete") {
        e.preventDefault();
        removeSelected();
        return;
      }
      const step = e.shiftKey ? 2 : 0.5;
      const delta =
        e.key === "ArrowLeft"
          ? { x: -step, y: 0 }
          : e.key === "ArrowRight"
            ? { x: step, y: 0 }
            : e.key === "ArrowUp"
              ? { x: 0, y: -step }
              : e.key === "ArrowDown"
                ? { x: 0, y: step }
                : null;
      const block = page.blocks.find((b) => b.id === active);
      // Texto marcado e a pessoa começou a digitar: a letra já entra nele.
      if (block && isText(block) && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey && e.key !== " ") {
        escreve(block.id);
        return;
      }
      if (delta && block) {
        e.preventDefault();
        patchBlock(block.id, clampBlockPosition(block, block.x + delta.x, block.y + delta.y));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    const el = workspace.current;
    if (!el) return;
    let startDist = 0;
    let startZoom = zoomRef.current;
    const dist = (touches: TouchList) => {
      if (touches.length < 2) return 0;
      const a = touches[0];
      const b = touches[1];
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    };
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return;
      startDist = dist(e.touches);
      startZoom = zoomRef.current;
    };
    const onMove = (e: TouchEvent) => {
      // Dedos num elemento: a folha não dá zoom nem rola junto.
      if (holding) {
        if (e.cancelable) e.preventDefault();
        startDist = 0;
        return;
      }
      if (e.touches.length !== 2 || startDist < 8) return;
      if (e.cancelable) e.preventDefault();
      const next = Math.round(Math.min(200, Math.max(50, startZoom * (dist(e.touches) / startDist))));
      setZoom(next);
    };
    const onGesture = (e: Event) => e.preventDefault();
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("gesturestart", onGesture);
    return () => {
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("gesturestart", onGesture);
    };
  }, []);

  useEffect(() => {
    const root = workspace.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!vis) return;
        const i = Number((vis.target as HTMLElement).dataset.page);
        if (!Number.isNaN(i)) setPageI(i);
      },
      { root, threshold: 0.55 },
    );
    Object.values(sheetRefs.current).forEach((n) => n && io.observe(n));
    return () => io.disconnect();
  }, [pages.length]);

  const filteredDesigns = DESIGNS.filter(
    (d) =>
      inTheme(d, theme) &&
      (!query ||
        d.name.toLowerCase().includes(query.toLowerCase()) ||
        d.tagline.toLowerCase().includes(query.toLowerCase())),
  );
  // As fontes da folha chegam quando são usadas; as do menu, quando ele abre.
  const fontsKey = [design.fontFamily, ...pages.flatMap((p) => p.blocks.map((b) => b.fontFamily ?? ""))].join("|");
  useEffect(() => {
    void ensureLetterFonts(fontsKey.split("|"));
  }, [fontsKey]);
  const themeChips = (
    <div className="canva-chips" role="group" aria-label="Filtrar papéis">
      {PAPER_THEMES.map((t) => (
        <button key={t.id} type="button" aria-pressed={theme === t.id} className={cn(theme === t.id && "is-on")} onClick={() => setTheme(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
  // Teclado aberto: a régua do tamanho e a barra de fonte, cor e alinhamento (na folha ou na tela cheia).
  const typingTools =
    keyboard && editing && selected && isText(selected) ? (
      <>
        <SizeSlider value={selected.size} onChange={(size, first) => patchBlock(selected.id, { size }, pageI, first)} />
        <MeasuredBar
          spaceVar="--canva-context-space"
          mode="height"
          className="canva-context"
          role="toolbar"
          aria-label="Formatar o texto"
        >
          <TypingBar
            block={selected}
            font={selected.fontFamily || design.fontFamily}
            color={selected.color || ink}
            onChange={applyType}
            onDone={clearSelection}
          />
        </MeasuredBar>
      </>
    ) : null;
  const photoChoices = (
    <div className="canva-fotos">
      <button type="button" onClick={() => uploadRef.current?.click()}>
        <ImagePlus size={22} />
        <b>Uma foto</b>
        <span>Da galeria para a folha.</span>
      </button>
      <button type="button" onClick={() => setCarrossel({})}>
        <Images size={22} />
        <b>Carrossel</b>
        <span>Várias fotos que trocam sozinhas.</span>
      </button>
    </div>
  );
  const noPapers = filteredDesigns.length ? null : <p className="canva-panel-note">Nenhum papel por aqui. Tente outro tema ou outra busca.</p>;
  const filteredStickers = STICKERS.filter((s) => {
    const g = stickerGroup === "todos" || s.group === stickerGroup;
    const q = !stickerQ || s.name.toLowerCase().includes(stickerQ.toLowerCase());
    return g && q;
  });

  return (
    <div ref={root} className={cn("canva", floatTools && "is-float-tools", selected && "has-selection", editing && "is-typing")}>
      {/* Sempre montado: o botão "Foto da galeria" funciona no painel, na folha do celular e na tela cheia. */}
      <input
        ref={uploadRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void addPhotoSticker(file);
          e.target.value = "";
        }}
      />
      <div className="canva-top">
        {onBack ? (
          <button type="button" className="canva-back" onClick={onBack} aria-label="Voltar para os nomes">
            <ChevronLeft size={20} />
            <span>Voltar</span>
          </button>
        ) : null}
        {stepLabel ? (
          <p className="canva-steplabel">
            <span>{stepLabel}</span>
            <strong>Escreva a carta</strong>
          </p>
        ) : null}
        <div className="canva-top-left">
          <button type="button" onClick={undo} className="canva-icon-btn" title="Desfazer" aria-label="Desfazer">
            <Undo2 size={16} />
          </button>
          <button type="button" onClick={openFull} className="canva-icon-btn canva-ampliar" aria-label="Ver a carta em tela cheia">
            <Maximize2 size={16} />
          </button>
          {selected ? (
            <SelectionActions
              block={selected}
              onRemove={removeSelected}
              onDuplicate={duplicateSelected}
              onLayer={layerSelected}
              onResetRotation={() => patchBlock(selected.id, { rotate: 0 })}
              onOpen={() => openBlock(selected, pageI)}
            />
          ) : null}
          <label className="canva-mini">
            De
            <input value={fromName} onChange={(e) => onFromName(e.target.value)} />
          </label>
          <label className="canva-mini">
            Para
            <input value={toName} onChange={(e) => onToName(e.target.value)} />
          </label>
        </div>
        <Toolbar
          block={selected}
          fallbackFont={design.fontFamily}
          fallbackColor={ink}
          disabled={!selected}
          fontAlways
          onChange={applyType}
          onAlignPage={(where) => selected && patchBlock(selected.id, alignOnPage(selected, where))}
        />
        <button type="button" className="canva-share" aria-disabled={!canContinue} onClick={segue}>
          Continuar
        </button>
      </div>

      <div className={cn("canva-body", !panel && "is-panel-closed")}>
        <nav className="canva-rail" aria-label="Ferramentas">
          <button type="button" className={cn(panel === "design" && "is-on")} onClick={openDesigns}>
            <LayoutTemplate size={18} />
            Design
          </button>
          <button type="button" className={cn(panel === "text" && "is-on")} onClick={() => setPanel("text")}>
            <Type size={18} />
            Texto
          </button>
          <button type="button" className={cn((panel === "stickers" || stickerPop) && "is-on")} onClick={openStickers}>
            <Sticker size={18} />
            Adesivos
          </button>
          <button type="button" className={cn(panel === "photos" && "is-on")} onClick={() => setPanel("photos")}>
            <Images size={18} />
            Fotos
          </button>
          <button type="button" className={cn(voz && "is-on")} onClick={newVoice}>
            <Mic size={18} />
            Voz
          </button>
          <button type="button" className={cn(panel === "font" && "is-on")} onClick={() => setPanel("font")}>
            <Type size={18} />
            Fonte
          </button>
          <button type="button" className={cn(panel === "size" && "is-on")} onClick={() => setPanel("size")}>
            <ALargeSmall size={18} />
            Tamanho
          </button>
        </nav>

        <aside className="canva-panel">
          <button type="button" className="canva-panel-close" onClick={() => setPanel(null)} aria-label="Fechar ferramentas">
            <X size={18} />
          </button>
          {panel === "design" ? (
            <>
              <p className="canva-panel-title">Papéis</p>
              <input
                className="canva-search"
                placeholder="Buscar papéis"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {themeChips}
              {noPapers}
              <div className="canva-thumbs">
                {filteredDesigns.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    className={cn("canva-thumb", d.id === designId && "is-on")}
                    onClick={() => pickDesign(d.id)}
                  >
                    <LetterThumb
                      src={d.src}
                      blocks={page?.blocks ?? []}
                      ink={inkOf(d)}
                      font={design.fontFamily}
                      fromName={fromName}
                      toName={toName}
                    />
                    <span>
                      {d.name}
                      <i>{d.paid ? formatBrl(d.priceBrl) : "Grátis"}</i>
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {panel === "text" ? (
            <>
              <p className="canva-panel-title">Texto</p>
              <p className="canva-panel-note">Fonte padrão deste papel: {design.fontFamily.split(",")[0]}</p>
              <p className="canva-panel-note">
                Arraste para qualquer lugar da folha. Os cantos aumentam a letra; as alças embaixo do texto movem e
                giram. Toque de novo (ou dois cliques) para escrever.
              </p>
              <button
                type="button"
                className="canva-add-type is-h"
                style={{ fontFamily: design.fontFamily }}
                onClick={() => addBlock(headingBlock())}
              >
                Adicionar um título
              </button>
              <button
                type="button"
                className="canva-add-type is-s"
                style={{ fontFamily: design.fontFamily }}
                onClick={() => addBlock(subheadingBlock())}
              >
                Adicionar um subtítulo
              </button>
              <button
                type="button"
                className="canva-add-type is-b"
                style={{ fontFamily: design.fontFamily }}
                onClick={() => addBlock(bodyBlock())}
              >
                Adicionar um pouco de texto
              </button>
              <button type="button" className="canva-font-link" onClick={() => setPanel("font")}>
                <Type size={16} />
                Trocar a letra da carta
              </button>
            </>
          ) : null}
          {panel === "photos" ? (
            <>
              <p className="canva-panel-title">Fotos</p>
              {photoChoices}
            </>
          ) : null}
          {panel === "stickers" ? (
            <>
              <p className="canva-panel-title">Adesivos</p>
              <button type="button" className="canva-upload" onClick={() => uploadRef.current?.click()}>
                <ImagePlus size={16} />
                Foto da galeria
              </button>
              <input
                className="canva-search"
                placeholder="Buscar adesivos"
                value={stickerQ}
                onChange={(e) => setStickerQ(e.target.value)}
              />
              <div className="canva-chips">
                <button
                  type="button"
                  className={cn(stickerGroup === "todos" && "is-on")}
                  onClick={() => setStickerGroup("todos")}
                >
                  Todos
                </button>
                {STICKER_GROUPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    className={cn(stickerGroup === g.id && "is-on")}
                    onClick={() => setStickerGroup(g.id)}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <div className="canva-stickers">
                {filteredStickers.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="canva-sticker"
                    title={s.name}
                    onClick={() => placeSticker(s.src)}
                  >
                    <img src={s.src} alt="" />
                    <span>{s.name}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          {panel === "font" || panel === "size" ? (
            <>
              <p className="canva-panel-title">{panel === "font" ? "Fonte" : "Tamanho"}</p>
              {panel === "font" ? (
                <p className="canva-panel-note">
                  {selected && isText(selected)
                    ? "A fonte troca no texto selecionado."
                    : "Sem texto selecionado, a fonte vale para a página."}
                </p>
              ) : null}
              <Toolbar
                block={selected}
                fallbackFont={design.fontFamily}
                fallbackColor={ink}
                disabled={!selected}
                fontAlways={panel === "font"}
                onChange={applyType}
                onAlignPage={(where) => selected && patchBlock(selected.id, alignOnPage(selected, where))}
              />
            </>
          ) : null}
        </aside>

        <div
          className="canva-workspace"
          ref={workspace}
          onPointerDown={(e) => {
            // Ferramentas dentro da área (ex.: "Nova página") só saem do modo digitar.
            if (!canvasBackgroundClick(e.target)) {
              setEditing(false);
              return;
            }
            outsideDown(e);
          }}
          onPointerUp={(e) => outsideUp(e, canvasBackgroundClick(e.target))}
          onPointerCancel={outsideCancel}
        >
          {pages.map((p, i) => (
            <div
              key={p.id}
              className={cn("canva-sheet", i === pageI && "is-current")}
              data-page={i}
              ref={(n) => {
                sheetRefs.current[p.id] = n;
              }}
            >
              <span className="canva-sheet-num">{i + 1}</span>
              <div
                className={cn("canva-page", light && "is-light")}
                style={{
                  backgroundImage: `url(${design.src})`,
                  fontFamily: design.fontFamily,
                  color: ink,
                  ["--canva-zoom" as string]: String(zoom / 100),
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setPageI(i);
                  // Toque no papel vazio (sem arrastar) desmarca tudo e fecha o teclado.
                  if ((e.target as HTMLElement).closest(".canva-box")) return;
                  outsideDown(e);
                }}
                onPointerUp={(e) => outsideUp(e, !(e.target as HTMLElement).closest(".canva-box"))}
                onPointerCancel={outsideCancel}
              >
                {p.blocks.map((b) => (
                  <CanvasItem
                    key={b.id}
                    block={b}
                    color={b.color || ink}
                    font={b.fontFamily || design.fontFamily}
                    active={active === b.id && i === pageI}
                    editing={!previewOpen && editing && active === b.id && i === pageI}
                    others={p.blocks.filter((x) => x.id !== b.id)}
                    snap={snapOn}
                    onSelect={() => {
                      setPageI(i);
                      setActive(b.id);
                      setEditing(false);
                    }}
                    onEdit={() => openBlock(b, i)}
                    onChange={(partial, record) => patchBlock(b.id, partial, i, record)}
                    onRemove={() => removeBlock(b.id, i)}
                    onGuides={setGuides}
                  />
                ))}
                {i === pageI && active ? <GuideBase /> : null}
                {i === pageI
                  ? guides.map((g, gi) => (
                      <i
                        key={`${g.axis}-${g.pos}-${gi}`}
                        className={cn("canva-guide is-acesa", g.axis === "v" ? "is-v" : "is-h")}
                        style={g.axis === "v" ? { left: `${g.pos}%` } : { top: `${g.pos}%` }}
                      />
                    ))
                  : null}
              </div>
              {avisoCheia(p, i)}
              <div className="canva-sheet-actions">
                <button type="button" className="canva-add-page" onClick={() => addPageAfter(i)}>
                  <Plus size={14} /> Nova página
                </button>
                {pages.length > 1 ? (
                  <button
                    type="button"
                    className="canva-del-page"
                    onClick={() => askDeletePage(i)}
                    aria-label={`Apagar página ${i + 1}`}
                  >
                    <Trash2 size={15} /> Apagar página
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>

        <aside className="canva-pager" aria-label="Páginas">
          {pages.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={cn(i === pageI && "is-on")}
              onClick={() => goPage(i)}
              style={{ backgroundImage: `url(${design.src})` }}
            >
              <span>{i + 1}</span>
            </button>
          ))}
          <button type="button" className="is-add" onClick={() => addPageAfter(pages.length - 1)} aria-label="Nova página">
            <Plus size={14} />
          </button>
          {pages.length > 1 ? (
            <button
              type="button"
              className="is-del"
              onClick={() => askDeletePage(pageI)}
              aria-label={`Apagar página ${pageI + 1}`}
              title="Apagar esta página"
            >
              <Trash2 size={14} />
            </button>
          ) : null}
        </aside>

        {previewOpen ? null : typingTools}
        {selected && !typingTools ? (
          <MeasuredBar
            spaceVar="--canva-context-space"
            mode="height"
            className="canva-context"
            role="toolbar"
            aria-label="Editar o elemento selecionado"
          >
            <ContextBar
              key={selected.id}
              block={selected}
              fallbackColor={ink}
              snapOn={snapOn}
              onSnap={() => setSnapOn((v) => !v)}
              onChange={applyType}
              onAlignPage={(where) => patchBlock(selected.id, alignOnPage(selected, where))}
              onResetRotation={() => patchBlock(selected.id, { rotate: 0 })}
              onDuplicate={duplicateSelected}
              onRemove={removeSelected}
              onDone={clearSelection}
              onOpen={() => openBlock(selected, pageI)}
            />
          </MeasuredBar>
        ) : null}

        <div className="canva-bottom">
        <p className="canva-page-label">
          Página {pageI + 1} de {pages.length}
        </p>
        <button
          type="button"
          className={cn("canva-snap-btn", snapOn && "is-on")}
          aria-pressed={snapOn}
          title="Guias magnéticas: puxam o elemento para o centro e as margens"
          onClick={() => setSnapOn((v) => !v)}
        >
          <Magnet size={15} />
          {snapOn ? "Ímã ligado" : "Ímã"}
        </button>
        <button type="button" className="canva-full-btn" onClick={openFull}>
          <Maximize2 size={15} />
          Tela cheia
        </button>
        <label className="canva-zoom">
          {zoom}%
          <input type="range" min={50} max={200} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
        </label>
        </div>
      </div>

      <nav className="canva-tabbar" aria-label="Ferramentas da carta">
        <button type="button" className={cn(pickerOpen && "is-on")} onClick={openDesigns}>
          <LayoutTemplate size={20} />
          <span>Papel</span>
        </button>
        <button type="button" className={cn(panel === "text" && "is-on")} onClick={() => togglePanel("text")}>
          <Type size={20} />
          <span>Texto</span>
        </button>
        <button type="button" className={cn(stickerPop && "is-on")} onClick={openStickers}>
          <Sticker size={20} />
          <span>Adesivos</span>
        </button>
        <button type="button" className={cn(panel === "photos" && "is-on")} onClick={() => togglePanel("photos")}>
          <Images size={20} />
          <span>Fotos</span>
        </button>
        <button type="button" className={cn(voz && "is-on")} onClick={newVoice}>
          <Mic size={20} />
          <span>Voz</span>
        </button>
        <button type="button" className="canva-tabbar-next" aria-disabled={!canContinue} onClick={segue}>
          Continuar
        </button>
      </nav>

      {fullSheet.mounted
        ? createPortal(
            <div
              className={cn("canva-full sheet-pop", fullSheet.shown && "is-in")}
              role="dialog"
              aria-modal="true"
              aria-label="Carta em tela cheia"
            >
              <div className="canva-full-veil" aria-hidden="true" />
              <header className="canva-full-bar">
                <p>
                  <span className="canva-full-title">Sua carta</span>
                  <span className="canva-full-count">
                    {pageI + 1}/{pages.length}
                    <span className="canva-full-label"> páginas</span>
                  </span>
                </p>
                <div className="canva-full-actions">
                  {selected ? (
                    <SelectionActions
                      block={selected}
                      onRemove={removeSelected}
                      onDuplicate={duplicateSelected}
                      onLayer={layerSelected}
                      onResetRotation={() => patchBlock(selected.id, { rotate: 0 })}
                      onOpen={() => openBlock(selected, pageI)}
                    />
                  ) : null}
                  <button
                    type="button"
                    className="canva-full-tools"
                    aria-pressed={dockOpen}
                    aria-label={dockOpen ? "Esconder ferramentas" : "Mostrar ferramentas"}
                    onClick={() => setDockOpen((v) => !v)}
                  >
                    {dockOpen ? <PanelBottomClose size={18} /> : <PanelBottomOpen size={18} />}
                    <span className="canva-full-label">{dockOpen ? "Esconder ferramentas" : "Ferramentas"}</span>
                  </button>
                  <button type="button" className="canva-full-close" onClick={closeFull} aria-label="Sair da tela cheia">
                    <Minimize2 size={18} />
                    <span className="canva-full-label">Fechar</span>
                  </button>
                </div>
              </header>
              <div
                className="canva-full-scroll"
                ref={fullScroll}
                onPointerDown={(e) => {
                  if (!canvasBackgroundClick(e.target)) return;
                  outsideDown(e);
                }}
                onPointerUp={(e) => outsideUp(e, canvasBackgroundClick(e.target))}
                onPointerCancel={outsideCancel}
              >
                {pages.map((p, i) => (
                  <div
                    key={`full-${p.id}`}
                    className={cn("canva-sheet", i === pageI && "is-current")}
                    ref={(n) => {
                      fullSheetRefs.current[p.id] = n;
                    }}
                  >
                    <div
                      className={cn("canva-page", light && "is-light")}
                      style={{
                        backgroundImage: `url(${design.src})`,
                        fontFamily: design.fontFamily,
                        color: ink,
                        width: fullW ? `${fullW}px` : undefined,
                      }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setPageI(i);
                        if ((e.target as HTMLElement).closest(".canva-box")) return;
                        outsideDown(e);
                      }}
                      onPointerUp={(e) => outsideUp(e, !(e.target as HTMLElement).closest(".canva-box"))}
                      onPointerCancel={outsideCancel}
                    >
                      {p.blocks.map((b) => (
                        <CanvasItem
                          key={b.id}
                          block={b}
                          color={b.color || ink}
                          font={b.fontFamily || design.fontFamily}
                          active={active === b.id && i === pageI}
                          editing={editing && active === b.id && i === pageI}
                          others={p.blocks.filter((x) => x.id !== b.id)}
                          snap={snapOn}
                          onSelect={() => {
                            setPageI(i);
                            setActive(b.id);
                            setEditing(false);
                          }}
                          onEdit={() => openBlock(b, i)}
                          onChange={(partial, record) => patchBlock(b.id, partial, i, record)}
                          onRemove={() => removeBlock(b.id, i)}
                          onGuides={setGuides}
                        />
                      ))}
                      {i === pageI && active ? <GuideBase /> : null}
                      {i === pageI
                        ? guides.map((g, gi) => (
                            <i
                              key={`${g.axis}-${g.pos}-${gi}`}
                              className={cn("canva-guide is-acesa", g.axis === "v" ? "is-v" : "is-h")}
                              style={g.axis === "v" ? { left: `${g.pos}%` } : { top: `${g.pos}%` }}
                            />
                          ))
                        : null}
                    </div>
                    {avisoCheia(p, i)}
                    {pages.length > 1 ? (
                      <div className="canva-sheet-actions">
                        <button
                          type="button"
                          className="canva-del-page"
                          onClick={() => askDeletePage(i)}
                          aria-label={`Apagar página ${i + 1}`}
                        >
                          <Trash2 size={15} /> Apagar página {i + 1}
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))}
                <button type="button" className="canva-add-page" onClick={() => addPageAfter(pages.length - 1)}>
                  <Plus size={14} /> Nova página
                </button>
              </div>
              {typingTools}
              {dockOpen && !typingTools ? (
                <nav className="canva-dock" aria-label="Ferramentas da carta">
                  <div className="canva-dock-tabs">
                    {(
                      [
                        ["design", "Design"],
                        ["stickers", "Adesivos"],
                        ["photos", "Fotos"],
                        ["text", "Texto"],
                        ["font", "Fonte"],
                        ["size", "Tamanho"],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        className={cn(panel === id && "is-on")}
                        onClick={() => setPanel(id)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div key={panel} className="canva-dock-pane">
                    {panel === "design" ? (
                      <div className="canva-thumbs">
                        {filteredDesigns.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            className={cn("canva-thumb", d.id === designId && "is-on")}
                            onClick={() => onDesignId(d.id)}
                          >
                            <LetterThumb
                              src={d.src}
                              blocks={page?.blocks ?? []}
                              ink={inkOf(d)}
                              font={design.fontFamily}
                              fromName={fromName}
                              toName={toName}
                            />
                            <span>{d.name}</span>
                          </button>
                        ))}
                      </div>
                    ) : null}
                    {panel === "text" ? (
                      <div className="canva-dock-stack">
                        <button type="button" className="canva-add-type is-h" onClick={() => addBlock(headingBlock())}>
                          Título
                        </button>
                        <button type="button" className="canva-add-type is-s" onClick={() => addBlock(subheadingBlock())}>
                          Subtítulo
                        </button>
                        <button type="button" className="canva-add-type is-b" onClick={() => addBlock(bodyBlock())}>
                          Texto
                        </button>
                      </div>
                    ) : null}
                    {panel === "photos" ? photoChoices : null}
                    {panel === "stickers" ? (
                      <>
                        <button type="button" className="canva-upload" onClick={() => uploadRef.current?.click()}>
                          <ImagePlus size={16} />
                          Foto da galeria
                        </button>
                        <div className="canva-stickers">
                          {filteredStickers.map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              className="canva-sticker"
                              title={s.name}
                              onClick={() => addBlock(stickerBlock(s.src))}
                            >
                              <img src={s.src} alt="" />
                            </button>
                          ))}
                        </div>
                      </>
                    ) : null}
                    {panel === "font" || panel === "size" ? (
                      <Toolbar
                        block={selected}
                        fallbackFont={design.fontFamily}
                        fallbackColor={ink}
                        disabled={!selected}
                        fontAlways={panel === "font"}
                        onChange={applyType}
                        onAlignPage={(where) => selected && patchBlock(selected.id, alignOnPage(selected, where))}
                      />
                    ) : null}
                    {panel === null ? (
                      <p className="canva-panel-note">Escolha uma aba para editar a carta.</p>
                    ) : null}
                  </div>
                </nav>
              ) : null}
            </div>,
            document.body,
          )
        : null}

      {designSheet.mounted ? (
        <div className={cn("canva-picker sheet-pop", designSheet.shown && "is-in")} role="dialog" aria-label="Escolher o papel">
          <header className="canva-picker-bar">
            <div>
              <p className="canva-picker-kicker">Papel</p>
              <h2>Escolha o papel</h2>
            </div>
            <button type="button" className="canva-picker-min" onClick={closePicker}>
              <Check size={18} />
              Pronto
            </button>
          </header>
          <input
            className="canva-search"
            placeholder="Buscar papéis"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {themeChips}
          {noPapers}
          <div className="canva-picker-grid">
            {filteredDesigns.map((d) => (
              <button
                key={d.id}
                type="button"
                className={cn("canva-picker-card", d.id === designId && "is-on")}
                onClick={() => pickDesign(d.id)}
              >
                <LetterThumb
                  className="canva-picker-paper"
                  src={d.src}
                  blocks={page?.blocks ?? []}
                  ink={inkOf(d)}
                  font={design.fontFamily}
                  fromName={fromName}
                  toName={toName}
                />
                <span>
                  {d.name}
                  <i>{d.paid ? formatBrl(d.priceBrl) : "Grátis"}</i>
                </span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {stickerSheet.mounted ? (
        <div className={cn("canva-picker sheet-pop", stickerSheet.shown && "is-in")} role="dialog" aria-label="Adesivos">
          <header className="canva-picker-bar">
            <div>
              <p className="canva-picker-kicker">Adesivos</p>
              <h2>Cole na carta</h2>
            </div>
            <button type="button" className="canva-picker-min" onClick={closeStickers}>
              Fechar
            </button>
          </header>
          <button type="button" className="canva-upload" onClick={() => uploadRef.current?.click()}>
            <ImagePlus size={16} />
            Foto da galeria
          </button>
          <input
            className="canva-search"
            placeholder="Buscar adesivos"
            value={stickerQ}
            onChange={(e) => setStickerQ(e.target.value)}
          />
          <div className="canva-chips">
            <button
              type="button"
              className={cn(stickerGroup === "todos" && "is-on")}
              onClick={() => setStickerGroup("todos")}
            >
              Todos
            </button>
            {STICKER_GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                className={cn(stickerGroup === g.id && "is-on")}
                onClick={() => setStickerGroup(g.id)}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="canva-stickers">
            {filteredStickers.map((s) => (
              <button
                key={s.id}
                type="button"
                className="canva-sticker"
                title={s.name}
                onClick={() => placeSticker(s.src)}
              >
                <img src={s.src} alt="" />
                <span>{s.name}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {active && typeof document !== "undefined"
        ? createPortal(
            <span className="canva-lixeira" aria-hidden="true">
              <Trash2 size={22} />
            </span>,
            document.body,
          )
        : null}
      {voz ? (
        <Suspense fallback={null}>
          <GravadorVoz
            aberto
            onFechar={() => setVoz(null)}
            onPronto={(gravado) => {
              if (voz.id) patchBlock(voz.id, { voz: gravado });
              else addBlock(vozBlock(gravado));
              setVoz(null);
            }}
          />
        </Suspense>
      ) : null}
      {carrossel ? (
        <Suspense fallback={null}>
          <CarrosselEstudio
            aberto
            valor={carrossel.id ? page?.blocks.find((b) => b.id === carrossel.id)?.carrossel : undefined}
            onFechar={() => setCarrossel(null)}
            onPronto={(novo) => {
              if (carrossel.id) {
                // Outro layout, outra proporção: a largura fica, a altura acompanha (sem sair da folha).
                const b = page?.blocks.find((x) => x.id === carrossel.id);
                const h = b && b.carrossel?.layout !== novo.layout ? Math.min(60, (b.w * 0.75) / getLayout(novo.layout).proporcao) : 0;
                patchBlock(carrossel.id, { carrossel: novo, ...(b && h ? { h, y: Math.max(0, Math.min(b.y, 100 - h)) } : {}) });
              }
              else addBlock(carrosselBlock(novo, getLayout(novo.layout).proporcao));
              setCarrossel(null);
            }}
          />
        </Suspense>
      ) : null}
      {aviso ? (
        <p className="canva-aviso" role="status">
          {aviso}
        </p>
      ) : null}
      {confirmPage !== null ? (
        <ConfirmSheet
          title="Apagar esta página?"
          body="O que está nela some junto. Dá para desfazer logo depois."
          confirmLabel="Apagar"
          onConfirm={() => deletePage(confirmPage)}
          onCancel={() => setConfirmPage(null)}
        />
      ) : null}
    </div>
  );
}

/** Cor da letra que se lê em cada papel. */
const inkOf = (paper: { ink?: string }) => (paper.ink === "light" ? "#f6ede4" : "#1a1410");

function LetterThumb({
  src,
  blocks,
  ink,
  font,
  fromName,
  toName,
  className,
}: {
  src: string;
  blocks: TextBlock[];
  ink: string;
  font: string;
  fromName: string;
  toName: string;
  className?: string;
}) {
  return (
    <span className={cn("paper-preview", className)} style={{ backgroundImage: `url(${src})` }}>
      {fromName || toName ? (
        <span className="paper-preview-names" style={{ color: ink }}>
          {fromName || "…"} → {toName || "…"}
        </span>
      ) : null}
      {blocks.map((b) => {
        if (b.kind === "sticker" && b.src) {
          return (
            <FotoDaCarta
              key={b.id}
              src={b.src}
              alt=""
              className="paper-preview-bit"
              style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
            />
          );
        }
        if (!isText(b)) {
          return (
            <span
              key={b.id}
              className={cn("paper-preview-bit", b.kind === "voz" ? "paper-preview-voz" : "paper-preview-carrossel")}
              style={{ left: `${b.x}%`, top: `${b.y}%`, width: `${b.w}%`, height: `${b.h}%` }}
            />
          );
        }
        if (!b.text.trim()) return null;
        return (
          <span
            key={b.id}
            className="paper-preview-bit paper-preview-text"
            style={{
              left: `${b.x}%`,
              top: `${b.y}%`,
              ...(b.fit
                ? { width: "max-content", maxWidth: `${fitMaxWidth(b)}%` }
                : { width: `${b.w}%`, height: `${b.h}%` }),
              color: b.color || ink,
              fontFamily: b.fontFamily || font,
              fontWeight: b.weight,
              fontStyle: b.italic ? "italic" : "normal",
              textAlign: b.align,
              fontSize: `${Math.max(3.2, (b.size / 340) * 100)}cqw`,
            }}
          >
            {b.text}
          </span>
        );
      })}
    </span>
  );
}

function clamp01(n: number) {
  return Math.min(1, Math.max(0, n));
}

function hexToHsv(hex: string) {
  const raw = hex.replace("#", "");
  const full = (raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw).padEnd(6, "0").slice(0, 6);
  const n = Number.parseInt(full, 16);
  if (!Number.isFinite(n)) return { h: 348, s: 0.64, v: 0.91 };
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex(h: number, s: number, v: number) {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const byte = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

function ColorWell({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const [open, setOpen] = useState(false);
  const sheet = usePresence(open);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const hsv = hexToHsv(value || "#1a1410");
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;
  const [box, setBox] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      const target = e.target as Node;
      if (btn.current?.contains(target) || pop.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, [open]);

  function drag(kind: "sv" | "h", target: HTMLElement, ev: PointerEvent) {
    const rect = target.getBoundingClientRect();
    const current = hsvRef.current;
    if (kind === "sv") {
      const s = clamp01((ev.clientX - rect.left) / rect.width);
      const v = 1 - clamp01((ev.clientY - rect.top) / rect.height);
      onChange(hsvToHex(current.h, s, v));
    } else {
      const next = clamp01((ev.clientX - rect.left) / rect.width) * 360;
      onChange(hsvToHex(next, Math.max(current.s, 0.01), Math.max(current.v, 0.01)));
    }
  }

  function bind(kind: "sv" | "h", e: React.PointerEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    drag(kind, target, e.nativeEvent);
    const move = (ev: PointerEvent) => drag(kind, target, ev);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  return (
    <>
      <button
        ref={btn}
        type="button"
        className="canva-color"
        title="Cor da fonte"
        aria-label="Cor da fonte"
        style={{ "--swatch": value || "#1a1410" } as React.CSSProperties}
        onClick={() => {
          const rect = btn.current?.getBoundingClientRect();
          if (rect) {
            const width = 248;
            const left = Math.min(Math.max(8, rect.left), window.innerWidth - width - 8);
            const top = Math.min(rect.bottom + 8, window.innerHeight - 250);
            setBox({ top, left });
          }
          setOpen((v) => !v);
        }}
      />
      {sheet.mounted
        ? createPortal(
            <div
              ref={pop}
              className={cn("canva-color-pop sheet-pop", sheet.shown && "is-in")}
              style={{ top: box.top, left: box.left }}
              role="dialog"
              aria-label="Escolher cor"
            >
              <div
                className="canva-color-sv"
                style={{
                  background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, ${hsvToHex(hsv.h, 1, 1)})`,
                }}
                onPointerDown={(e) => bind("sv", e)}
              >
                <i style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }} />
              </div>
              <div className="canva-color-hue" onPointerDown={(e) => bind("h", e)}>
                <i style={{ left: `${(hsv.h / 360) * 100}%` }} />
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function FontPicker({
  value,
  fallback,
  disabled,
  onChange,
}: {
  value: string;
  fallback: string;
  disabled: boolean;
  onChange: (fontFamily: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuSheet = usePresence(open);
  const [menu, setMenu] = useState({ top: 0, left: 0 });
  useEffect(() => {
    if (open) void ensureLetterFonts(EDITOR_FONT_GROUPS.flatMap((g) => g.fonts.map((f) => f.id)));
  }, [open]);
  const root = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const current =
    EDITOR_FONT_GROUPS.flatMap((g) => g.fonts).find((f) => f.id === value)?.label ||
    value.split(",")[0].replace(/"/g, "");

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      const target = e.target as Node;
      if (root.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDoc);
    return () => document.removeEventListener("pointerdown", onDoc);
  }, [open]);

  return (
    <div className={cn("canva-font", open && "is-open")} ref={root}>
      <button
        type="button"
        disabled={disabled}
        className="canva-font-btn"
        title="Fonte"
        style={{ fontFamily: value }}
        onClick={() => {
          const r = root.current?.getBoundingClientRect();
          if (r) {
            const width = 240;
            const height = Math.min(352, window.innerHeight * 0.7);
            const left = Math.min(Math.max(8, r.left), window.innerWidth - width - 8);
            // Perto do rodapé (dock da tela cheia), abre para cima.
            const top = r.bottom + 6 + height > window.innerHeight - 8 ? Math.max(8, r.top - 6 - height) : r.bottom + 6;
            setMenu({ top, left });
          }
          setOpen((v) => !v);
        }}
      >
        {current}
      </button>
      {/* Portal no body: dentro da tela cheia (backdrop-filter) o menu fixo ficava fora do lugar. */}
      {menuSheet.mounted ? createPortal(
        <div
          ref={menuRef}
          className={cn("canva-font-menu sheet-pop", menuSheet.shown && "is-in")}
          role="listbox"
          style={{ top: menu.top, left: menu.left }}
        >
          <button
            type="button"
            style={{ fontFamily: fallback }}
            className={cn(value === fallback && "is-on")}
            onClick={() => {
              onChange(fallback);
              setOpen(false);
            }}
          >
            Papel · {fallback.split(",")[0]}
          </button>
          {EDITOR_FONT_GROUPS.map((g) => (
            <div key={g.label} className="canva-font-group">
              <p>{g.label}</p>
              {g.fonts.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="option"
                  aria-selected={value === f.id}
                  className={cn(value === f.id && "is-on")}
                  style={{ fontFamily: f.id }}
                  onClick={() => {
                    onChange(f.id);
                    setOpen(false);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          ))}
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

function Toolbar({
  block,
  fallbackFont,
  fallbackColor,
  disabled,
  fontAlways,
  onChange,
  onAlignPage,
}: {
  block?: TextBlock;
  fallbackFont: string;
  fallbackColor: string;
  disabled: boolean;
  fontAlways?: boolean;
  onChange: (partial: Partial<TextBlock>) => void;
  onAlignPage: (where: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
}) {
  const isObject = Boolean(block && !isText(block));
  return (
    <div className={cn("canva-toolbar", disabled && !fontAlways && "is-off")}>
      {fontAlways ? (
        <FontPicker
          disabled={false}
          value={block && !isObject ? block.fontFamily || fallbackFont : fallbackFont}
          fallback={fallbackFont}
          onChange={(fontFamily) => onChange({ fontFamily })}
        />
      ) : null}
      {fontAlways || !isObject ? (
        <ColorWell
          value={(block && !isObject && block.color) || fallbackColor}
          onChange={(color) => onChange({ color })}
        />
      ) : null}
      {!isObject ? (
        <>
          {fontAlways ? null : (
          <FontPicker
            disabled={disabled}
            value={block?.fontFamily || fallbackFont}
            fallback={fallbackFont}
            onChange={(fontFamily) => onChange({ fontFamily })}
          />
          )}
          <input
            type="number"
            disabled={disabled}
            min={10}
            max={160}
            value={Math.round(block?.size ?? 22)}
            onChange={(e) => onChange({ size: Number(e.target.value) })}
          />
          <button type="button" disabled={disabled} className={cn(block?.weight === 700 && "is-on")} onClick={() => onChange({ weight: block?.weight === 700 ? 400 : 700 })}>
            <Bold size={14} />
          </button>
          <button type="button" disabled={disabled} className={cn(block?.italic && "is-on")} onClick={() => onChange({ italic: !block?.italic })}>
            <Italic size={14} />
          </button>
          <button type="button" disabled={disabled} className={cn(block?.underline && "is-on")} onClick={() => onChange({ underline: !block?.underline })}>
            <Underline size={14} />
          </button>
          <span className="canva-tool-split" />
          <button type="button" disabled={disabled} className={cn((block?.align || "left") === "left" && "is-on")} onClick={() => onChange({ align: "left" })} title="Alinhar texto à esquerda">
            <AlignLeft size={14} />
          </button>
          <button type="button" disabled={disabled} className={cn(block?.align === "center" && "is-on")} onClick={() => onChange({ align: "center" })} title="Centralizar texto">
            <AlignCenter size={14} />
          </button>
          <button type="button" disabled={disabled} className={cn(block?.align === "right" && "is-on")} onClick={() => onChange({ align: "right" })} title="Alinhar texto à direita">
            <AlignRight size={14} />
          </button>
          <button type="button" disabled={disabled} className={cn(block?.align === "justify" && "is-on")} onClick={() => onChange({ align: "justify" })} title="Justificar">
            <AlignJustify size={14} />
          </button>
          <input
            className="canva-ls"
            type="number"
            step={0.02}
            min={-0.1}
            max={0.4}
            disabled={disabled}
            value={block?.letterSpacing ?? 0}
            onChange={(e) => onChange({ letterSpacing: Number(e.target.value) })}
            title="Espaçamento"
          />
        </>
      ) : block?.kind === "sticker" ? (
        <button type="button" disabled={disabled} className={cn(block?.flipX && "is-on")} onClick={() => onChange({ flipX: !block?.flipX })}>
          Espelhar
        </button>
      ) : null}
      <span className="canva-tool-split" />
      <button type="button" disabled={disabled} onClick={() => onAlignPage("left")} title="Alinhar à esquerda da página">
        <AlignHorizontalJustifyStart size={14} />
      </button>
      <button type="button" disabled={disabled} onClick={() => onAlignPage("center")} title="Centralizar na página">
        <AlignHorizontalJustifyCenter size={14} />
      </button>
      <button type="button" disabled={disabled} onClick={() => onAlignPage("right")} title="Alinhar à direita da página">
        <AlignHorizontalJustifyEnd size={14} />
      </button>
      <button type="button" disabled={disabled} onClick={() => onAlignPage("top")} title="Alinhar ao topo">
        <AlignVerticalJustifyStart size={14} />
      </button>
      <button type="button" disabled={disabled} onClick={() => onAlignPage("middle")} title="Meio da página">
        <AlignVerticalJustifyCenter size={14} />
      </button>
      <button type="button" disabled={disabled} onClick={() => onAlignPage("bottom")} title="Alinhar à base">
        <AlignVerticalJustifyEnd size={14} />
      </button>
    </div>
  );
}

type PageAlign = "left" | "center" | "right" | "top" | "middle" | "bottom";

/**
 * Barra de edição do celular: uma linha só, sem rolagem, que cabe a partir de 320px.
 * Texto: Cor · Alinhar · Ímã · Duplicar · Apagar · ✓ (fonte, tamanho e estilo ficam na aba Fonte).
 * Adesivo: Espelhar · Alinhar · Ímã · Duplicar · Apagar · ✓. Carrossel e recado: Editar ou Regravar no lugar.
 * "Alinhar" abre um painel pequeno acima da barra com o alinhamento do texto e na página.
 */
function ContextBar({
  block,
  fallbackColor,
  snapOn,
  onSnap,
  onChange,
  onAlignPage,
  onResetRotation,
  onDuplicate,
  onRemove,
  onDone,
  onOpen,
}: {
  block: TextBlock;
  fallbackColor: string;
  snapOn: boolean;
  onSnap: () => void;
  onChange: (partial: Partial<TextBlock>) => void;
  onAlignPage: (where: PageAlign) => void;
  onResetRotation: () => void;
  onDuplicate: () => void;
  onRemove: () => void;
  onDone: () => void;
  onOpen: () => void;
}) {
  const [alignOpen, setAlignOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const isObject = !isText(block);

  useEffect(() => {
    if (!alignOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setAlignOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAlignOpen(false);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [alignOpen]);

  const pageAlign: { where: PageAlign; label: string; icon: React.ReactNode }[] = [
    { where: "left", label: "Esquerda", icon: <AlignHorizontalJustifyStart size={18} /> },
    { where: "center", label: "Centro", icon: <AlignHorizontalJustifyCenter size={18} /> },
    { where: "right", label: "Direita", icon: <AlignHorizontalJustifyEnd size={18} /> },
    { where: "top", label: "Topo", icon: <AlignVerticalJustifyStart size={18} /> },
    { where: "middle", label: "Meio", icon: <AlignVerticalJustifyCenter size={18} /> },
    { where: "bottom", label: "Base", icon: <AlignVerticalJustifyEnd size={18} /> },
  ];
  const textAlign: { value: TextBlock["align"]; label: string; icon: React.ReactNode }[] = [
    { value: "left", label: "Esquerda", icon: <AlignLeft size={18} /> },
    { value: "center", label: "Centro", icon: <AlignCenter size={18} /> },
    { value: "right", label: "Direita", icon: <AlignRight size={18} /> },
    { value: "justify", label: "Justificar", icon: <AlignJustify size={18} /> },
  ];

  return (
    <div className="canva-ctx" ref={root}>
      {alignOpen ? (
        <div className="canva-ctx-pop" role="dialog" aria-label="Alinhar">
          {!isObject ? (
            <>
              <p className="canva-ctx-pop-title">Texto</p>
              <div className="canva-ctx-pop-row">
                {textAlign.map((a) => (
                  <button
                    key={a.value}
                    type="button"
                    className={cn("canva-ctx-btn", (block.align || "left") === a.value && "is-on")}
                    aria-pressed={(block.align || "left") === a.value}
                    onClick={() => onChange({ align: a.value })}
                  >
                    {a.icon}
                    <span>{a.label}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}
          <p className="canva-ctx-pop-title">Na página</p>
          <div className="canva-ctx-pop-row is-six">
            {pageAlign.map((a) => (
              <button
                key={a.where}
                type="button"
                className="canva-ctx-btn"
                onClick={() => {
                  onAlignPage(a.where);
                  setAlignOpen(false);
                }}
              >
                {a.icon}
                <span>{a.label}</span>
              </button>
            ))}
          </div>
          {block.rotate ? (
            <button
              type="button"
              className="canva-ctx-wide"
              onClick={() => {
                onResetRotation();
                setAlignOpen(false);
              }}
            >
              <RotateCcw size={16} /> Desfazer giro
            </button>
          ) : null}
        </div>
      ) : null}
      <div className="canva-ctx-row">
        {block.kind === "carrossel" || block.kind === "voz" ? (
          <button type="button" className="canva-ctx-btn" onClick={onOpen}>
            {block.kind === "voz" ? <Mic size={18} /> : <Images size={18} />}
            <span>{block.kind === "voz" ? "Regravar" : "Editar"}</span>
          </button>
        ) : isObject ? (
          <button
            type="button"
            className={cn("canva-ctx-btn", block.flipX && "is-on")}
            aria-pressed={Boolean(block.flipX)}
            onClick={() => onChange({ flipX: !block.flipX })}
          >
            <FlipHorizontal2 size={18} />
            <span>Espelhar</span>
          </button>
        ) : (
          <div className="canva-ctx-color canva-toolbar">
            <ColorWell value={block.color || fallbackColor} onChange={(color) => onChange({ color })} />
            <span aria-hidden="true">Cor</span>
          </div>
        )}
        <button
          type="button"
          className={cn("canva-ctx-btn", alignOpen && "is-on")}
          aria-expanded={alignOpen}
          onClick={() => setAlignOpen((v) => !v)}
        >
          <AlignHorizontalJustifyCenter size={18} />
          <span>Alinhar</span>
        </button>
        <button
          type="button"
          className={cn("canva-ctx-btn", snapOn && "is-on")}
          aria-pressed={snapOn}
          title="Guias magnéticas"
          onClick={onSnap}
        >
          <Magnet size={18} />
          <span>Ímã</span>
        </button>
        <button type="button" className="canva-ctx-btn" onClick={onDuplicate}>
          <Copy size={18} />
          <span>Duplicar</span>
        </button>
        <button type="button" className="canva-ctx-btn is-danger" onClick={onRemove}>
          <Trash2 size={18} />
          <span>Apagar</span>
        </button>
        <button type="button" className="canva-context-done" onClick={onDone} aria-label="Concluir edição">
          <Check size={20} />
        </button>
      </div>
    </div>
  );
}

const QUICK_COLORS = [
  ["#1a1410", "Preto"], ["#ffffff", "Branco"], ["#6b5b52", "Café"], ["#b62f51", "Carmim"], ["#e85a7a", "Rosa"], ["#f29bb0", "Rosa claro"],
  ["#c9762f", "Caramelo"], ["#e3a52b", "Mostarda"], ["#5f7a3a", "Oliva"], ["#2f7a5f", "Verde"], ["#2f6f9f", "Azul"], ["#26406e", "Azul noite"], ["#6d4a9c", "Violeta"],
] as const;
const ALIGN_CYCLE = ["left", "center", "right", "justify"] as const;
const ALIGN_NAMES = { left: "à esquerda", center: "ao centro", right: "à direita", justify: "justificado" };

/** Com o teclado aberto: fonte, cor, alinhamento e estilo logo acima dele, como nos stories. */
function TypingBar({
  block,
  font,
  color,
  onChange,
  onDone,
}: {
  block: TextBlock;
  font: string;
  color: string;
  onChange: (partial: Partial<TextBlock>) => void;
  onDone: () => void;
}) {
  const [tray, setTray] = useState<"font" | "color" | null>(null);
  useEffect(() => {
    window.dispatchEvent(new Event("canva-camera"));
  }, [tray]);
  const align = (block.align || "left") as (typeof ALIGN_CYCLE)[number];
  const AlignIcon = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }[align];
  const fontName = font.split(",")[0].replace(/["']/g, "");
  return (
    // Tocar na barra não pode tirar o cursor do texto (o teclado fecharia).
    <div className="canva-ctx canva-digita" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      {tray === "font" ? <FontTray value={fontName} onPick={(fontFamily) => onChange({ fontFamily })} /> : null}
      {tray === "color" ? (
        <div className="canva-bandeja is-cores" role="group" aria-label="Cor do texto">
          {QUICK_COLORS.map(([hex, name]) => (
            <button
              key={hex}
              type="button"
              aria-label={name}
              aria-pressed={color.toLowerCase() === hex}
              style={{ "--swatch": hex } as React.CSSProperties}
              onClick={() => onChange({ color: hex })}
            />
          ))}
        </div>
      ) : null}
      <div className="canva-ctx-row">
        <button type="button" className={cn("canva-digita-fonte", tray === "font" && "is-on")} aria-expanded={tray === "font"} aria-label={`Fonte: ${fontName}`} onClick={() => setTray((t) => (t === "font" ? null : "font"))}>
          <span style={{ fontFamily: font }}>{fontName}</span>
        </button>
        <button type="button" className={cn("canva-digita-btn", tray === "color" && "is-on")} aria-expanded={tray === "color"} aria-label="Cor do texto" onClick={() => setTray((t) => (t === "color" ? null : "color"))}>
          <i className="canva-digita-cor" style={{ "--swatch": color } as React.CSSProperties} />
        </button>
        <button type="button" className="canva-digita-btn" aria-label={`Alinhamento: ${ALIGN_NAMES[align]}. Tocar para mudar`} onClick={() => onChange({ align: ALIGN_CYCLE[(ALIGN_CYCLE.indexOf(align) + 1) % ALIGN_CYCLE.length] })}>
          <AlignIcon size={20} />
        </button>
        <button type="button" className={cn("canva-digita-btn", block.weight === 700 && "is-on")} aria-pressed={block.weight === 700} aria-label="Negrito" onClick={() => onChange({ weight: block.weight === 700 ? 400 : 700 })}>
          <Bold size={19} />
        </button>
        <button type="button" className="canva-context-done" onClick={onDone} aria-label="Concluir o texto">
          <Check size={20} />
        </button>
      </div>
    </div>
  );
}

/** Carrossel de letras: cada nome na própria fonte, baixada só quando aparece. */
function FontTray({ value, onPick }: { value: string; onPick: (fontFamily: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    el.querySelector<HTMLElement>("[aria-pressed='true']")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "instant" });
    const io = new IntersectionObserver(
      (entries) => {
        const seen = entries.filter((x) => x.isIntersecting).map((x) => x.target as HTMLElement);
        if (seen.length) void ensureLetterFonts(seen.map((x) => x.dataset.fonte));
        for (const x of seen) io.unobserve(x);
      },
      { root: el, rootMargin: "0px 160px" },
    );
    el.querySelectorAll<HTMLElement>("[data-fonte]").forEach((x) => io.observe(x));
    return () => io.disconnect();
  }, []);
  return (
    <div className="canva-bandeja is-fontes" role="group" aria-label="Fonte do texto" ref={row}>
      {EDITOR_FONT_GROUPS.flatMap((g) => g.fonts).map((f) => (
        <button key={f.id} type="button" data-fonte={f.id} aria-pressed={f.label === value} style={{ fontFamily: f.id }} onClick={() => onPick(f.id)}>
          {f.label}
        </button>
      ))}
    </div>
  );
}

/** Régua de tamanho ao lado do texto, como nos stories: subir aumenta a letra. */
function SizeSlider({ value, onChange }: { value: number; onChange: (size: number, first: boolean) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const min = 10;
  const max = 96;
  const at = Math.log(Math.min(max, Math.max(min, value)) / min) / Math.log(max / min);
  const step = (d: number) => onChange(Math.round(Math.min(TYPE_SIZE.max, Math.max(TYPE_SIZE.min, value + d))), true);
  function begin(e: React.PointerEvent<HTMLDivElement>) {
    const el = track.current;
    if (!el || !e.isPrimary) return;
    e.preventDefault();
    e.stopPropagation();
    const id = e.pointerId;
    const rect = el.getBoundingClientRect();
    let first = true;
    const drag = (ev: { clientY: number }) => {
      const k = clamp((rect.bottom - ev.clientY) / rect.height, 0, 1);
      onChange(Math.round(min * Math.pow(max / min, k)), first);
      first = false;
    };
    drag(e);
    el.classList.add("is-on");
    const move = (ev: PointerEvent) => ev.pointerId === id && drag(ev);
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      el.classList.remove("is-on");
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  }
  return (
    <div
      ref={track}
      className="canva-regua"
      role="slider"
      tabIndex={-1}
      aria-label="Tamanho da letra"
      aria-orientation="vertical"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      onPointerDown={begin}
      onMouseDown={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowRight") step(1);
        else if (e.key === "ArrowDown" || e.key === "ArrowLeft") step(-1);
      }}
    >
      <i style={{ bottom: `${(at * 100).toFixed(1)}%` }} />
    </div>
  );
}

/** Confirmação no jeito de app: folha que sobe do rodapé (celular) ou caixa central. */
function ConfirmSheet({
  title,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="confirm-sheet-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onCancel()}>
      <div className="confirm-sheet" role="alertdialog" aria-modal="true" aria-labelledby="confirm-sheet-title">
        <p id="confirm-sheet-title" className="confirm-sheet-title">
          {title}
        </p>
        <p className="confirm-sheet-body">{body}</p>
        <div className="confirm-sheet-actions">
          <button type="button" ref={cancelRef} className="confirm-sheet-cancel" onClick={onCancel}>
            Cancelar
          </button>
          <button type="button" className="confirm-sheet-danger" onClick={onConfirm}>
            <Trash2 size={16} /> {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function SelectionActions({
  block,
  onRemove,
  onDuplicate,
  onResetRotation,
  onOpen,
}: {
  block: TextBlock;
  onRemove: () => void;
  onDuplicate: () => void;
  onOpen: () => void;
  /** Ordem das camadas saiu da barra (ícones confundiam); a prop fica por compatibilidade. */
  onLayer?: (where: "front" | "back") => void;
  onResetRotation: () => void;
}) {
  return (
    <div className="canva-sel-actions" role="group" aria-label="Elemento selecionado">
      {block.kind === "carrossel" || block.kind === "voz" ? (
        <button type="button" className="canva-icon-btn" title={block.kind === "voz" ? "Regravar" : "Editar fotos"} aria-label={block.kind === "voz" ? "Regravar" : "Editar fotos"} onClick={onOpen}>
          {block.kind === "voz" ? <Mic size={14} /> : <Images size={14} />}
        </button>
      ) : null}
      <button type="button" className="canva-icon-btn" title="Duplicar" aria-label="Duplicar" onClick={onDuplicate}>
        <Copy size={14} />
      </button>
      {block.rotate ? (
        <button
          type="button"
          className="canva-icon-btn"
          title="Desfazer giro"
          aria-label="Desfazer giro"
          onClick={onResetRotation}
        >
          <RotateCcw size={14} />
        </button>
      ) : null}
      <button type="button" className="canva-icon-btn" title="Apagar" aria-label="Apagar" onClick={onRemove}>
        <Trash2 size={14} />
      </button>
    </div>
  );
}

/** Centro e margens da folha: aparecem clarinhas enquanto algo está sendo movido. */
function GuideBase() {
  return (
    <span className="canva-guias" aria-hidden="true">
      <i className="canva-guide is-v" style={{ left: "50%" }} />
      <i className="canva-guide is-h" style={{ top: "50%" }} />
      <b />
    </span>
  );
}

const RESIZE_HANDLES: ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
/** Texto: os cantos aumentam a letra; os lados só mudam onde a linha quebra. */
const TEXT_HANDLES: ResizeHandle[] = ["nw", "ne", "e", "se", "sw", "w"];
/** Recado de voz: cresce inteiro, sem deformar. */
const VOICE_HANDLES: ResizeHandle[] = ["nw", "ne", "se", "sw"];

type GestureKind = "move" | "rotate" | "pinch" | ResizeHandle;

type Finger = { id: number; x: number; y: number };

/** O elemento marcado, para a pinça que começa ao lado dele. */
const pinchSelected: { current: ((a: Finger, b: Finger) => boolean) | null } = { current: null };

/** Há um dedo segurando um elemento (mesmo parado): a pinça da página não entra no meio. */
let holding = false;
/** Um elemento está sendo mexido. */
let gestureOn = false;
function setGesture(kind: "mover" | "ajustar" | null) {
  const html = document.documentElement;
  if (kind) html.dataset.gesto = kind;
  else delete html.dataset.gesto;
  const on = kind !== null;
  if (gestureOn === on) return;
  gestureOn = on;
  if (!on) window.dispatchEvent(new Event("canva-camera"));
}

function CanvasItem({
  block,
  color,
  font,
  active,
  editing,
  others,
  snap,
  onSelect,
  onEdit,
  onChange,
  onRemove,
  onGuides,
}: {
  block: TextBlock;
  color: string;
  font: string;
  active: boolean;
  editing: boolean;
  others: TextBlock[];
  snap: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onChange: (partial: Partial<TextBlock>, record?: boolean) => void;
  onRemove: () => void;
  onGuides: (guides: Guide[]) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  /** Posição "ao vivo" durante o arraste: só vira histórico/rascunho ao soltar. */
  const [live, setLive] = useState<Partial<TextBlock> | null>(null);
  const [gesture, setGestureKind] = useState<GestureKind | null>(null);
  /** Em cima da lixeira: o elemento encolhe para dentro dela. */
  const [trash, setTrash] = useState<{ x: number; y: number } | null>(null);
  const liveRef = useRef<Partial<TextBlock> | null>(null);
  const stopGesture = useRef<(() => void) | null>(null);
  const typed = useRef(false);
  const isObject = !isText(block) || Boolean(!block.kind && block.src && !block.text);
  const shown = live ? { ...block, ...live } : block;
  // Texto novo se ajusta ao conteúdo; ao mudar a largura à mão, vira caixa de largura fixa.
  const fit = !isObject && Boolean(block.fit) && live?.fit !== false;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Guarda o tamanho real do texto ajustado (alinhar, ímã e arrastar usam w/h).
  useEffect(() => {
    const el = box.current;
    if (!fit || !el || typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver(() => {
      const page = el.parentElement;
      if (gestureOn || !page || !page.clientWidth || !page.clientHeight) return;
      const w = (el.offsetWidth / page.clientWidth) * 100;
      const h = (el.offsetHeight / page.clientHeight) * 100;
      const kept = editing ? keepTextOnPage({ y: block.y, h, size: block.size, rotate: block.rotate }) : null;
      if (kept || Math.abs(w - block.w) > 0.4 || Math.abs(h - block.h) > 0.4) {
        onChangeRef.current({ w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10, ...kept }, false);
      }
      // O texto cresceu: a câmera acompanha o cursor.
      if (editing) window.dispatchEvent(new Event("canva-camera"));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fit, editing, block.w, block.h, block.y, block.size, block.rotate]);

  useEffect(() => () => stopGesture.current?.(), []);

  function begin(kind: GestureKind, e: React.PointerEvent) {
    if (!e.isPrimary || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.stopPropagation();
    e.preventDefault();
    start(kind, { id: e.pointerId, x: e.clientX, y: e.clientY }, e.pointerType);
  }

  // Pinça que começa ao lado do elemento marcado (texto pequeno some debaixo dos dedos).
  useEffect(() => {
    if (!active || editing) return;
    const pinch = (a: Finger, b: Finger) => {
      const r = box.current?.getBoundingClientRect();
      if (!r || !box.current?.offsetParent) return false;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      if (x < r.left - 70 || x > r.right + 70 || y < r.top - 70 || y > r.bottom + 70) return false;
      start("pinch", a, "touch", b);
      return true;
    };
    pinchSelected.current = pinch;
    return () => {
      if (pinchSelected.current === pinch) pinchSelected.current = null;
    };
  });

  function start(kind0: GestureKind, first: Finger, pointerType: string, other?: Finger) {
    const el = box.current;
    const page = el?.parentElement;
    if (!el || !page) return;
    // Medidas na tela: com a câmera aproximada, um dedo anda menos dentro da folha.
    const { left: pl, top: pt, width: pw, height: ph } = page.getBoundingClientRect();
    if (!pw || !ph) return;
    stopGesture.current?.();
    holding = true;
    const wasActive = active;
    const wasEditing = editing;
    // Pela alça dá para mover, girar e aumentar sem fechar o teclado.
    if (!wasEditing) onSelect();
    let kind = kind0;
    let main = first.id;
    let startX = first.x;
    let startY = first.y;
    /** Estado real na tela agora (o texto pode ter crescido além do mínimo salvo). */
    const snapshot = () => {
      const now = { ...block, ...liveRef.current };
      const w = (el.offsetWidth / page.clientWidth) * 100;
      const h = (el.offsetHeight / page.clientHeight) * 100;
      const max = fitMaxWidth(now);
      return {
        x: now.x,
        y: now.y,
        // Largura fixa: usa o valor guardado, para não perder décimos a cada gesto.
        w: !isObject && now.fit === false && now.w ? now.w : w,
        h,
        rotate: now.rotate || 0,
        size: now.size,
        max,
        wrapped: el.offsetWidth >= (max / 100) * page.clientWidth - 1.5,
        isFit: !isObject && Boolean(now.fit),
      };
    };
    let from = snapshot();
    // Centro sem depender do giro: a caixa gira em torno dele.
    const center = () => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    let mid = center();
    let moved = false;
    let frame = 0;
    let lineKey = "";
    const fingers = new Map([[main, { x: first.x, y: first.y }]]);
    let second: number | null = null;
    let pinch = { dist: 1, angle: 0, x: 0, y: 0 };
    let last: PointerEvent | null = null;
    // Lixeira só no toque (no computador há a tecla Delete e o botão Apagar).
    const bin = pointerType === "mouse" ? null : document.querySelector<HTMLElement>(".canva-lixeira");
    const binAt = bin?.getBoundingClientRect();
    let overBin = false;
    let binReady = !binAt || Math.hypot(first.x - binAt.left - binAt.width / 2, first.y - binAt.top - binAt.height / 2) > 64;

    const pair = () => {
      const [p, q] = [fingers.get(main)!, fingers.get(second!)!];
      return {
        dist: Math.max(12, Math.hypot(q.x - p.x, q.y - p.y)),
        angle: (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI,
        x: (p.x + q.x) / 2,
        y: (p.y + q.y) / 2,
      };
    };

    const showGuides = (guides: Guide[]) => {
      const key = guides.map((g) => g.axis + g.pos.toFixed(1)).join();
      if (key === lineKey) return;
      // Um toque leve quando encosta numa linha nova.
      if (key && key.length >= lineKey.length) toque();
      lineKey = key;
      onGuides(guides);
    };
    const levelGuides = (rotate: number, at: { x: number; y: number; w: number; h: number }): Guide[] => {
      if (rotate % 90 !== 0) return [];
      return rotate % 180 === 0 ? [{ axis: "h", pos: at.y + at.h / 2 }] : [{ axis: "v", pos: at.x + at.w / 2 }];
    };
    /** Encaixe pela caixa que envolve o elemento (girado ou não); solto da folha enquanto o dedo está nela. */
    const place = (size: { w: number; h: number }, nx: number, ny: number, free: boolean) => {
      const around = rotatedSize(size, from.rotate, pw / ph);
      const ox = (size.w - around.w) / 2;
      const oy = (size.h - around.h) / 2;
      const s = snapBlock(around, others, nx + ox, ny + oy, undefined, snap && !free, false);
      showGuides(free ? [] : s.guides);
      return { x: s.x - ox, y: s.y - oy };
    };
    const wrap = (k: number, w: number, x: number): Partial<TextBlock> =>
      from.isFit ? { maxW: wrapAfter(from.max, from.wrapped, k, w, x) } : {};
    const checkBin = (x: number, y: number) => {
      if (!bin || !binAt) return;
      const bx = binAt.left + binAt.width / 2;
      const by = binAt.top + binAt.height / 2;
      const near = Math.hypot(x - bx, y - by);
      // Elemento no pé da folha: a alça já nasce perto da lixeira. Ela só vale depois que o dedo saiu dali.
      if (near > 64) binReady = true;
      const on = binReady && near < (overBin ? 64 : 46);
      if (on !== overBin) {
        overBin = on;
        bin.classList.toggle("is-sobre", on);
        toque(on ? "medio" : "leve");
        if (!on) setTrash(null);
      }
      if (on) {
        const zoom = pw / page.clientWidth;
        const now = { ...from, ...liveRef.current };
        setTrash({
          x: (bx - (pl + ((now.x + now.w / 2) / 100) * pw)) / zoom,
          y: (by - (pt + ((now.y + now.h / 2) / 100) * ph)) / zoom,
        });
      }
    };

    const apply = () => {
      const p = fingers.get(main);
      if (!p) return;
      const dx = p.x - startX;
      const dy = p.y - startY;
      if (!moved && kind !== "pinch" && Math.hypot(dx, dy) < 4) return;
      if (!moved) {
        moved = true;
        setGestureKind(kind);
      }
      setGesture((kind === "move" || kind === "pinch") && bin ? "mover" : "ajustar");
      let next: Partial<TextBlock>;
      if (kind === "pinch" && second !== null) {
        // Dois dedos, como nos stories: o elemento fica preso aos dedos (aumenta, gira e anda junto).
        const now = pair();
        const rotate = snapRotation(from.rotate + now.angle - pinch.angle, true);
        const wanted = now.dist / pinch.dist;
        const s = isObject
          ? { k: Math.min(200 / from.w, Math.max(5 / from.w, wanted)) }
          : ((t) => ({ k: t.size / from.size, size: t.size }))(scaleText(from, wanted));
        const w = from.w * s.k;
        const h = from.h * s.k;
        const a = ((rotate - from.rotate) * Math.PI) / 180;
        const vx = pl + ((from.x + from.w / 2) / 100) * pw - pinch.x;
        const vy = pt + ((from.y + from.h / 2) / 100) * ph - pinch.y;
        const cx = now.x + s.k * (vx * Math.cos(a) - vy * Math.sin(a));
        const cy = now.y + s.k * (vx * Math.sin(a) + vy * Math.cos(a));
        const at = { x: ((cx - pl) / pw) * 100 - w / 2, y: ((cy - pt) / ph) * 100 - h / 2 };
        next = { ...at, w, h, rotate, ...("size" in s ? { size: s.size } : {}), ...wrap(s.k, w, at.x) };
        showGuides(levelGuides(rotate, { ...at, w, h }));
        checkBin(now.x, now.y);
      } else if (kind === "move") {
        checkBin(p.x, p.y);
        const at = place(from, from.x + (dx / pw) * 100, from.y + (dy / ph) * 100, overBin || Boolean(last?.altKey));
        next = { ...at, ...wrap(1, from.w, at.x) };
      } else if (kind === "rotate") {
        const a0 = Math.atan2(startY - mid.y, startX - mid.x);
        const a1 = Math.atan2(p.y - mid.y, p.x - mid.x);
        const deg = from.rotate + ((a1 - a0) * 180) / Math.PI;
        const rotate = last?.shiftKey ? snapRotation(Math.round(deg / 15) * 15, false) : snapRotation(deg, true);
        next = { rotate };
        showGuides(levelGuides(rotate, from));
      } else if (kind !== "pinch") {
        const corner = kind.length === 2;
        if (!isObject && corner) {
          // Canto do texto: a letra cresce junto com a caixa; o canto oposto fica parado.
          const r = resizeBox(from, kind, dx, dy, pw, ph, { keepRatio: true, minPct: 1 });
          const size = scaleText(from, r.w / from.w).size;
          const k = size / from.size;
          const back = resizeBox({ ...from }, kind, ...cornerDelta(kind, from, k, pw, ph), pw, ph, { keepRatio: true, minPct: 0.5 });
          next = { size, w: back.w, h: back.h, x: back.x, y: back.y, ...wrap(k, back.w, back.x) };
        } else {
          // Adesivo/foto mantém a proporção nos cantos (Shift solta).
          const r = resizeBox(from, kind, dx, dy, pw, ph, { keepRatio: isObject && !last?.shiftKey, minPct: isObject ? 4 : 8 });
          // Lado do texto: muda só a largura; a altura acompanha as linhas.
          next = isObject
            ? { x: r.x, y: r.y, w: r.w, h: r.h }
            : { x: r.x, y: from.rotate ? r.y : from.y, w: r.w, h: 1, fit: false, maxW: undefined };
        }
      } else return;
      liveRef.current = { ...liveRef.current, ...next };
      setLive(liveRef.current);
    };

    const schedule = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(() => {
          frame = 0;
          apply();
        });
      }
    };

    const addSecond = (f: Finger, fresh = false) => {
      second = f.id;
      fingers.set(f.id, { x: f.x, y: f.y });
      if (!fresh) from = snapshot();
      pinch = pair();
      kind = "pinch";
      setGestureKind("pinch");
    };

    const onDown = (ev: PointerEvent) => {
      if (ev.pointerType !== "touch" || second !== null || ev.pointerId === main || kind === "pinch") return;
      ev.stopPropagation();
      // Num elemento pequeno o primeiro dedo da pinça cai numa alça: o que ela esticou até aqui não vale.
      const onHandle = kind !== "move" && kind !== "rotate";
      if (onHandle) {
        liveRef.current = null;
        setLive(null);
      }
      addSecond({ id: ev.pointerId, x: ev.clientX, y: ev.clientY }, onHandle);
    };

    const onMove = (ev: PointerEvent) => {
      if (!fingers.has(ev.pointerId)) return;
      fingers.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
      last = ev;
      schedule();
    };

    const detach = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
      stopGesture.current = null;
      holding = false;
      bin?.classList.remove("is-sobre");
      setTrash(null);
      setGesture(null);
    };

    function finish(ev: PointerEvent) {
      if (!fingers.has(ev.pointerId)) return;
      if (kind === "pinch" && second !== null && moved && !overBin) {
        // Tirou um dos dedos: o outro continua arrastando dali.
        if (frame) apply();
        fingers.delete(ev.pointerId);
        if (ev.pointerId === main) main = second;
        second = null;
        const p = fingers.get(main)!;
        from = snapshot();
        mid = center();
        startX = p.x;
        startY = p.y;
        kind = "move";
        setGestureKind("move");
        return;
      }
      if (frame) apply();
      const drop = moved && overBin;
      detach();
      showGuides([]);
      setGestureKind(null);
      const result = liveRef.current;
      liveRef.current = null;
      setLive(null);
      if (drop) {
        onRemove();
        return;
      }
      if (moved && result) {
        // Guarda a altura que o texto realmente ocupa depois de quebrar as linhas.
        if (!isObject) result.h = Math.round((el!.offsetHeight / page!.clientHeight) * 1000) / 10;
        const size = { w: result.w ?? from.w, h: result.h ?? from.h };
        onChange({ ...result, ...clampBlockPosition(size, result.x ?? from.x, result.y ?? from.y) });
        return;
      }
      // Toque sem arrastar: no celular já entra no modo digitar (um toque só); no mouse,
      // o primeiro clique seleciona e o segundo escreve. Texto ainda vazio já abre no primeiro.
      if (!moved && kind0 === "move" && !wasEditing && !isObject && ev.type === "pointerup" && (wasActive || ev.pointerType !== "mouse" || !block.text.trim())) {
        // Foca ainda dentro do gesto: o iPhone só abre o teclado assim.
        const t = textRef.current;
        if (t) {
          t.contentEditable = "true";
          try {
            t.focus({ preventScroll: true });
          } catch {
            /* foco volta no efeito abaixo */
          }
        }
        onEdit();
      }
    }

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    stopGesture.current = () => {
      detach();
      liveRef.current = null;
    };
    if (other) addSecond(other);
  }

  useEffect(() => {
    if (editing && textRef.current) {
      typed.current = false;
      textRef.current.innerText = block.text || "";
      textRef.current.focus({ preventScroll: true });
      // Cursor no fim do texto.
      const sel = window.getSelection();
      if (sel) {
        const range = document.createRange();
        range.selectNodeContents(textRef.current);
        range.collapse(false);
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  }, [editing]);

  return (
    <div
      ref={box}
      data-bloco={block.id}
      className={cn(
        "canva-box",
        active && "is-active",
        editing && "is-editing",
        isObject ? "is-sticker" : "is-text",
        live && "is-dragging",
        trash && "is-lixo",
        gesture && `is-gesto-${gesture.length < 3 ? "tamanho" : gesture}`,
        fit && "is-fit",
      )}
      style={{
        left: `${shown.x}%`,
        top: `${shown.y}%`,
        // Texto ajustado: largura do conteúdo até a margem da folha, altura automática.
        // Texto antigo (sem "fit"): largura fixa e h como mínimo. Adesivo: caixa fixa.
        ...(fit
          ? { width: "max-content", maxWidth: `${fitMaxWidth(shown)}%` }
          : isObject
            ? { width: `${shown.w}%`, height: `${shown.h}%` }
            : { width: `${shown.w}%`, minHeight: `${shown.h}%` }),
        transform: shown.rotate ? `rotate(${shown.rotate}deg)` : undefined,
        translate: trash ? `${trash.x.toFixed(1)}px ${trash.y.toFixed(1)}px` : undefined,
      }}
      onPointerDown={(e) => {
        if (editing) {
          // Em modo digitar, o clique no bloco não inicia arraste nem tira a seleção.
          e.stopPropagation();
          return;
        }
        begin("move", e);
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onEdit();
      }}
    >
      {block.voz || block.carrossel ? (
        <BlocoVivo block={shown} editando />
      ) : isObject ? (
        <FotoDaCarta
          src={block.src ?? ""}
          alt=""
          className="canva-box-sticker"
          draggable={false}
          style={block.flipX ? { transform: "scaleX(-1)" } : undefined}
        />
      ) : (
        <div
          ref={textRef}
          className="canva-box-text"
          data-placeholder="Escreva aqui…"
          contentEditable={editing}
          autoCapitalize="sentences"
          spellCheck
          suppressContentEditableWarning
          onPointerDown={(e) => {
            if (editing) e.stopPropagation();
          }}
          onInput={(e) => {
            // Um passo de desfazer por sessão de digitação, não um por tecla.
            onChange({ text: (e.currentTarget as HTMLDivElement).innerText }, !typed.current);
            typed.current = true;
          }}
          style={{
            fontFamily: font,
            fontSize: blockFontSize(shown.size),
            fontWeight: block.weight || 400,
            fontStyle: block.italic ? "italic" : "normal",
            textDecoration: block.underline ? "underline" : "none",
            textAlign: block.align || "left",
            color,
            lineHeight: block.lineHeight || 1.35,
            letterSpacing: `${block.letterSpacing || 0}em`,
            justifyContent: block.valign === "middle" ? "center" : block.valign === "bottom" ? "flex-end" : "flex-start",
          }}
        >
          {editing ? null : block.text || "Digite aqui"}
        </div>
      )}
      {/* Puxadores também enquanto digita: no celular um toque já escreve, e dá para
          redimensionar ou girar sem sair do texto. */}
      {active ? (
        <>
          {(block.kind === "voz" ? VOICE_HANDLES : isObject ? RESIZE_HANDLES : TEXT_HANDLES).map((h) => (
            <i
              key={h}
              className={cn("canva-handle", `is-${h}`)}
              aria-hidden="true"
              onPointerDown={(e) => begin(h, e)}
            />
          ))}
          {/* Alças grandes, como num app: perto do pé da folha elas passam para cima do texto. */}
          <span className={cn("canva-alcas", shown.y + shown.h > 86 && "is-acima")}>
            <i className="canva-alca is-mover" aria-hidden="true" title="Mover" onPointerDown={(e) => begin("move", e)}>
              <Move size={17} />
            </i>
            <i className="canva-alca is-girar" aria-hidden="true" title="Girar" onPointerDown={(e) => begin("rotate", e)}>
              <RotateCw size={17} />
            </i>
          </span>
        </>
      ) : null}
    </div>
  );
}

/** Quanto o canto precisa andar (px da tela) para a caixa crescer exatamente `k` vezes. */
function cornerDelta(handle: ResizeHandle, box: BlockBox, k: number, pageW: number, pageH: number): [number, number] {
  const lx = (handle.includes("w") ? -1 : 1) * (box.w / 100) * pageW * (k - 1);
  const ly = (handle.includes("n") ? -1 : 1) * (box.h / 100) * pageH * (k - 1);
  const a = (box.rotate * Math.PI) / 180;
  return [lx * Math.cos(a) - ly * Math.sin(a), lx * Math.sin(a) + ly * Math.cos(a)];
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
