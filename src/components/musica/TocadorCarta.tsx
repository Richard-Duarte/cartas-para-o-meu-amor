import { useEffect, useRef, useState } from "react";
import type { Som } from "@/lib/midia";
import { ouvirSomDaFrente } from "@/lib/som/foco";
import { criarTocador, type Tocador } from "@/lib/som/tocador";

type Props = {
  som: Som;
  /** A carta abriu: é a hora de começar. */
  aberta: boolean;
};

/** Música da carta: começa quando ela abre, com botão de silenciar. Fica no topo da carta aberta. */
export default function TocadorCarta({ som, aberta }: Props) {
  const lugar = useRef<HTMLDivElement>(null);
  const [t, setT] = useState<Tocador | null>(null);
  const [mudo, setMudo] = useState(false);
  useEffect(() => {
    if (!aberta) return;
    let vivo = true;
    let meu: Tocador | null = null;
    let sai = () => {};
    void criarTocador(som, { lugar: lugar.current ?? undefined }).then((x) => {
      if (!vivo) return x.destruir();
      meu = x;
      setT(x);
      sai = ouvirSomDaFrente((livre) => (livre ? void x.tocar() : x.pausar()));
      void x.tocar();
    }, console.warn);
    return () => {
      vivo = false;
      sai();
      meu?.destruir();
      setT(null);
    };
  }, [aberta, som]);
  return (
    <div className="letter-music" ref={lugar}>
      <button type="button" disabled={!t} aria-pressed={mudo} onClick={() => setMudo(Boolean(t?.mudo(!mudo)))}>
        {mudo ? "Ligar a música" : "Silenciar"}
      </button>
    </div>
  );
}
