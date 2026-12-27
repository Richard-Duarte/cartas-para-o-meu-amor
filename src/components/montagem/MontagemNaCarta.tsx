import { Download, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Montagem } from "@/lib/midia";
import { Fotos } from "@/lib/montagem/acervo";
import { getEstilo } from "@/lib/montagem/estilos";
import { carregaFontes } from "@/lib/montagem/letras";
import { pinta, quadroDeCapa, roteiro } from "@/lib/montagem/pinta";
import { BaixarVideo } from "./BaixarVideo";
import { relogio } from "./useVideo";
import { VideoTela } from "./VideoTela";
import "./montagem.css";

type Props = {
  montagem: Montagem;
  nomes: { de: string; para: string };
  /** Baixar o vídeo (com a música gravada nele): segue a mesma regra de baixar a carta. */
  podeBaixar: boolean;
};

/** Capa com ▶ anexada à carta aberta; ao tocar, o vídeo abre em tela cheia com o som junto. */
export default function MontagemNaCarta({ montagem, nomes, podeBaixar }: Props) {
  const tela = useRef<HTMLCanvasElement>(null);
  const caixa = useRef<HTMLElement>(null);
  const fotos = useRef<Fotos | null>(null);
  const [pronta, setPronta] = useState(false);
  const [aberto, setAberto] = useState<"video" | "baixar" | null>(null);
  const { dura } = roteiro(montagem);

  // Perto da tela, o cartaz é um quadro do próprio vídeo e as fotos já vêm vindo para o toque ser imediato.
  useEffect(() => {
    const alvo = caixa.current;
    if (!alvo) return;
    const fim = new AbortController();
    const minha = new Fotos(montagem.fotos.length > 10 ? 1000 : 1200);
    fotos.current = minha;
    const vigia = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        vigia.disconnect();
        const capa = { ...montagem, fotos: montagem.fotos.slice(0, 1) };
        void Promise.all([minha.traz(capa, undefined, fim.signal), carregaFontes(getEstilo(montagem.estilo).fontes)]).then(async () => {
          const acervo = minha.acervo(capa);
          const c = tela.current;
          const g = c?.getContext("2d");
          if (fim.signal.aborted || !acervo || !c || !g) return;
          c.width = Math.round(Math.min(720, c.clientWidth * Math.min(3, devicePixelRatio || 1)));
          c.height = Math.round((c.width * 16) / 9);
          pinta(g, montagem, acervo, quadroDeCapa(montagem), { W: c.width, H: c.height });
          acervo.cofre?.esvazia();
          setPronta(true);
          await minha.traz(montagem, undefined, fim.signal);
        });
      },
      { rootMargin: "600px" },
    );
    vigia.observe(alvo);
    return () => {
      fim.abort();
      vigia.disconnect();
      minha.solta();
      fotos.current = null;
    };
  }, [montagem]);

  return (
    <section className="mc" ref={caixa} data-letter-ui="video" aria-label="Vídeo de fotos">
      <p className="mc-selo">{nomes.de && !/^você$/i.test(nomes.de.trim()) ? `${nomes.de} fez um vídeo para você` : "Um vídeo para você"}</p>
      <button type="button" className="mc-cartaz" data-pronta={pronta || undefined} aria-label={`Ver o vídeo${montagem.titulo ? ` ${montagem.titulo}` : ""}, ${relogio(dura)}`} onClick={() => setAberto("video")}>
        <canvas ref={tela} aria-hidden="true" />
        <span className="mc-play" aria-hidden="true">
          <Play size={30} fill="currentColor" />
        </span>
        <span className="mc-tempo" aria-hidden="true">
          {relogio(dura)}
        </span>
      </button>
      {podeBaixar ? (
        <button type="button" className="mc-baixar" onClick={() => setAberto("baixar")}>
          <Download size={17} aria-hidden="true" /> Guardar o vídeo
        </button>
      ) : null}
      {aberto === "video" ? <VideoTela montagem={montagem} fotos={fotos} onFechar={() => setAberto(null)} onBaixar={podeBaixar ? () => setAberto("baixar") : undefined} /> : null}
      {aberto === "baixar" ? <BaixarVideo montagem={montagem} onFechar={() => setAberto(null)} /> : null}
    </section>
  );
}
