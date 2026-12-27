import { Loader2, Minus, Pause, Play, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Som } from "@/lib/midia";
import { tomarSom } from "@/lib/som/foco";
import { MAX_AUDIO, type AudioAberto } from "@/lib/som/meu-audio";
import { liberarSom } from "@/lib/som/saida";
import { criarTocador, tocadorDeArquivo, type EstadoSom, type TocadorDeMusica } from "@/lib/som/tocador";
import { ehInteira, puxaBorda, relogio, trechoSugerido, type Trecho } from "@/lib/som/trecho";
import { toque } from "@/lib/toque";
import { capaDaTrilha, getTrilha } from "@/lib/trilhas";
import type { RecusaYouTube } from "@/lib/youtube";
import { ReguaTrecho } from "./ReguaTrecho";

type Props = {
  /** A música com o trecho de agora. No "meu áudio", o trecho é sobre o arquivo original. */
  som: Som;
  aberto?: AudioAberto;
  contexto: "carta" | "montagem";
  duracaoAlvo?: number;
  /** Acabou de ser escolhida: já toca. */
  nova: boolean;
  onMudar: (som: Som) => void;
  /** YouTube: o player abriu de verdade. `saindo`: a tela fechou antes de ele começar a tocar. */
  onConfirmar: (som: Som, saindo: boolean) => void;
  onRecusar: (motivo: RecusaYouTube) => void;
};

