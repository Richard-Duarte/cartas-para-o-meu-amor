import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Montagem } from "@/lib/midia";
import { abreFilme, desenhaQuadro, type Filme } from "@/lib/montagem/motor";
import { criarProjetor, type Projetor } from "@/lib/montagem/relogio";
import { relogio } from "@/lib/relogio";
import { tomarSom } from "@/lib/som/foco";
import { cn } from "@/lib/utils";
import "./montagem.css";

type Props = {
  m: Montagem;
  /** Começa sozinho (depois do toque que abriu a tela). */
  toca?: boolean;
  /** Para o filme e mostra este instante. Mude `vez` para pedir de novo. */
  mostra?: { t: number; vez: number };
  className?: string;
};

/** O filme na tela: mesmo desenho do arquivo, com a música no comando do tempo. */
export function Projecao({ m, toca = false, mostra, className }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const lugar = useRef<HTMLDivElement>(null);
  const filme = useRef<Filme | null>(null);
  const proj = useRef<{ chave: string; p: Projetor } | null>(null);
  const solta = useRef<(() => void) | null>(null);
  const agora = useRef(mostra?.t ?? 0);
  const [total, setTotal] = useState(0);
  const [t, setT] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [abrindo, setAbrindo] = useState(false);
  const [mudo, setMudo] = useState(false);
  const chaveSom = JSON.stringify([m.som, total]);
  const chave = JSON.stringify(m);

  const pinta = useCallback(() => {
    const c = tela.current;
    const g = c?.getContext("2d", { alpha: false });
    const f = filme.current;
    if (!c || !g || !f) return;
    // Parado no começo o filme ainda está escuro: a capa é a primeira foto, como na carta.
    const capa = agora.current === 0 && !proj.current?.p.tocando();
    desenhaQuadro(g, c.width, c.height, f, capa ? f.r.cenas[1].ini + 1.6 : agora.current);
  }, []);
  const para = useCallback(() => {
    proj.current?.p.pausar();
    solta.current?.();
    solta.current = null;
    setTocando(false);
  }, []);

  useEffect(() => {
    let vivo = true;
    const espera = window.setTimeout(
      () =>
        void abreFilme(m, 1200).then((f) => {
          if (!vivo) return;
          filme.current = f;
          setTotal(f.r.total);
          agora.current = Math.min(agora.current, f.r.total - 0.01);
          pinta();
        }),
      filme.current ? 140 : 0,
    );
    return () => {
      vivo = false;
      window.clearTimeout(espera);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, pinta]);

  useEffect(() => {
    const c = tela.current;
    if (!c) return;
    const mede = () => {
      const w = Math.min(1080, Math.round(c.clientWidth * Math.min(2.5, window.devicePixelRatio || 1)));
      c.width = Math.max(90, w);
      c.height = Math.round((c.width * 16) / 9);
      pinta();
    };
    const olho = new ResizeObserver(mede);
    olho.observe(c);
    mede();
    return () => olho.disconnect();
  }, [pinta]);

  useEffect(() => {
    if (!mostra) return;
    para();
    agora.current = mostra.t;
    setT(mostra.t);
    pinta();
  }, [mostra, para, pinta]);

  useEffect(
    () => () => {
      proj.current?.p.destruir();
      proj.current = null;
      solta.current?.();
    },
    [chaveSom],
  );

  useEffect(() => {
    if (!tocando) return;
    let id = 0;
    let conta = 0;
    const anda = () => {
      const p = proj.current?.p;
      if (p) {
        agora.current = p.tempo();
        pinta();
        if (conta++ % 8 === 0) setT(agora.current);
        if (total && agora.current >= total - 0.04) {
          setT(total);
          return para();
        }
      }
      id = requestAnimationFrame(anda);
    };
    id = requestAnimationFrame(anda);
    const some = () => document.hidden && para();
    document.addEventListener("visibilitychange", some);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener("visibilitychange", some);
    };
  }, [tocando, total, pinta, para]);

  const comeca = useCallback(async () => {
    if (!filme.current) return;
    setAbrindo(true);
    if (proj.current?.chave !== chaveSom) {
      proj.current?.p.destruir();
      proj.current = { chave: chaveSom, p: await criarProjetor(m.som, filme.current.r.total, lugar.current ?? undefined) };
      proj.current.p.mudo(mudo);
    }
    const p = proj.current.p;
    solta.current?.();
    solta.current = tomarSom(para);
    p.irPara(agora.current >= filme.current.r.total - 0.1 ? 0 : agora.current);
    const ouviu = await p.tocar();
    setAbrindo(false);
    setTocando(true);
    if (!ouviu && m.som) setMudo(false);
  }, [chaveSom, m.som, mudo, para]);

  const jaFoi = useRef(false);
  useEffect(() => {
    if (toca && total && !jaFoi.current) {
      jaFoi.current = true;
      void comeca();
    }
  }, [toca, total, comeca]);

  return (
    <div className={cn("projecao", className)}>
      <div className="projecao-tela">
        <canvas ref={tela} role="img" aria-label={`Vídeo com ${m.fotos.length} fotos. ${m.titulo}. ${m.final}`} />
        <button type="button" className={cn("projecao-toca", tocando && "tocando", !tocando && t > 0 && t < total && "canto")} disabled={!total || abrindo} aria-label={tocando ? "Pausar" : "Ver o vídeo"} onClick={() => (tocando ? para() : void comeca())}>
          <span>{tocando ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}</span>
        </button>
      </div>
      <div className="projecao-barra" data-nao-arrasta="">
        <span>{relogio(t)}</span>
        <input
          type="range"
          aria-label="Ponto do vídeo"
          aria-valuetext={`${relogio(t)} de ${relogio(total)}`}
          min={0}
          max={total || 1}
          step={0.1}
          value={Math.min(t, total)}
          onChange={(e) => {
            agora.current = Number(e.target.value);
            setT(agora.current);
            proj.current?.p.irPara(agora.current);
            pinta();
          }}
        />
        <span>{relogio(total)}</span>
        {m.som ? (
          <button
            type="button"
            aria-label={mudo ? "Ligar o som" : "Tirar o som"}
            onClick={() => {
              setMudo(!mudo);
              proj.current?.p.mudo(!mudo);
            }}
          >
            {mudo ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        ) : null}
      </div>
      {m.som?.fonte === "youtube" ? <div className="projecao-youtube" ref={lugar} /> : null}
    </div>
  );
}
