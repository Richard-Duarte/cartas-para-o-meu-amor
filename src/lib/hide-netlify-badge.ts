/**
 * Esconde o selo flutuante "Powered by Netlify" (mobile e web).
 *
 * Em produção a Netlify injeta `/.netlify/scripts/hud` que cria
 * `<iframe id="nl-badge-frame" title="Powered by Netlify" srcdoc=…>`.
 * Não tem `src` externo — por isso o seletor antigo falhava.
 */

const HIDDEN = "data-cartas-hide-netlify";

export type NetlifyBadgeHints = {
  id?: string;
  title?: string;
  href?: string;
  className?: string;
  text?: string;
  alt?: string;
  src?: string;
  hasSrcDoc?: boolean;
  position?: string;
  parentPosition?: string;
  parentChildCount?: number;
  hasDeployId?: boolean;
  isAnchor?: boolean;
  isIframe?: boolean;
};

/** Regra pura — usada no DOM e no teste de regressão. */
export function matchesNetlifyBadge(h: NetlifyBadgeHints): boolean {
  const id = (h.id || "").toLowerCase();
  const title = (h.title || "").toLowerCase();
  const href = (h.href || "").toLowerCase();
  const className = (h.className || "").toLowerCase();
  const text = (h.text || "").replace(/\s+/g, " ").trim().toLowerCase();
  const alt = (h.alt || "").toLowerCase();
  const src = (h.src || "").toLowerCase();
  const pos = (h.position || "").toLowerCase();
  const parentPos = (h.parentPosition || "").toLowerCase();

  // Iframe oficial do HUD da Netlify (free tier).
  if (id === "nl-badge-frame" || id.includes("nl-badge")) return true;
  if (h.isIframe && title.includes("powered by netlify")) return true;
  if (h.isIframe && h.hasSrcDoc && title.includes("netlify")) return true;

  const mentionsNetlify =
    href.includes("netlify.com") ||
    href.includes("netlify.app") ||
    id.includes("netlify") ||
    className.includes("netlify") ||
    className.includes("nl-badge") ||
    text.includes("powered by netlify") ||
    text.includes("deploys by netlify") ||
    alt.includes("netlify") ||
    src.includes("netlify.com") ||
    title.includes("netlify") ||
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

  return (
    id.includes("netlify-badge") ||
    className.includes("netlify-badge") ||
    className.includes("nl-badge")
  );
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
    id: el.id || "",
    title: el.getAttribute("title") || "",
    href: el.getAttribute("href") || "",
    className: String(el.className || ""),
    text: el.textContent || "",
    alt: img?.alt || "",
    src:
      img instanceof HTMLImageElement
        ? img.src || img.getAttribute("src") || ""
        : el instanceof HTMLIFrameElement
          ? el.getAttribute("src") || ""
          : "",
    hasSrcDoc:
      el instanceof HTMLIFrameElement &&
      Boolean(el.getAttribute("srcdoc") || el.srcdoc),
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
  el.style.setProperty("width", "0", "important");
  el.style.setProperty("height", "0", "important");
  el.setAttribute("hidden", "");
  el.setAttribute("aria-hidden", "true");
}

function hideBadgeTree(el: Element) {
  if (!(el instanceof HTMLElement)) return;
  if (!looksLikeNetlifyBadge(el)) return;
  hide(el);
}

function scan(root: ParentNode = document) {
  const byId = document.getElementById("nl-badge-frame");
  if (byId) hide(byId);

  const candidates = root.querySelectorAll(
    [
      "#nl-badge-frame",
      "iframe[title*='Netlify' i]",
      "iframe[title*='Powered by' i]",
      "iframe[id*='nl-badge' i]",
      "iframe[srcdoc*='nl-badge']",
      "a[href*='netlify.com']",
      "a[href*='netlify.app']",
      "iframe[src*='netlify.com']",
      "iframe[src*='netlify.app']",
      "#netlify-badge",
      "[id*='netlify-badge' i]",
      "[class*='netlify-badge' i]",
      "[class*='nl-badge' i]",
      "[data-netlify-deploy-id]",
      "script[src*='/.netlify/scripts/hud']",
      "script[data-nf-variant]",
    ].join(","),
  );
  for (const el of candidates) {
    if (el.tagName === "SCRIPT") {
      // Impede reexecução / remove o injetor do HUD.
      el.remove();
      continue;
    }
    hideBadgeTree(el);
  }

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
        if (node.id === "nl-badge-frame" || node.tagName === "IFRAME") {
          hideBadgeTree(node);
        }
        if (
          node.tagName === "SCRIPT" &&
          ((node.getAttribute("src") || "").includes("/.netlify/scripts/hud") ||
            node.hasAttribute("data-nf-variant"))
        ) {
          node.remove();
          continue;
        }
        hideBadgeTree(node);
        scan(node);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
  });

  const t1 = window.setTimeout(() => scan(), 200);
  const t2 = window.setTimeout(() => scan(), 1000);
  const t3 = window.setTimeout(() => scan(), 3000);

  return () => {
    observer.disconnect();
    window.clearTimeout(t1);
    window.clearTimeout(t2);
    window.clearTimeout(t3);
  };
}
