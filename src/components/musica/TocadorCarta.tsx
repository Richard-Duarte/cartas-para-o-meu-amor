import { Music2, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Som } from "@/lib/midia";
import { ouvirSomDaFrente } from "@/lib/som/foco";
import { criarTocador, type EstadoSom, type Tocador } from "@/lib/som/tocador";
import { capaDaTrilha } from "@/lib/trilhas";
import { cn } from "@/lib/utils";
import "./musica.css";

type Props = {
  som: Som;
  /** A carta abriu: é a hora de começar. */
  aberta: boolean;
};

/** Música da carta: começa quando ela abre. O disco gira enquanto toca; um toque pausa e volta. */
export default function TocadorCarta({ som, aberta }: Props) {
  const lugar = useRef<HTMLDivElement>(null);
  const t = useRef<Tocador | null>(null);
  const quer = useRef(true);
  const [estado, setEstado] = useState<EstadoSom>("parado");
  const [falhou, setFalhou] = useState(false);
  const youtube = som.fonte === "youtube";
  const chave = JSON.stringify(som);
  useEffect(() => {
    if (!aberta) return;
    let vivo = true;
    let sai = () => {};
    setFalhou(false);
    quer.current = true;
    criarTocador(som, { lugar: lugar.current ?? undefined }).then(
      (x) => {
        if (!vivo) return x.destruir();
        t.current = x;
        x.aoMudar(setEstado);
        sai = ouvirSomDaFrente((livre) => (livre ? quer.current && void x.tocar() : x.pausar()));
        void x.tocar();
      },
      () => vivo && setFalhou(true),
    );
    return () => {
      vivo = false;
      sai();
      t.current?.destruir();
      t.current = null;
      setEstado("parado");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberta, chave]);
  const alterna = useCallback(() => {
    const x = t.current;
    if (!x) return;
    const toca = x.estado() === "tocando";
    quer.current = !toca;
    if (toca) x.pausar();
    else void x.tocar();
  }, []);
  if (falhou) return null;
  const tocando = estado === "tocando";
  return (
    <div className={cn("letter-music", tocando && "toca", youtube && "tem-video")}>
      {youtube ? <div className="letter-music-video" ref={lugar} /> : null}
      <button type="button" className="letter-music-disco" disabled={!aberta} onClick={alterna} aria-label={tocando ? `Pausar ${som.titulo}` : `Tocar ${som.titulo}`}>
        <span className="letter-music-capa">{som.fonte === "trilha" ? <img src={capaDaTrilha(som.id)} alt="" /> : <Music2 size={18} aria-hidden="true" />}</span>
        <span className="letter-music-nome">
          <b>{som.titulo}</b>
          <span>{tocando ? "Tocando" : estado === "carregando" ? "Abrindo a música…" : "Toque para ouvir"}</span>
        </span>
        <span className="letter-music-botao" aria-hidden="true">
          {tocando ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </span>
      </button>
    </div>
  );
}
