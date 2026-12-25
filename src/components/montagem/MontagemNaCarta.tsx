import { Download, Play, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { baixarArquivo, compartilhar, podeCompartilhar } from "@/lib/compartilhar";
import type { Montagem } from "@/lib/midia";
import { abreFilme, desenhaQuadro } from "@/lib/montagem/motor";
import { relogio } from "@/lib/relogio";
import { Projecao } from "./Projecao";
import "./montagem.css";

type Props = {
  montagem: Montagem;
  nomes: { de: string; para: string };
  /** Baixar o vídeo (com a música gravada nele): segue a mesma regra de baixar a carta. */
  podeBaixar: boolean;
};

/** Capa com ▶ anexada à carta aberta; ao tocar, o vídeo abre em tela cheia com o som junto. */
export default function MontagemNaCarta({ montagem, nomes, podeBaixar }: Props) {
  const capa = useRef<HTMLCanvasElement>(null);
  const sala = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(false);
  const [total, setTotal] = useState(0);
  const chave = JSON.stringify(montagem);
  useEffect(() => {
    const g = capa.current?.getContext("2d");
    if (!g) return;
    let vivo = true;
    void abreFilme(montagem, 1200).then((f) => {
      if (!vivo) return;
      setTotal(f.r.total);
      desenhaQuadro(g, 540, 960, f, f.r.cenas[1].ini + 1.6);
    });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);
  useEffect(() => {
    if (aberta) sala.current?.showModal();
  }, [aberta]);
  return (
    <>
      <button type="button" className="mont-capa" data-letter-ui="montagem" onClick={() => setAberta(true)}>
        <span className="mont-capa-tela">
          <canvas ref={capa} width={540} height={960} aria-hidden="true" />
          <i>
            <Play size={26} fill="currentColor" aria-hidden="true" />
          </i>
        </span>
        <span className="mont-capa-texto">
          <b>{`Um vídeo de ${nomes.de}`}</b>
          <span>
            {montagem.fotos.length} fotos{total ? ` · ${relogio(total)}` : ""}
            {montagem.som ? " · com música" : ""}
          </span>
        </span>
      </button>
      {aberta ? (
        <dialog
          ref={sala}
          className="mont-sala"
          aria-label="Vídeo de fotos"
          onClose={() => setAberta(false)}
        >
          <button type="button" className="mont-fecha" aria-label="Fechar o vídeo" onClick={() => sala.current?.close()}>
            <X size={24} />
          </button>
          <Projecao m={montagem} toca className="na-sala" />
          {podeBaixar ? <Baixar montagem={montagem} para={nomes.para} /> : null}
        </dialog>
      ) : null}
    </>
  );
}

function Baixar({ montagem, para }: { montagem: Montagem; para: string }) {
  const [k, setK] = useState<number | null>(null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState("");
  const corta = useRef<AbortController | null>(null);
  useEffect(() => () => corta.current?.abort(), []);
  async function grava() {
    setErro("");
    setK(0);
    corta.current = new AbortController();
    const acesa = await navigator.wakeLock?.request("screen").catch(() => null);
    try {
      const { gravarFilme } = await import("@/lib/montagem/gravar");
      const blob = await gravarFilme(montagem, setK, corta.current.signal);
      const nome = `video-para-${para.normalize("NFD").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "voce"}.mp4`;
      const f = new File([blob], nome, { type: "video/mp4" });
      setArquivo(f);
      if (!podeCompartilhar(f)) baixarArquivo(f, nome);
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setErro(e instanceof Error && e.name !== "TypeError" ? e.message : "Não deu para gravar o vídeo. Feche outras abas e tente de novo.");
    } finally {
      setK(null);
      void acesa?.release().catch(() => undefined);
    }
  }
  const semSom = montagem.som?.fonte === "youtube";
  return (
    <div className="mont-baixar">
      {k !== null ? (
        <>
          <progress max={1} value={k} aria-label="Gravando o vídeo" />
          <button type="button" onClick={() => corta.current?.abort()}>
            Gravando {Math.round(k * 100)}%. Cancelar
          </button>
        </>
      ) : arquivo ? (
        <>
          {podeCompartilhar(arquivo) ? (
            <button type="button" className="forte" onClick={() => void compartilhar(arquivo)}>
              <Share2 size={20} aria-hidden="true" /> Salvar ou enviar
            </button>
          ) : null}
          <button type="button" onClick={() => baixarArquivo(arquivo, arquivo.name)}>
            <Download size={20} aria-hidden="true" /> Baixar de novo
          </button>
        </>
      ) : (
        <button type="button" className="forte" onClick={() => void grava()}>
          <Download size={20} aria-hidden="true" /> Baixar o vídeo
        </button>
      )}
      {erro ? <p role="alert">{erro}</p> : semSom && k === null && !arquivo ? <p>O arquivo sai sem a música, porque o YouTube não deixa gravar.</p> : null}
    </div>
  );
}
