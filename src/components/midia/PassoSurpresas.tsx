import { ChevronRight, Film, Music2 } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { formatBrl } from "@/lib/cart";
import { extraPrice, getExtra } from "@/lib/envelopes";
import { duracaoDoTrecho, type Montagem, type Som } from "@/lib/midia";
import { cn } from "@/lib/utils";
import "./surpresas.css";

const EscolheMusica = lazy(() => import("@/components/musica/EscolheMusica"));
const MontagemEstudio = lazy(() => import("@/components/montagem/MontagemEstudio"));

type Props = {
  music: Som | null;
  onMusic: (som: Som | null) => void;
  montage: Montagem | null;
  onMontage: (montagem: Montagem | null) => void;
  nomes: { de: string; para: string };
};

const tempo = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

/** Passo Surpresas: música que toca com a carta e vídeo de fotos. Tudo opcional. */
export function PassoSurpresas({ music, onMusic, montage, onMontage, nomes }: Props) {
  const [aberto, setAberto] = useState<"musica" | "video" | null>(null);
  const trecho = music ? duracaoDoTrecho(music) : 0;
  return (
    <div className="surpresas">
      <div>
        <p className="text-sm uppercase tracking-widest text-muted">Surpresas</p>
        <h2 className="mt-1 font-display text-3xl">O que vai junto com a carta.</h2>
        <p className="mt-2 max-w-xl text-muted">Você escolhe se quer. A carta já está pronta para seguir.</p>
      </div>
      <section className={cn("surpresa", music && "tem")}>
        <button type="button" className="surpresa-topo" aria-haspopup="dialog" onClick={() => setAberto("musica")}>
          <span className="surpresa-icone" aria-hidden="true">
            <Music2 size={22} />
          </span>
          <span className="surpresa-texto">
            <b>Música</b>
            <span>{music ? `${music.titulo}${trecho ? ` · ${tempo(trecho)}` : ""}` : "Toca quando a carta abre. Você escolhe o trecho."}</span>
          </span>
          <span className="surpresa-preco">{formatBrl(extraPrice("musica", music?.fonte ?? "trilha"))}</span>
          <ChevronRight size={18} aria-hidden="true" className="surpresa-seta" />
        </button>
      </section>
      <section className={cn("surpresa", montage && "tem")}>
        <button type="button" className="surpresa-topo" aria-haspopup="dialog" onClick={() => setAberto("video")}>
          <span className="surpresa-icone" aria-hidden="true">
            <Film size={22} />
          </span>
          <span className="surpresa-texto">
            <b>{getExtra("montagem", "video").name}</b>
            <span>{montage ? `${montage.fotos.length} fotos${montage.som ? ` · ${montage.som.titulo}` : " · sem som"}` : "Suas fotos viram uma montagem romântica com música."}</span>
          </span>
          <span className="surpresa-preco">{formatBrl(extraPrice("montagem", "video"))}</span>
          <ChevronRight size={18} aria-hidden="true" className="surpresa-seta" />
        </button>
      </section>
      {aberto === "musica" ? (
        <Folha aberta onFechar={() => setAberto(null)} titulo="Música da carta" rodape={<Pronto />}>
          <Suspense fallback={<p className="text-muted">Abrindo…</p>}>
            <EscolheMusica valor={music} onChange={onMusic} contexto="carta" />
          </Suspense>
        </Folha>
      ) : null}
      {aberto === "video" ? (
        <Suspense fallback={null}>
          <MontagemEstudio valor={montage} onChange={onMontage} nomes={nomes} onFechar={() => setAberto(null)} />
        </Suspense>
      ) : null}
    </div>
  );
}

function Pronto() {
  const fechar = useFecharFolha();
  return (
    <button type="button" className="min-h-12 w-full rounded-full bg-rosa-botao px-8 text-paper" onClick={() => fechar()}>
      Pronto
    </button>
  );
}
