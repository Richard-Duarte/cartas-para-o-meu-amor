"use client";

import { useEffect } from "react";

const CAMPO = "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=range]):not([type=color]), textarea, select";

/** O campo que vem depois, no mesmo formulário (ou na mesma tela, quando não há formulário). */
function proximo(el: HTMLElement) {
  const onde = el.closest("form, dialog, main") ?? document.body;
  const campos = [...onde.querySelectorAll<HTMLInputElement>(CAMPO)].filter((c) => !c.disabled && !c.readOnly && c.offsetParent);
  return campos[campos.indexOf(el as HTMLInputElement) + 1] ?? null;
}

/** Teclado do celular: não cobre o campo, e o "Próximo" leva ao campo seguinte. */
export function KeyboardLift() {
  useEffect(() => {
    const root = document.documentElement;
    const dedo = matchMedia("(pointer: coarse)");
    const vv = window.visualViewport;
    let espera = 0;
    // O campo só rola se o teclado ficou por cima dele; se já está à vista, a tela não se mexe.
    const mostrar = () => {
      window.clearTimeout(espera);
      espera = window.setTimeout(() => {
        const el = document.activeElement;
        if (!(el instanceof HTMLElement) || !el.matches(CAMPO) || root.classList.contains("editor-app")) return;
        const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
        el.scrollIntoView({ block: "nearest", inline: "nearest", behavior: calma ? "auto" : "smooth" });
      }, 140);
    };
    const lift = () => {
      const kb = vv ? Math.max(0, window.innerHeight - vv.height - vv.offsetTop) : 0;
      root.style.setProperty("--kb", `${kb}px`);
    };
    const aoMudar = () => {
      lift();
      mostrar();
    };
    const rotulo = (e: Event) => {
      const el = e.target;
      if (!dedo.matches || !(el instanceof HTMLInputElement) || !el.matches(CAMPO) || el.enterKeyHint) return;
      const prox = proximo(el);
      if (prox) el.enterKeyHint = "next";
      else if (!el.form) el.enterKeyHint = "done";
    };
    const onFocus = (e: Event) => {
      rotulo(e);
      mostrar();
    };
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (e.key !== "Enter" || e.isComposing || e.defaultPrevented || !dedo.matches || !(el instanceof HTMLInputElement)) return;
      if (el.enterKeyHint === "next") {
        const prox = proximo(el);
        if (!prox) return;
        e.preventDefault();
        prox.focus();
      } else if (el.enterKeyHint === "done" && !el.form) el.blur();
    };
    vv?.addEventListener("resize", aoMudar);
    vv?.addEventListener("scroll", lift);
    window.addEventListener("resize", lift);
    document.addEventListener("pointerdown", rotulo, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    // O Safari do iPhone só acende o :active dos botões se a página escuta o toque.
    const nada = () => undefined;
    document.addEventListener("touchstart", nada, { passive: true });
    lift();
    return () => {
      document.removeEventListener("touchstart", nada);
      window.clearTimeout(espera);
      vv?.removeEventListener("resize", aoMudar);
      vv?.removeEventListener("scroll", lift);
      window.removeEventListener("resize", lift);
      document.removeEventListener("pointerdown", rotulo, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
    };
  }, []);
  return null;
}
