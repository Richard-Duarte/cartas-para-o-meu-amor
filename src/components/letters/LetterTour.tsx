"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TOUR_EVENT, tourSeen, tourSkip, tourWants } from "@/lib/tour";
import "./letter-tour.css";

type Tip = {
  at: string[];
  title: string;
  text: string;
  /** Fica guardada enquanto isto estiver na tela (ex.: o seletor de papel, que cobre a folha). */
  after?: string;
};

/** Uma lista curta por passo. `at`: o primeiro elemento visível da lista é o destacado. */
const TIPS: Record<number, Tip[]> = {
  1: [
    { at: [".pay-card-form"], title: "Comece pelos nomes", text: "Quem escreve e quem recebe. Os dois nomes vão no envelope." },
    { at: [".write-steps"], title: "São sete passos", text: "Você pode voltar a qualquer passo já feito. O texto fica salvo neste aparelho." },
  ],
  2: [
    { at: [".canva-picker-grid", ".canva-thumbs"], title: "Escolha o papel", text: "Toque em um papel para ver a sua carta nele. O preço aparece embaixo, e há papéis grátis." },
    { at: [".canva-page"], after: ".canva-picker", title: "Escreva na folha", text: "Toque no texto para escrever. Arraste para mudar de lugar e puxe os cantos para mudar o tamanho." },
    { at: [".canva-rail", ".canva-tabbar", ".canva-dock-tabs"], after: ".canva-picker", title: "Enfeite", text: "Aqui ficam os adesivos, as suas fotos, o carrossel e o recado de voz." },
    { at: [".canva-share", ".canva-tabbar-next"], after: ".canva-picker", title: "Terminou de escrever?", text: "Siga por este botão. Dá para voltar e mudar o texto antes de pagar." },
  ],
  3: [
    { at: [".estudio-palco"], title: "Este é o seu envelope", text: "Arraste para girar. O mensageiro entrega exatamente o que aparece aqui." },
    { at: [".estudio-abas"], title: "Envelope, selo e abertura", text: "Na aba Abertura você escolhe se a carta já sai escrita ou se ela se constrói na frente de quem recebe." },
    { at: [".estudio-ver"], title: "Veja antes de enviar", text: "Toque para assistir à abertura com o seu texto de verdade." },
  ],
  4: [
    { at: [".surpresas"], title: "Quer juntar uma surpresa?", text: "Uma música que toca quando a carta abre, ou um vídeo com as fotos de vocês. É opcional: dá para seguir sem nada." },
  ],
  5: [{ at: [".messenger-picker", ".write-main"], title: "Quem vai levar?", text: "Cada mensageiro anda na velocidade real do bicho. O avião chega antes, e a tartaruga pede paciência." }],
  6: [
    { at: ["[data-tour='endereco']"], title: "De onde sai, onde chega", text: "Com o CEP, a rua se completa. É essa rota que os dois vão acompanhar no mapa." },
    { at: ["[data-tour='envio']"], title: "Tem dia marcado?", text: "Você pode escolher a data em que a carta chega." },
    { at: [".write-actions-inline", ".app-actionbar"], title: "Último passo", text: "Na próxima tela você confere tudo, item por item, antes de pagar." },
  ],
};

function visible(selectors: string[]) {
  for (const s of selectors)
    for (const el of document.querySelectorAll<HTMLElement>(s)) {
      const r = el.getBoundingClientRect();
      if (r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== "hidden") return el;
    }
  return null;
}

