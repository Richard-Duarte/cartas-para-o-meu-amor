import { EDITOR_FONTS } from "@/lib/pages";

/**
 * Fontes das cartas. A página só traz as da interface; as da carta são baixadas quando
 * alguma folha usa (ou quando o editor abre), sem travar a primeira pintura.
 */
const SPEC: Record<string, string> = {
  "Baloo 2": "wght@400;700",
  Caveat: "wght@400;500;700",
  Cinzel: "wght@400;600",
  "Cinzel Decorative": "wght@400;700",
  "Cabin Sketch": "wght@400;700",
  Comfortaa: "wght@400;700",
  "Cormorant Garamond": "ital,wght@0,400;0,500;0,700;1,500",
  "DM Sans": "ital,wght@0,400;0,700;1,400",
  "Dancing Script": "wght@400;700",
  "EB Garamond": "ital,wght@0,400;0,600;1,400",
  Figtree: "wght@400;600;700",
  Fraunces: "ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,700;1,9..144,500",
  Kalam: "wght@400;700",
  Karla: "ital,wght@0,400;0,700;1,400",
  "Libre Baskerville": "ital,wght@0,400;0,700;1,400",
  Lora: "ital,wght@0,400;0,600;1,400",
  Nunito: "ital,wght@0,400;0,700;1,400",
  Outfit: "wght@400;600;700",
  "Playfair Display": "ital,wght@0,400;0,700;1,400",
  Quicksand: "wght@400;600;700",
  Spectral: "ital,wght@0,400;0,600;1,400",
  Tangerine: "wght@400;700",
};
/** Já vêm com a página (ver __root.tsx). */
const WITH_PAGE = new Set(["Fraunces", "Cormorant Garamond", "Figtree"]);
const known = new Set(EDITOR_FONTS.map((f) => familyOf(f.id)));
const asked = new Map<string, Promise<void>>();

function familyOf(css: string) {
  return css.split(",")[0].replace(/["']/g, "").trim();
}

/** Pede as famílias que ainda não vieram. Resolve quando a folha de estilo delas chegou. */
export function ensureLetterFonts(families: (string | undefined | null)[]): Promise<void> {
  if (typeof document === "undefined") return Promise.resolve();
  const names = [...new Set(families.filter(Boolean).map((f) => familyOf(f as string)))].filter((n) => known.has(n) && !WITH_PAGE.has(n));
  const fresh = names.filter((n) => !asked.has(n));
  for (let i = 0; i < fresh.length; i += 16) {
    const lot = fresh.slice(i, i + 16);
    const p = new Promise<void>((done) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?${lot.map((n) => `family=${n.replace(/ /g, "+")}${SPEC[n] ? `:${SPEC[n]}` : ""}`).join("&")}&display=swap`;
      link.onload = () => done();
      link.onerror = () => done();
      document.head.appendChild(link);
    });
    for (const n of lot) asked.set(n, p);
  }
  return Promise.all(names.map((n) => asked.get(n))).then(() => undefined);
}

/** Folha de estilo + arquivos das fontes usadas numa carta, prontos para medir e desenhar. */
export async function loadLetterFonts(families: (string | undefined | null)[]) {
  await ensureLetterFonts(families);
  if (typeof document === "undefined" || !document.fonts) return;
  await Promise.all(
    [...new Set(families.filter(Boolean) as string[])].map((f) => document.fonts.load(`24px "${familyOf(f)}"`, "Amor ção").catch(() => undefined)),
  );
}
