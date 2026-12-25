import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Carrossel as Dados } from "@/lib/pages";
import { abreFoto, desenhaCarrossel, type Foto } from "./desenho";
import { getLayout } from "./layouts";
import "./carrossel.css";

type Props = { carrossel: Dados; /** No editor: anda, mas o toque é da caixa. */ editando?: boolean };

export default function Carrossel({ carrossel, editando = false }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const vai = useRef<(d: number) => void>(() => {});
  const [parado, setParado] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [agora, setAgora] = useState(0);
  const segue = useRef(!parado);
  const dedo = useRef<{ x: number; y: number } | null>(null);
  const { fotos: lista, layout, segundos } = carrossel;
  const n = lista.length;
  const chave = `${layout}|${segundos}|${lista.map((f) => f.id).join()}`;

  useEffect(() => {
    segue.current = !parado;
  }, [parado]);

  useEffect(() => {
    const c = tela.current;
    const g = c?.getContext("2d");
    if (!c || !g || !n) return;
    const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { id, vizinhas } = getLayout(layout);
    const fotos: Foto[] = Array.from({ length: n }, () => null);
    let vivo = true;
    let pos = 0;
    let quadro = 0;
    let visivel = false;
    let ultima = performance.now();
    const pinta = () => desenhaCarrossel(g, c.width, c.height, fotos, id, pos);
    const traz = (i: number) => {
      for (let d = -vizinhas; d <= Math.max(1, vizinhas) + 1; d++) {
        const j = (((i + d) % n) + n) % n;
        if (fotos[j] === null)
          abreFoto(lista[j].id).then(
            (f) => {
              if (!vivo) return;
              fotos[j] = f;
              if (!quadro) pinta();
            },
            () => undefined,
          );
      }
    };
    const anda = (d: number) => {
      if (quadro) return;
      const de = Math.round(pos);
      const ate = de + d;
      traz(ate);
      const fim = () => {
        pos = ((ate % n) + n) % n;
        ultima = performance.now();
        setAgora(pos);
        pinta();
      };
      if (calmo) return fim();
      const t0 = performance.now();
      const passo = (t: number) => {
        const k = Math.min(1, (t - t0) / 900);
        pos = d > 0 ? de + k : de - k;
        if (k < 1) {
          pinta();
          quadro = requestAnimationFrame(passo);
        } else {
          quadro = 0;
          fim();
        }
      };
      quadro = requestAnimationFrame(passo);
    };
    vai.current = anda;
    const mede = () => {
      const k = Math.min(2.5, window.devicePixelRatio || 1);
      c.width = Math.max(8, Math.round(c.clientWidth * k));
      c.height = Math.max(8, Math.round(c.clientHeight * k));
      if (!quadro) pinta();
    };
    const olho = new ResizeObserver(mede);
    olho.observe(c);
    const vista = new IntersectionObserver(([e]) => {
      visivel = e.isIntersecting;
      ultima = performance.now();
    });
    vista.observe(c);
    traz(0);
    mede();
    const relogio = window.setInterval(() => {
      if (segue.current && visivel && !document.hidden && n > 1 && performance.now() - ultima > segundos * 1000) anda(1);
    }, 200);
    return () => {
      vivo = false;
      cancelAnimationFrame(quadro);
      window.clearInterval(relogio);
      olho.disconnect();
      vista.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  return (
    <div
      className="carrossel"
      role="group"
      aria-roledescription="carrossel"
      aria-label={`Fotos, ${agora + 1} de ${n}`}
      style={editando ? { pointerEvents: "none" } : undefined}
      onPointerDown={(e) => (dedo.current = { x: e.clientX, y: e.clientY })}
      onClickCapture={(e) => {
        const d = dedo.current ? e.clientX - dedo.current.x : 0;
        dedo.current = null;
        if (e.detail && Math.abs(d) > 24) {
          e.stopPropagation();
          vai.current(d < 0 ? 1 : -1);
        }
      }}
    >
      <canvas ref={tela} aria-hidden="true" />
      {!editando && n > 1 ? (
        <>
          <button type="button" className="carrossel-lado" aria-label="Foto anterior" onClick={() => vai.current(-1)} />
          <button type="button" className="carrossel-lado proxima" aria-label="Próxima foto" onClick={() => vai.current(1)} />
          <button type="button" className="carrossel-pausa" aria-label={parado ? "Passar as fotos sozinho" : "Parar as fotos"} onClick={() => setParado((v) => !v)}>
            <span>{parado ? <Play size={14} fill="currentColor" /> : <Pause size={14} fill="currentColor" />}</span>
          </button>
        </>
      ) : null}
    </div>
  );
}