export function LetterTour({ step, isNew }: { step: number; isNew: boolean }) {
  const [i, setI] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const tips = TIPS[step] ?? [];
  const tip = tips[i];
  const back = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setI(-1);
    // Espera a tela do passo assentar antes de apontar para ela.
    const t = window.setTimeout(() => tourWants(step, isNew) && setI(0), 900);
    const again = () => setI(0);
    window.addEventListener(TOUR_EVENT, again);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(TOUR_EVENT, again);
    };
  }, [step, isNew]);

  /** Fecha e devolve o foco a quem estava com ele antes das dicas. */
  const close = useCallback(() => {
    setI(-1);
    // As dicas rolam a tela: no fim, a pessoa volta ao começo do passo.
    window.scrollTo({ top: 0, behavior: "auto" });
    const el = back.current;
    back.current = null;
    if (el?.isConnected) el.focus({ preventScroll: true });
  }, []);
  const skip = useCallback(() => {
    tourSkip();
    close();
  }, [close]);
  const next = useCallback(() => {
    // Dica de algo que não está nesta tela (ex.: endereço, numa resposta) é pulada.
    let n = i + 1;
    while (n < tips.length && !tips[n].after && !visible(tips[n].at)) n++;
    if (n < tips.length) setI(n);
    else {
      tourSeen(step);
      close();
    }
  }, [i, tips, step, close]);
  useEffect(() => {
    if (tip && !tip.after && !visible(tip.at)) next();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tip]);

  useLayoutEffect(() => {
    const host = box.current;
    if (!tip || !host || !card.current || !ring.current) return;
    try {
      host.showPopover();
    } catch {
      /* navegador antigo: vale o z-index */
    }
    let raf = 0;
    let last = "";
    let hidden = false;
    const had = document.activeElement;
    if (!back.current && had instanceof HTMLElement && !host.contains(had)) back.current = had;
    let moved: HTMLElement | null = null;
    const place = () => {
      raf = requestAnimationFrame(place);
      const covered = Boolean(tip.after && document.querySelector(tip.after));
      host.style.visibility = covered ? "hidden" : "";
      if (covered) {
        hidden = true;
        return;
      }
      if (hidden) {
        hidden = false;
        card.current?.focus({ preventScroll: true });
      }
      const el = visible(tip.at);
      const c = card.current;
      const g = ring.current;
      if (!c || !g) return;
      const W = window.innerWidth;
      const H = window.innerHeight;
      if (el && el !== moved) {
        moved = el;
        const r = el.getBoundingClientRect();
        if (r.top < 70 || r.bottom > H - 40) el.scrollIntoView({ block: r.height > H * 0.6 ? "start" : "center", behavior: "auto" });
      }
      const r = el?.getBoundingClientRect() ?? new DOMRect(W / 2, H / 3, 0, 0);
      const top = Math.max(6, r.top - 6);
      const left = Math.max(6, r.left - 6);
      const right = Math.min(W - 6, r.right + 6);
      const bottom = Math.min(H - 6, r.bottom + 6);
      const cw = c.offsetWidth;
      const ch = c.offsetHeight;
      const key = [top, left, right, bottom, cw, ch, W, H].map(Math.round).join();
      if (key === last) return;
      last = key;
      g.style.cssText = `top:${top}px;left:${left}px;width:${Math.max(0, right - left)}px;height:${Math.max(0, bottom - top)}px;opacity:${el ? 1 : 0}`;
      // Embaixo, em cima, ao lado; se nada couber, encostado no rodapé.
      let y = bottom + 12;
      let x = Math.min(Math.max(12, (left + right) / 2 - cw / 2), W - cw - 12);
      if (y + ch > H - 12) y = top - 12 - ch;
      if (y < 12) {
        y = Math.min(Math.max(12, top), H - ch - 12);
        if (right + 12 + cw < W - 12) x = right + 12;
        else if (left - 12 - cw > 12) x = left - 12 - cw;
        else y = H - ch - 16;
      }
      c.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    place();
    card.current.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !hidden) skip();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey);
    };
  }, [tip, skip]);

  if (!tip) return null;
  return createPortal(
    <div ref={box} popover="manual" className="tour">
      <div ref={ring} className="tour-foco" aria-hidden="true" />
      <div ref={card} className="tour-carta" role="dialog" aria-labelledby="tour-titulo" aria-describedby="tour-texto" tabIndex={-1} key={i}>
        <h2 id="tour-titulo">{tip.title}</h2>
        <p id="tour-texto">{tip.text}</p>
        <div className="tour-acoes">
          <button type="button" className="tour-pular" onClick={skip}>
            Pular tutorial
          </button>
          {i > 0 ? (
            <button type="button" className="tour-voltar" onClick={() => setI(i - 1)}>
              Voltar
            </button>
          ) : null}
          <button type="button" className="tour-ir" onClick={next}>
            {i + 1 < tips.length && !(tips[i + 1].after && !tip.after && document.querySelector(tips[i + 1].after ?? "")) ? "Próxima dica" : "Entendi"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
