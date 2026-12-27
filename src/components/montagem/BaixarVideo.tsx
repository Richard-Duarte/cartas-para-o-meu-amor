import { Check, Download, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Folha } from "@/components/app/Folha";
import { baixarArquivo, compartilhar, podeCompartilhar } from "@/lib/compartilhar";
import type { Montagem, Som } from "@/lib/midia";
import { ErroVideo, exportar, podeGravarSom, type Andamento, type VideoPronto } from "@/lib/montagem/exporta";
import { somDoEstilo } from "@/lib/montagem/sugere";
import "./montagem.css";

const FASE: Record<Andamento["fase"], string> = {
  preparando: "Preparando as fotos e a música",
  gravando: "Gravando o vídeo",
  "ao-vivo": "Gravando enquanto toca",
};

/** Guardar o vídeo no aparelho, com a música dentro do arquivo. */
export function BaixarVideo({ montagem, onFechar }: { montagem: Montagem; onFechar: () => void }) {
  const youtube = !podeGravarSom(montagem.som);
  const nossa = somDoEstilo(montagem.estilo);
  const [andamento, setAndamento] = useState<Andamento | null>(null);
  const [pronto, setPronto] = useState<VideoPronto | null>(null);
  const [previa, setPrevia] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const fim = useRef<AbortController | null>(null);

  async function comeca(som: Som | null) {
    fim.current?.abort();
    const meu = new AbortController();
    fim.current = meu;
    setErro("");
    setPronto(null);
    setAndamento({ fase: "preparando", parte: 0 });
    try {
      const r = await exportar({ ...montagem, som }, { sinal: meu.signal, aoAndar: (a) => !meu.signal.aborted && setAndamento(a) });
      if (meu.signal.aborted) return;
      setPrevia(URL.createObjectURL(r.arquivo));
      setPronto(r);
    } catch (err) {
      if (meu.signal.aborted) return;
      console.warn("[vídeo]", err);
      setErro(err instanceof ErroVideo ? err.message : "Não deu para gravar o vídeo aqui. Feche outros apps e tente de novo.");
    }
    setAndamento(null);
  }

  useEffect(() => {
    if (!youtube) void comeca(montagem.som);
    return () => fim.current?.abort();
    // Começa uma vez só, ao abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => void (previa && URL.revokeObjectURL(previa)), [previa]);

  const parte = Math.round((andamento?.parte ?? 0) * 100);
  return (
    <Folha aberta onFechar={onFechar} titulo="Guardar o vídeo" solta={!andamento}>
      <div className="bv">
        {andamento ? (
          <>
            <p className="bv-fase" role="status">
              {FASE[andamento.fase]}
            </p>
            <div className="bv-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={parte} aria-label={FASE[andamento.fase]}>
              <i style={{ transform: `scaleX(${andamento.parte})` }} />
            </div>
            <p className="bv-nota">
              {parte}% · {andamento.fase === "ao-vivo" ? "Neste aparelho a gravação leva o tempo do vídeo." : "A música vai junto no arquivo."} Deixe esta tela aberta.
            </p>
            <button type="button" className="bv-leve" onClick={onFechar}>
              Cancelar
            </button>
          </>
        ) : pronto ? (
          <>
            <video className="bv-previa" src={previa} controls playsInline preload="metadata" aria-label="Vídeo pronto" />
            <p className="bv-fase">
              <Check size={18} aria-hidden="true" /> Vídeo pronto · {(pronto.arquivo.size / 1_048_576).toFixed(1).replace(".", ",")} MB
            </p>
            {pronto.arquivo.name.endsWith(".webm") ? <p className="bv-nota">Este navegador só grava em WebM, que alguns apps não abrem. No Chrome ou no Safari sai em MP4.</p> : null}
            <div className="bv-acoes">
              {podeCompartilhar(pronto.arquivo) ? (
                <button
                  type="button"
                  className="bv-cheio"
                  onClick={() => void compartilhar(pronto.arquivo).then((r) => r === "nao-deu" && setAviso("Não deu para abrir o compartilhamento. Use Salvar no aparelho."))}
                >
                  <Share2 size={18} aria-hidden="true" /> Compartilhar
                </button>
              ) : null}
              <button
                type="button"
                className={podeCompartilhar(pronto.arquivo) ? "bv-vazado" : "bv-cheio"}
                onClick={() => {
                  baixarArquivo(pronto.arquivo, pronto.arquivo.name);
                  setAviso("Salvo nos downloads do aparelho.");
                }}
              >
                <Download size={18} aria-hidden="true" /> Salvar no aparelho
              </button>
            </div>
            <p className="bv-nota" role="status">
              {aviso || (podeCompartilhar(pronto.arquivo) ? "No iPhone, toque em Compartilhar e em Salvar Vídeo para ir às Fotos." : "")}
            </p>
          </>
        ) : (
          <>
            {erro ? (
              <p className="bv-erro" role="alert">
                {erro}
              </p>
            ) : (
              <p className="bv-texto">O YouTube não permite copiar a música dele para um arquivo. Aqui na carta ela continua tocando com o vídeo.</p>
            )}
            <div className="bv-acoes">
              {youtube ? (
                <>
                  {nossa ? (
                    <button type="button" className="bv-cheio" onClick={() => void comeca(nossa)}>
                      Baixar com “{nossa.titulo}”
                    </button>
                  ) : null}
                  <button type="button" className="bv-vazado" onClick={() => void comeca(null)}>
                    Baixar sem som
                  </button>
                </>
              ) : (
                <button type="button" className="bv-cheio" onClick={() => void comeca(montagem.som)}>
                  Tentar de novo
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </Folha>
  );
}