/** Música escolhida: ouvir, inteira ou uma parte. */
export function AjusteMusica({ som, aberto, contexto, duracaoAlvo, nova, onMudar, onConfirmar, onRecusar }: Props) {
  const lugar = useRef<HTMLDivElement>(null);
  const tocador = useRef<TocadorDeMusica | null>(null);
  const soltaSom = useRef(() => {});
  const [estado, setEstado] = useState<EstadoSom>("carregando");
  const [pedeToque, setPedeToque] = useState(false);
  const [duracao, setDuracao] = useState(som.duracao);
  const [trecho, setTrecho] = useState<Trecho>({ inicio: som.inicio, fim: som.fim || som.duracao });
  const [parte, setParte] = useState(!ehInteira(som, som.duracao));
  const vivo = useRef({ som, onMudar, onConfirmar, onRecusar, nova });
  vivo.current = { ...vivo.current, som, onMudar, onConfirmar, onRecusar };
  const youtube = som.fonte === "youtube";
  const max = aberto ? MAX_AUDIO : Infinity;
  const longa = duracao > max;

  const ouvir = useCallback(async () => {
    const t = tocador.current;
    if (!t) return;
    soltaSom.current();
    soltaSom.current = tomarSom(() => t.pausar());
    const foi = await t.tocar();
    if (tocador.current === t) setPedeToque(!foi && t.estado() !== "erro");
  }, []);

  useEffect(() => {
    let morto = false;
    let meu: TocadorDeMusica | null = null;
    let prova = 0;
    let confirmou = false;
    const s = { ...vivo.current.som };
    const confirma = (saindo = false) => {
      if (!youtube || confirmou || !meu || meu.motivo()) return;
      confirmou = true;
      const { som: x, nova: escolhida } = vivo.current;
      const total = Math.round(meu.total() * 100) / 100;
      let t = { inicio: x.inicio, fim: x.fim };
      // Link com o minuto marcado, ou música para o vídeo: já começa com uma parte escolhida.
      const alvoAgora = contexto === "montagem" ? (duracaoAlvo ?? 0) : x.inicio >= 1 ? 30 : 0;
      if (escolhida && total && alvoAgora && !x.fim && !ehInteira(trechoSugerido(total, alvoAgora, x.inicio), total)) {
        t = trechoSugerido(total, alvoAgora, x.inicio);
        meu.trecho(t.inicio, t.fim);
        setTrecho(t);
        setParte(true);
      }
      vivo.current.onConfirmar({ ...x, duracao: total, ...t }, saindo);
    };
    setEstado("carregando");
    const cria = aberto ? Promise.resolve(tocadorDeArquivo(s, aberto.url, { suave: 0.25 })) : criarTocador(s, { lugar: lugar.current ?? undefined, suave: youtube ? 0 : 0.25 });
    void cria.then(
      (t) => {
        if (morto) return t.destruir();
        meu = tocador.current = t;
        const mudou = (e: EstadoSom) => {
          setEstado(e);
          if (e === "erro") return void vivo.current.onRecusar(t.motivo() ?? "rede");
          const total = t.total();
          if (total) setDuracao((d) => (Math.abs(d - total) > 0.5 ? Math.round(total * 100) / 100 : d));
          if (e === "tocando") {
            setPedeToque(false);
            confirma();
          }
        };
        t.aoMudar(mudou);
        mudou(t.estado());
        if (t.motivo()) return;
        if (vivo.current.nova) void ouvir();
        // O navegador pode esperar um toque para tocar: aí vale o player ter aberto sem reclamar.
        if (youtube) prova = window.setTimeout(() => confirma(), 2500);
      },
      () => !morto && vivo.current.onRecusar("rede"),
    );
    return () => {
      confirma(true);
      morto = true;
      window.clearTimeout(prova);
      soltaSom.current();
      meu?.destruir();
      tocador.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [som.fonte, som.id, aberto, ouvir]);

  // Duração que só o player do YouTube sabe.
  useEffect(() => {
    if (duracao) setTrecho((t) => (!parte ? { inicio: 0, fim: duracao } : t.fim ? t : { ...t, fim: duracao }));
    if (duracao && Math.abs(duracao - som.duracao) > 0.5 && !aberto) onMudar({ ...som, duracao });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duracao]);

  const aplica = (t: Trecho, ouve = true) => {
    setTrecho(t);
    const inteira = ehInteira(t, duracao);
    const novo = inteira ? { inicio: 0, fim: 0 } : t;
    tocador.current?.trecho(novo.inicio, novo.fim);
    onMudar({ ...som, duracao, ...novo });
    if (!ouve) return;
    tocador.current?.irPara(0);
    void liberarSom();
    void ouvir();
  };
  const escolheModo = (p: boolean) => {
    if (p === parte) return;
    toque();
    setParte(p);
    aplica(p ? trechoSugerido(duracao, Math.min(max, duracaoAlvo ?? 30), som.inicio) : { inicio: 0, fim: duracao });
  };
  const passo = (borda: "inicio" | "fim", n: number) => {
    toque();
    aplica(puxaBorda(trecho, borda, trecho[borda] + n, duracao, { max }));
  };
  const agora = useCallback(() => (tocador.current?.estado() === "tocando" ? tocador.current.tempo() : -1), []);

  const tocando = estado === "tocando";
  const esperando = estado === "carregando";
  const trilha = som.fonte === "trilha" ? getTrilha(som.id) : undefined;
  const picos = aberto?.picos ?? trilha?.picos;
  const tamanho = parte ? trecho.fim - trecho.inicio : duracao;
  const alvo = contexto === "montagem" && duracaoAlvo ? Math.min(duracaoAlvo, duracao || duracaoAlvo) : 0;

  return (
    <div className="ajuste">
      {youtube ? (
        <div className="ajuste-quadro" ref={lugar}>
          <span className="ajuste-espera">
            <Loader2 size={20} className="gira" aria-hidden="true" /> Abrindo o vídeo…
          </span>
        </div>
      ) : null}
      <div className="ajuste-topo">
        {trilha ? <img src={capaDaTrilha(trilha.id)} alt="" width={64} height={64} /> : null}
        <div className="ajuste-nome">
          <b>{som.titulo}</b>
          {som.autor ? <span>{som.autor}</span> : null}
        </div>
        <button
          type="button"
          className="ajuste-play"
          aria-label={tocando ? "Pausar" : "Ouvir"}
          disabled={youtube && !tocador.current}
          onClick={() => {
            toque();
            void liberarSom();
            if (tocando) tocador.current?.pausar();
            else void ouvir();
          }}
        >
          {esperando ? <Loader2 size={22} className="gira" /> : tocando ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
        </button>
      </div>
      {pedeToque ? <p className="musica-dica">{youtube ? "Toque no vídeo para ouvir." : "Toque no botão para ouvir."}</p> : null}

      <div className="segmento" role="radiogroup" aria-label="Quanto da música">
        <button type="button" role="radio" aria-checked={!parte} disabled={longa} onClick={() => escolheModo(false)}>
          A música inteira
        </button>
        <button type="button" role="radio" aria-checked={parte} disabled={!duracao || duracao <= 5} onClick={() => escolheModo(true)}>
          Uma parte
        </button>
      </div>
      {!duracao ? <p className="musica-dica">Dê o play uma vez para poder escolher uma parte.</p> : null}
      {longa ? <p className="musica-dica">Desta música cabem até 6 minutos na carta. Escolha a parte.</p> : null}

      {parte && duracao ? (
        <>
          <ReguaTrecho trecho={trecho} duracao={duracao} picos={picos} max={max} agora={agora} onMexer={setTrecho} onSoltar={aplica} />
          <div className="ajuste-tempos">
            {(["inicio", "fim"] as const).map((b) => (
              <div key={b} className="ajuste-tempo" role="group" aria-label={b === "inicio" ? "Começo" : "Fim"}>
                <small>{b === "inicio" ? "Começa em" : "Termina em"}</small>
                <button type="button" aria-label={`${b === "inicio" ? "Começar" : "Terminar"} 1 segundo antes`} onClick={() => passo(b, -1)}>
                  <Minus size={18} />
                </button>
                <output>{relogio(trecho[b], true)}</output>
                <button type="button" aria-label={`${b === "inicio" ? "Começar" : "Terminar"} 1 segundo depois`} onClick={() => passo(b, 1)}>
                  <Plus size={18} />
                </button>
              </div>
            ))}
          </div>
        </>
      ) : null}
      {tamanho ? <p className="ajuste-total">{parte ? "Trecho de " : "Duração: "}{relogio(tamanho)}</p> : null}
      {alvo && duracao && Math.abs(tamanho - alvo) > 0.6 ? (
        <button
          type="button"
          className="musica-link"
          onClick={() => {
            setParte(true);
            aplica(trechoSugerido(duracao, alvo, trecho.inicio));
          }}
        >
          Deixar do tamanho do vídeo ({relogio(alvo)})
        </button>
      ) : null}
      {contexto === "carta" ? (
        <label className="musica-chave">
          <span>Tocar de novo quando acabar</span>
          <input type="checkbox" role="switch" checked={Boolean(som.repetir)} onChange={(e) => onMudar({ ...som, repetir: e.target.checked || undefined })} />
        </label>
      ) : null}
    </div>
  );
}
