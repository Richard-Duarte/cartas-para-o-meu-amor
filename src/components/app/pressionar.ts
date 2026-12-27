/**
 * O botão responde no quadro em que o dedo encosta: o :active do celular espera para saber se é
 * rolagem. Aqui vira o atributo data-dedo (app.css); começou a rolar, o navegador cancela e ele solta.
 */
export function ligarPressao() {
  let el: HTMLElement | null = null;
  const solta = () => {
    const antes = el;
    el = null;
    if (antes) window.setTimeout(() => antes !== el && antes.removeAttribute("data-dedo"), 90);
  };
  const aperta = (e: PointerEvent) => {
    if (e.pointerType === "mouse" || !(e.target instanceof Element)) return;
    const alvo = e.target.closest<HTMLElement>("button, a[href], [role=button]");
    if (!alvo || alvo.matches(":disabled, .canva *")) return;
    el = alvo;
    alvo.setAttribute("data-dedo", "");
  };
  document.addEventListener("pointerdown", aperta, { capture: true, passive: true });
  document.addEventListener("pointerup", solta, true);
  document.addEventListener("pointercancel", solta, true);
  return () => {
    document.removeEventListener("pointerdown", aperta, true);
    document.removeEventListener("pointerup", solta, true);
    document.removeEventListener("pointercancel", solta, true);
  };
}
