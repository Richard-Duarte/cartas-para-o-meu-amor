import { useEffect, useRef, useState } from "react";
import type { Voz } from "@/lib/pages";
import { tomarSom } from "@/lib/som/foco";
import type { Tocador } from "@/lib/som/tocador";
import { ondaVoz, pintaVoz } from "./parado";
import "./voz.css";

type Props = { voz: Voz; /** No editor: só o desenho; o toque é da caixa. */ editando?: boolean };

const falado = (s: number) => (s < 60 ? `${Math.round(s)} segundos` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);

export default function PlayerVoz({ voz, editando = false }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const som = useRef<Tocador | null>(null);
  const solta = useRef<(() => void) | null>(null);
  const [tocando, setTocando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const agora = useRef({ feito: 0, tocando: false, aperta: 0 });
  const pinta = useRef(() => {});
  useEffect(() => {
    const c = tela.current;
    if (!c) return;
    pinta.current = () => pintaVoz(c, voz, agora.current);
    const mede = () => {
      const k = Math.min(3, window.devicePixelRatio || 1);
      c.width = Math.max(8, Math.round(c.clientWidth * k));
      c.height = Math.max(8, Math.round(c.clientHeight * k));
      pinta.current();
    };
    const olho = new ResizeObserver(mede);
    olho.observe(c);
    mede();
    void document.fonts?.ready.then(() => pinta.current());
    return () => olho.disconnect();
  }, [voz]);
  useEffect(
    () => () => {
      som.current?.destruir();
      som.current = null;
      solta.current?.();
    },
    [voz.id],
  );
  useEffect(() => {
    agora.current.tocando = tocando;
    if (!tocando) return pinta.current();
    let id = 0;
    const anda = () => {
      const s = som.current;
      if (s) agora.current.feito = Math.min(1, s.tempo() / Math.max(0.1, voz.s));
      pinta.current();
      id = requestAnimationFrame(anda);
    };
    id = requestAnimationFrame(anda);
    return () => cancelAnimationFrame(id);
  }, [tocando, voz.s]);

  async function toca(em?: number) {
    if (tocando && em === undefined) return som.current?.pausar();
    if (!som.current) {
      const { criarTocador } = await import("@/lib/som/tocador");
      const t = await criarTocador({ fonte: "audio", id: voz.id, titulo: "Recado de voz", duracao: voz.s, inicio: 0, fim: 0 }).catch(() => null);
      if (!t) return setFalhou(true);
      som.current = t;
      t.aoMudar((e) => {
        setTocando(e === "tocando");
        if (e === "erro") setFalhou(true);
        if (e === "fim") agora.current.feito = 0;
        if (e !== "tocando" && e !== "carregando") solta.current?.();
      });
    }
    solta.current = tomarSom(() => som.current?.pausar());
    if (em !== undefined) som.current.irPara(em);
    await som.current.tocar();
  }
  function clica(e: React.MouseEvent<HTMLButtonElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const { a, b } = ondaVoz(r.width, r.height);
    const x = e.clientX - r.left;
    // Tocou na onda de um recado já começado: vai para aquele ponto. (Pelo teclado não há ponto.)
    if (e.detail && som.current && x > a && x < b && !e.currentTarget.closest("[style*='rotate']:not([style*='rotate(0deg)'])")) void toca(((x - a) / (b - a)) * voz.s);
    else void toca();
  }
  return (
    <button
      type="button"
      className="voz-etiqueta"
      tabIndex={editando ? -1 : undefined}
      aria-label={falhou ? "O recado de voz não abriu. Tentar de novo" : `${tocando ? "Pausar" : "Ouvir"} recado de voz, ${falado(voz.s)}`}
      style={editando ? { pointerEvents: "none" } : undefined}
      onClick={(e) => {
        if (falhou) {
          som.current?.destruir();
          som.current = null;
          setFalhou(false);
        }
        clica(e);
      }}
    >
      <canvas ref={tela} aria-hidden="true" />
      {falhou ? <span className="voz-falhou">Não abriu. Toque para tentar de novo.</span> : null}
    </button>
  );
}
