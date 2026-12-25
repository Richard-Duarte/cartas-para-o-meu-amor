/**
 * Toque leve no aparelho, como nos apps: encaixou numa guia, trocou de cena, apagou, enviou.
 * Android usa a vibração curta. No iPhone (iOS 18+) o interruptor nativo do Safari dá o mesmo toque
 * do sistema; onde nada disso existe, não acontece nada.
 */
export function toque(forca: "leve" | "medio" = "leve") {
  if (typeof document === "undefined") return;
  try {
    if (typeof navigator.vibrate === "function") {
      navigator.vibrate(forca === "leve" ? 8 : 18);
      return;
    }
    if (!/iP(hone|ad|od)/.test(navigator.userAgent)) return;
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
  } catch {
    /* sem toque: o gesto funciona igual */
  }
}
