/**
 * Esconde o selo flutuante "Powered by Netlify" em qualquer viewport
 * (mobile e web), sem mexer na posição dos componentes do app.
 *
 * A Netlify injeta o badge depois do load; por isso o observer.
 */

const HIDDEN = "data-cartas-hide-netlify";

export type NetlifyBadgeHints = {
  href?: string;
  id?: string;
  className?: string;
  text?: string;
  alt?: string;
  src?: string;
  position?: string;
  parentPosition?: string;
  parentChildCount?: number;
  hasDeployId?: boolean;
  isAnchor?: boolean;
  isIframe?: boolean;
};

/** Regra pura — usada no DOM e no teste de regressão. */
export function matchesNetlifyBadge(h: NetlifyBadgeHints): boolean {
  const href = (h.href || "").toLowerCase();
  const id = (h.id || "").toLowerCase();
  const className = (h.className || "").toLowerCase();
  const text = (h.text || "").replace(/\s+/g, " ").trim().toLowerCase();
  const alt = (h.alt || "").toLowerCase();
  const src = (h.src || "").toLowerCase();
  const pos = (h.position || "").toLowerCase();
  const parentPos = (h.parentPosition || "").toLowerCase();

  const mentionsNetlify =
    href.includes("netlify.com") ||
    href.includes("netlify.app") ||
    id.includes("netlify") ||
    className.includes("netlify") ||
    text.includes("powered by netlify") ||
    text.includes("deploys by netlify") ||
    alt.includes("netlify") ||
    src.includes("netlify.com") ||
    Boolean(h.hasDeployId);

  if (!mentionsNetlify) return false;

  if (pos === "fixed" || pos === "sticky") return true;

  if (
    h.isAnchor &&
    (parentPos === "fixed" || parentPos === "sticky") &&
    (h.parentChildCount ?? 0) <= 3
  ) {
    return true;
  }

  if (h.isIframe && (src.includes("netlify.com") || src.includes("netlify.app"))) {
    return true;
  }

  return id.includes("netlify-badge") || className.includes("netlify-badge");
}

function readPosition(el: HTMLElement): string {
  const inline = el.style.position;
  if (inline) return inline;
  if (typeof getComputedStyle !== "function") return "";
  try {
    return getComputedStyle(el).position || "";
  } catch {
    return "";
  }
}

function hintsFromElement(el: Element): NetlifyBadgeHints | null {
  if (!(el instanceof HTMLElement)) return null;

  const img =
    el instanceof HTMLImageElement ? el : el.querySelector("img");
  const parent = el.parentElement;
  const parentPos = parent instanceof HTMLElement ? readPosition(parent) : "";

  return {
    href: el.getAttribute("href") || "",
    id: el.id || "",
    className: String(el.className || ""),
    text: el.textContent || "",
    alt: img?.alt || "",
    src:
      img instanceof HTMLImageElement
        ? img.src || img.getAttribute("src") || ""
        : el instanceof HTMLIFrameElement
          ? el.getAttribute("src") || ""
          : "",
    position: readPosition(el),
    parentPosition: parentPos,
    parentChildCount: parent?.childElementCount ?? 0,
    hasDeployId: el.hasAttribute("data-netlify-deploy-id"),
    isAnchor: el.tagName === "A",
    isIframe: el.tagName === "IFRAME",
  };
}

function looksLikeNetlifyBadge(el: Element): boolean {
  const hints = hintsFromElement(el);
  return hints ? matchesNetlifyBadge(hints) : false;
}

function hide(el: HTMLElement) {
  if (el.getAttribute(HIDDEN) === "1") return;
  el.setAttribute(HIDDEN, "1");
  el.style.setProperty("display", "none", "important");
  el.style.setProperty("visibility", "hidden", "important");
  el.style.setProperty("opacity", "0", "important");
  el.style.setProperty("pointer-events", "none", "important");
}

function hideBadgeTree(el: Element) {
  if (!(el instanceof HTMLElement)) return;
  if (!looksLikeNetlifyBadge(el)) return;

  hide(el);
  const parent = el.parentElement;
  if (
    parent &&
    parent !== document.body &&
    parent !== document.documentElement &&
    looksLikeNetlifyBadge(parent)
  ) {
    hide(parent);
  }
}

function scan(root: ParentNode = document) {
  const candidates = root.querySelectorAll(
    [
      "a[href*='netlify.com']",
      "a[href*='netlify.app']",
      "iframe[src*='netlify.com']",
      "iframe[src*='netlify.app']",
      "#netlify-badge",
      "[id*='netlify-badge' i]",
      "[class*='netlify-badge' i]",
      "[data-netlify-deploy-id]",
      "img[alt*='Netlify' i]",
      "img[src*='netlify.com']",
    ].join(","),
  );
  for (const el of candidates) hideBadgeTree(el);

  for (const el of document.body?.children || []) {
    if (!(el instanceof HTMLElement)) continue;
    if (el.getAttribute(HIDDEN) === "1") continue;
    if (looksLikeNetlifyBadge(el)) hide(el);
  }
}

/** Instala o hide global (web + mobile). Retorna cleanup. */
export function hideNetlifyBadge(): () => void {
  if (typeof document === "undefined") return () => {};

  scan();

  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      for (const node of m.addedNodes) {
        if (!(node instanceof Element)) continue;
        hideBadgeTree(node);
        scan(node);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  const t1 = window.setTimeout(() => scan(), 500);
  const t2 = window.setTimeout(() => scan(), 2000);

  return () => {
    observer.disconnect();
    window.clearTimeout(t1);
    window.clearTimeout(t2);
  };
}
