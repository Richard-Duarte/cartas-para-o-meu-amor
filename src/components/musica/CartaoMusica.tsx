import { ChevronRight, Music2, Trash2, Undo2 } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { formatBrl } from "@/lib/cart";
import { extraPrice } from "@/lib/envelopes";
import { duracaoDoTrecho, type Som } from "@/lib/midia";
import { relogio } from "@/lib/som/trecho";
import { toque } from "@/lib/toque";
import { capaDaTrilha } from "@/lib/trilhas";
import { cn } from "@/lib/utils";
import { capaDoYouTube } from "@/lib/youtube";
import "./cartao-musica.css";

const EscolheMusica = lazy(() => import("./EscolheMusica"));

/** Música no passo Surpresas: abre o escolhedor, mostra a escolhida e tira com um toque. */
export function CartaoMusica({ music, onMusic }: { music: Som | null; onMusic: (som: Som | null) => void }) {
  const [aberto, setAberto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [tirada, setTirada] = useState<Som | null>(null);
  const trecho = music ? duracaoDoTrecho(music) : 0;
  const muda = (s: Som | null) => {
    setTirada(null);
    onMusic(s);
  };
  const capa = music?.fonte === "trilha" ? capaDaTrilha(music.id) : music?.fonte === "youtube" ? capaDoYouTube(music.id) : "";
  return (
    <section className={cn("surpresa", music && "tem")}>
      <button type="button" className="surpresa-topo" aria-haspopup="dialog" onClick={() => setAberto(true)}>
        <span className="surpresa-icone" aria-hidden="true">
          {capa ? <img className="cartao-capa" src={capa} alt="" width={44} height={44} /> : <Music2 size={22} />}
        </span>
        <span className="surpresa-texto">
          <b>Música</b>
          <span className="cartao-titulo">{music ? `${music.titulo}${trecho ? ` · ${relogio(trecho)}` : ""}` : "Toca quando a carta abre. Você escolhe o trecho."}</span>
        </span>
        <span className="surpresa-preco">{formatBrl(extraPrice("musica", music?.fonte ?? "trilha"))}</span>
        <ChevronRight size={18} aria-hidden="true" className="surpresa-seta" />
      </button>
      {music ? (
        <button
          type="button"
          className="cartao-tirar"
          onClick={() => {
            toque();
            setTirada(music);
            onMusic(null);
          }}
        >
          <Trash2 size={16} aria-hidden="true" /> Tirar a música
        </button>
      ) : tirada ? (
        <button type="button" className="cartao-tirar" onClick={() => muda(tirada)}>
          <Undo2 size={16} aria-hidden="true" /> Música tirada. Desfazer
        </button>
      ) : null}
      {aberto ? (
        <Folha aberta onFechar={() => setAberto(false)} titulo="Música da carta" rodape={<Pronto ocupado={ocupado} />}>
          <Suspense fallback={<p className="text-muted">Abrindo…</p>}>
            <EscolheMusica valor={music} onChange={muda} contexto="carta" aoOcupar={setOcupado} />
          </Suspense>
        </Folha>
      ) : null}
    </section>
  );
}

function Pronto({ ocupado }: { ocupado: boolean }) {
  const fechar = useFecharFolha();
  return (
    <button type="button" className="cartao-pronto" disabled={ocupado} onClick={() => fechar()}>
      {ocupado ? "Preparando a música…" : "Pronto"}
    </button>
  );
}
