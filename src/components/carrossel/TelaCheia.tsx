import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { urlDaMidia } from "@/lib/midia-local";
import type { FotoCarrossel } from "@/lib/pages";

type Props = { fotos: FotoCarrossel[]; inicio: number; de: DOMRect | null; fontes?: Record<string, string>; onFechar: (i: number) => void };
const CURVA = "cubic-bezier(.32,.72,0,1)";
const limita = (x: number, m: number) => Math.min(m, Math.max(-m, x));

/** Foto grande: passa para os lados, aproxima com dois dedos (ou dois toques) e fecha puxando para baixo. */
export default function TelaCheia({ fotos, inicio, de, fontes, onFechar }: Props) {
  const n = fotos.length;
  const [j, setJ] = useState(inicio);
  const caixa = useRef<HTMLDialogElement>(null);
  const trilho = useRef<HTMLDivElement>(null);
  const fundo = useRef<HTMLDivElement>(null);
  const atual = useRef(j);
  atual.current = j;
  const qual = ((j % n) + n) % n;
  const saindo = useRef(false);
  const calma = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

  const fecha = useCallback(
    (y = 0) => {
      if (saindo.current) return;
      saindo.current = true;
      const t = trilho.current!;
      const ms = calma() ? 100 : 240;
      const aqui = t.style.transform;
      fundo.current?.animate([{ opacity: fundo.current.style.opacity || 1 }, { opacity: 0 }], { duration: ms, fill: "forwards" });
      const a = t.animate([{ transform: aqui, opacity: 1 }, { transform: calma() ? aqui : `${aqui} translateY(${y ? 60 : 0}%) scale(${y ? 0.9 : 0.94})`, opacity: 0 }], { duration: ms, easing: "ease-out", fill: "forwards" });
      a.onfinish = () => onFechar(((atual.current % n) + n) % n);
    },
    [n, onFechar],
  );
  const vai = useCallback((d: number) => {
    if (n < 2 || saindo.current) return;
    setJ((x) => x + d);
  }, [n]);

  useEffect(() => {
    const d = caixa.current!;
    const antes = document.activeElement as HTMLElement | null;
    if (typeof d.showModal === "function") d.showModal();
    else d.setAttribute("open", "");
    const raiz = document.documentElement;
    const rolagem = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    // A foto cresce de onde ela está na folha.
    const img = d.querySelector<HTMLImageElement>("[data-frente] img");
    fundo.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: "ease-out" });
    if (img && de?.width && !calma()) {
      const r = img.getBoundingClientRect();
      const f = fotos[inicio];
      const k = Math.min(r.width / f.w, r.height / f.h);
      const s = Math.max(de.width / (f.w * k), de.height / (f.h * k));
      img.animate(
        [{ transform: `translate(${de.left + de.width / 2 - r.left - r.width / 2}px, ${de.top + de.height / 2 - r.top - r.height / 2}px) scale(${s})`, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: "none", opacity: 1 }],
        { duration: 380, easing: CURVA },
      );
    }
    return () => {
      raiz.style.overflow = rolagem;
      if (d.open && d.close) d.close();
      if (antes?.isConnected) antes.focus({ preventScroll: true });
    };
    // Só na abertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // O trilho anda até a foto da vez.
  useEffect(() => {
    const t = trilho.current!;
    t.style.transition = calma() ? "none" : `transform 0.36s ${CURVA}`;
    t.style.transform = `translate3d(${-j * 100}%, 0, 0)`;
  }, [j]);

  useEffect(() => {
    const d = caixa.current!;
    const dedos = new Map<number, { x: number; y: number }>();
    let g: { x: number; y: number; t: number; eixo: "" | "x" | "y" | "zoom"; dist: number; s: number; tx: number; ty: number; mx: number; my: number } | null = null;
    let z = { s: 1, x: 0, y: 0 };
    let toque = { t: 0, x: 0, y: 0 };
    let alvo: HTMLImageElement | null = null;
    const foto = () => d.querySelector<HTMLImageElement>("[data-frente] img");
    const poe = (anima = false) => {
      if (!alvo) return;
      const [mx, my] = [(alvo.clientWidth * (z.s - 1)) / 2, (alvo.clientHeight * (z.s - 1)) / 2];
      z.x = limita(z.x, mx);
      z.y = limita(z.y, my);
      alvo.style.transition = anima ? `transform 0.28s ${CURVA}` : "none";
      alvo.style.transform = z.s > 1 ? `translate3d(${z.x}px, ${z.y}px, 0) scale(${z.s})` : "";
    };
    const par = () => {
      const [a, b] = [...dedos.values()];
      return { dist: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    };
    const pega = (e: { x: number; y: number }, t: number) => {
      const q = dedos.size > 1 ? par() : { dist: 0, ...e };
      g = { x: q.x, y: q.y, t, eixo: dedos.size > 1 || z.s > 1 ? "zoom" : "", dist: q.dist, s: z.s, tx: z.x, ty: z.y, mx: q.x - innerWidth / 2, my: q.y - innerHeight / 2 };
    };
    const move = (x: number, y: number) => {
      trilho.current!.style.transition = "none";
      trilho.current!.style.transform = `translate3d(calc(${-atual.current * 100}% + ${x}px), ${y}px, 0) scale(${1 - Math.min(0.12, y / 2400)})`;
      fundo.current!.style.opacity = String(1 - Math.min(0.75, y / 420));
    };
    const desce = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button") || saindo.current || e.button) return;
      const f = foto();
      if (f !== alvo) {
        if (alvo) alvo.style.transform = "";
        alvo = f;
        z = { s: 1, x: 0, y: 0 };
      }
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (dedos.size === 2 && g && g.eixo !== "zoom") move(0, 0);
      if (dedos.size < 3) pega({ x: e.clientX, y: e.clientY }, e.timeStamp);
    };
    const anda = (e: PointerEvent) => {
      if (!g || !dedos.has(e.pointerId)) return;
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (g.eixo === "zoom") {
        const q = dedos.size > 1 ? par() : { dist: g.dist, x: e.clientX, y: e.clientY };
        z.s = g.dist && dedos.size > 1 ? Math.min(4, Math.max(1, (g.s * q.dist) / g.dist)) : z.s;
        const k = z.s / g.s;
        z.x = g.mx - (g.mx - g.tx) * k + (q.x - g.x);
        z.y = g.my - (g.my - g.ty) * k + (q.y - g.y);
        return poe();
      }
      const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
      if (!g.eixo && Math.hypot(dx, dy) > 8) g.eixo = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (g.eixo === "x") move(n > 1 ? dx : dx * 0.25, 0);
      if (g.eixo === "y") move(dx * 0.4, Math.max(0, dy));
    };
    const sobe = (e: PointerEvent) => {
      if (!dedos.delete(e.pointerId) || !g) return;
      const { eixo } = g;
      const [dx, dy, dt] = [e.clientX - g.x, e.clientY - g.y, Math.max(1, e.timeStamp - g.t)];
      if (eixo === "zoom") {
        if (dedos.size) return pega([...dedos.values()][0], e.timeStamp);
        if (z.s < 1.05) z = { s: 1, x: 0, y: 0 };
        poe(true);
      }
      g = null;
      const volta = () => {
        const t = trilho.current!;
        t.style.transition = `transform 0.3s ${CURVA}`;
        t.style.transform = `translate3d(${-atual.current * 100}%, 0, 0)`;
        fundo.current!.style.opacity = "";
      };
      if (e.type === "pointercancel") return volta();
      if (eixo === "x") {
        if (n > 1 && (Math.abs(dx) > innerWidth * 0.28 || (Math.abs(dx) > 24 && Math.abs(dx) / dt > 0.35))) vai(dx < 0 ? 1 : -1);
        else volta();
      } else if (eixo === "y") {
        if (dy > 130 || (dy > 40 && dy / dt > 0.5)) fecha(dy);
        else volta();
      } else if (dt < 300 && Math.hypot(dx, dy) < 12) {
        // Dois toques: aproxima ali; de novo, volta.
        if (e.timeStamp - toque.t < 320 && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) < 40) {
          z = z.s > 1 ? { s: 1, x: 0, y: 0 } : { s: 2.4, x: -(e.clientX - innerWidth / 2) * 1.4, y: -(e.clientY - innerHeight / 2) * 1.4 };
          poe(true);
          toque.t = 0;
        } else toque = { t: e.timeStamp, x: e.clientX, y: e.clientY };
      }
    };
    d.addEventListener("pointerdown", desce);
    window.addEventListener("pointermove", anda);
    window.addEventListener("pointerup", sobe);
    window.addEventListener("pointercancel", sobe);
    return () => {
      d.removeEventListener("pointerdown", desce);
      window.removeEventListener("pointermove", anda);
      window.removeEventListener("pointerup", sobe);
      window.removeEventListener("pointercancel", sobe);
    };
  }, [fecha, vai, n]);

  return createPortal(
    <dialog
      ref={caixa}
      className="carr-tela"
      aria-label="Foto em tela cheia"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        fecha();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "ArrowLeft") vai(-1);
        if (e.key === "ArrowRight") vai(1);
      }}
      // O portal devolve os eventos à folha de baixo pela árvore do React.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div ref={fundo} className="tela-fundo" />
      <div ref={trilho} className="tela-trilho">
        {(n > 1 ? [j - 1, j, j + 1] : [j]).map((x) => (
          <Grande key={x} foto={fotos[((x % n) + n) % n]} n={(((x % n) + n) % n) + 1} total={n} fontes={fontes} lugar={x} frente={x === j} />
        ))}
      </div>
      <div className="tela-topo">
        <span aria-live="polite">{n > 1 ? `${qual + 1} de ${n}` : ""}</span>
        <button type="button" aria-label="Fechar" onClick={() => fecha()}>
          <X size={20} />
        </button>
      </div>
      {n > 1 ? (
        <>
          <button type="button" className="tela-lado" style={{ left: "1rem" }} aria-label="Foto anterior" onClick={() => vai(-1)}>
            <ChevronLeft size={22} />
          </button>
          <button type="button" className="tela-lado" style={{ right: "1rem" }} aria-label="Próxima foto" onClick={() => vai(1)}>
            <ChevronRight size={22} />
          </button>
        </>
      ) : null}
    </dialog>,
    document.body,
  );
}

function Grande({ foto, n, total, fontes, lugar, frente }: { foto: FotoCarrossel; n: number; total: number; fontes?: Record<string, string>; lugar: number; frente: boolean }) {
  const [url, setUrl] = useState(fontes?.[foto.id]);
  useEffect(() => {
    let vivo = true;
    if (!fontes?.[foto.id])
      urlDaMidia(foto.id).then(
        (u) => vivo && setUrl(u),
        () => {},
      );
    return () => {
      vivo = false;
    };
  }, [foto.id, fontes]);
  return (
    <div className="tela-foto" style={{ left: `${lugar * 100}%`, right: `${-lugar * 100}%` }} data-frente={frente ? "" : undefined} aria-hidden={!frente}>
      <img src={url} alt={`Foto ${n} de ${total}`} draggable={false} />
    </div>
  );
}
