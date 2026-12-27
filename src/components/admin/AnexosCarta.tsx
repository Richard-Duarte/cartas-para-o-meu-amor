import { lazy, Suspense, useState } from "react";
import type { Montagem, Som } from "@/lib/midia";
import { useMidia } from "@/lib/midia-local";
import { FONTE, trecho, type Anexos } from "./anexos";

const MontagemNaCarta = lazy(() => import("@/components/montagem/MontagemNaCarta"));

/** Fotos, voz, música e vídeo da carta, para conferir na moderação. */
export function AnexosCarta({ anexos, nomes }: { anexos: Anexos; nomes: { de: string; para: string } }) {
  const { music, montage, arquivos } = anexos;
  if (!music && !montage && !arquivos.length) return null;
  const fotos = arquivos.filter((a) => a.tipo === "foto");
  const audios = arquivos.filter((a) => a.tipo === "audio");
  return (
    <section className="mt-6 grid gap-5" data-testid="letter-anexos">
      <h3 className="font-display text-xl">O que foi junto</h3>
      {fotos.length ? (
        <div>
          <h4 className="font-medium">Fotos ({fotos.length})</h4>
          <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-3">
            {fotos.map((f) => (
              <FotoAnexo key={f.id} id={f.id} papel={f.papel} legenda={montage?.fotos.find((x) => x.id === f.id)?.legenda} />
            ))}
          </ul>
        </div>
      ) : null}
      {audios.length ? (
        <div>
          <h4 className="font-medium">Áudios ({audios.length})</h4>
          <ul className="mt-2 grid gap-3">
            {audios.map((a) => (
              <AudioAnexo key={a.id} id={a.id} papel={a.papel} />
            ))}
          </ul>
        </div>
      ) : null}
      {music ? (
        <div>
          <h4 className="font-medium">Música da carta</h4>
          <SomAnexo som={music} />
        </div>
      ) : null}
      {montage ? <VideoAnexo montagem={montage} nomes={nomes} /> : null}
    </section>
  );
}

function FotoAnexo({ id, papel, legenda }: { id: string; papel: string; legenda?: string }) {
  const { url, falhou } = useMidia(id);
  return (
    <li className="text-xs text-muted">
      {falhou ? (
        <span className="grid aspect-square place-items-center rounded-lg bg-ink/5 text-center">Arquivo não encontrado</span>
      ) : (
        <a href={url} target="_blank" rel="noreferrer" aria-label={`Abrir foto: ${papel}`}>
          <img src={url} alt="" loading="lazy" className="aspect-square w-full rounded-lg bg-ink/5 object-cover" />
        </a>
      )}
      <span className="mt-1 block">{papel}</span>
      {legenda ? <span className="block text-ink">{legenda}</span> : null}
    </li>
  );
}
function AudioAnexo({ id, papel }: { id: string; papel: string }) {
  const { url, falhou } = useMidia(id);
  return (
    <li className="text-sm">
      <span className="block text-muted">{papel}</span>
      {falhou ? <span>Arquivo não encontrado</span> : <audio src={url} controls preload="metadata" className="mt-1 w-full max-w-md" aria-label={papel} />}
    </li>
  );
}
function SomAnexo({ som }: { som: Som }) {
  return (
    <p className="mt-1 text-sm">
      {som.titulo}
      {som.autor ? ` · ${som.autor}` : ""}
      <span className="block text-muted">
        {FONTE[som.fonte]} · trecho de {trecho(som)}
        {som.fonte === "youtube" ? (
          <>
            {" · "}
            <a className="link-btn" href={`https://www.youtube.com/watch?v=${som.id}&t=${Math.floor(som.inicio)}s`} target="_blank" rel="noreferrer">
              abrir no YouTube
            </a>
          </>
        ) : null}
      </span>
    </p>
  );
}
function VideoAnexo({ montagem, nomes }: { montagem: Montagem; nomes: { de: string; para: string } }) {
  const [ver, setVer] = useState(false);
  return (
    <div>
      <h4 className="font-medium">Vídeo de fotos</h4>
      <p className="mt-1 text-sm">
        {montagem.fotos.length} fotos · título: {montagem.titulo || "sem título"} · final: {montagem.final || "sem frase"}
      </p>
      {montagem.som ? <SomAnexo som={montagem.som} /> : <p className="text-sm text-muted">Sem som</p>}
      {ver ? (
        <Suspense fallback={<p className="text-sm text-muted">Abrindo o vídeo…</p>}>
          <MontagemNaCarta montagem={montagem} nomes={nomes} podeBaixar />
        </Suspense>
      ) : (
        <button type="button" className="btn-outline mt-2" onClick={() => setVer(true)}>
          Ver o vídeo
        </button>
      )}
    </div>
  );
}
