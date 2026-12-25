import { useEffect, useRef, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { EscolheFotos } from "@/components/midia/EscolheFotos";
import { LIMITES } from "@/lib/midia";
import type { Carrossel as Dados } from "@/lib/pages";
import Carrossel from "./Carrossel";
import { abreFoto, desenhaCarrossel, type Foto } from "./desenho";
import { getLayout, LAYOUTS } from "./layouts";
import "./carrossel.css";

type Props = {
  aberto: boolean;
  /** Editando um que já está na folha; vazio = carrossel novo. */
  valor?: Dados;
  onFechar: () => void;
  onPronto: (carrossel: Dados) => void;
};

/** Escolher fotos, layout e tempo de cada foto (3, 5 ou 10 segundos). */
export default function CarrosselEstudio({ aberto, valor, onFechar, onPronto }: Props) {
  const [c, setC] = useState<Dados>(valor ?? { fotos: [], layout: LAYOUTS[0].id, segundos: 5 });
  const { min, max } = LIMITES.fotosCarrossel;
  const da = c.fotos.length >= min;
  const layout = getLayout(c.layout);
  return (
    <Folha aberta={aberto} onFechar={onFechar} titulo="Carrossel de fotos" modo="tela" rodape={<Pronto falta={min - c.fotos.length} onPronto={() => onPronto(c)} />}>
      <div className="carr-estudio">
        {da ? (
          <>
            <div className="carr-previa" style={{ "--r": layout.proporcao } as React.CSSProperties}>
              <Carrossel key={c.layout} carrossel={c} />
            </div>
            <fieldset>
              <legend>Jeito</legend>
              <div className="carr-jeitos" data-nao-arrasta="">
                {LAYOUTS.map((l) => (
                  <button key={l.id} type="button" aria-pressed={l.id === layout.id} title={l.dica} onClick={() => setC((x) => ({ ...x, layout: l.id }))}>
                    <Miniatura layout={l.id} ids={c.fotos.slice(0, 3).map((f) => f.id)} />
                    {l.nome}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>Tempo de cada foto</legend>
              <div className="carr-tempos">
                {([3, 5, 10] as const).map((s) => (
                  <button key={s} type="button" aria-pressed={c.segundos === s} onClick={() => setC((x) => ({ ...x, segundos: s }))}>
                    {s} segundos
                  </button>
                ))}
              </div>
            </fieldset>
          </>
        ) : null}
        <EscolheFotos fotos={c.fotos} onChange={(fotos) => setC((x) => ({ ...x, fotos }))} min={min} max={max} />
      </div>
    </Folha>
  );
}

function Miniatura({ layout, ids }: { layout: string; ids: string[] }) {
  const tela = useRef<HTMLCanvasElement>(null);
  const chave = ids.join();
  useEffect(() => {
    const g = tela.current?.getContext("2d");
    if (!g || !chave) return;
    let vivo = true;
    const lista = chave.split(",");
    void Promise.all(lista.map((id) => abreFoto(id).catch(() => null))).then((f: Foto[]) => vivo && desenhaCarrossel(g, 200, 160, f, layout, 0));
    return () => {
      vivo = false;
    };
  }, [chave, layout]);
  return <canvas ref={tela} width={200} height={160} aria-hidden="true" />;
}

function Pronto({ falta, onPronto }: { falta: number; onPronto: () => void }) {
  const fechar = useFecharFolha();
  return (
    <button type="button" disabled={falta > 0} className="min-h-12 w-full rounded-full bg-rosa-botao px-8 text-paper disabled:opacity-60" onClick={() => fechar(onPronto)}>
      {falta > 0 ? (falta === 1 ? "Escolha mais uma foto" : `Escolha pelo menos ${falta} fotos`) : "Colocar na carta"}
    </button>
  );
}
