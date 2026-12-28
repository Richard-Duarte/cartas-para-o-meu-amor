import { Link } from "@tanstack/react-router";
import { FileAudio, Loader2, Pause, Play, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FonteSom, Som } from "@/lib/midia";
import { apagarLocal, lerLocal } from "@/lib/midia-local";
import { buscarYouTube, conferirYouTube, temBuscaYouTube, type VideoAchado } from "@/lib/server/musica";
import { tomarSom } from "@/lib/som/foco";
import { abrirAudio, ErroAudio, gravarTrecho, MAX_AUDIO, type AudioAberto } from "@/lib/som/meu-audio";
import { liberarSom } from "@/lib/som/saida";
import { tocadorDeArquivo, type EstadoSom, type TocadorDeMusica } from "@/lib/som/tocador";
import { ehInteira, relogio, trechoSugerido } from "@/lib/som/trecho";
import { toque } from "@/lib/toque";
import { arquivoDaTrilha, capaDaTrilha, TRILHAS, type Trilha } from "@/lib/trilhas";
import { AVISO_YOUTUBE, dicaDoLink, lerLinkYouTube } from "@/lib/youtube";
import { AjusteMusica } from "./AjusteMusica";
import "./musica.css";

type Props = {
  valor: Som | null;
  onChange: (som: Som | null) => void;
  /** Na carta a música é um extra com preço; no vídeo ela já está incluída. */
  contexto: "carta" | "montagem";
  /** Tamanho do vídeo em segundos: sugere um trecho desse tamanho. */
  duracaoAlvo?: number;
  /** O áudio da pessoa está sendo guardado: bom segurar o "Pronto". Fechar antes não perde nada, ele termina sozinho. */
  aoOcupar?: (ocupado: boolean) => void;
};

/** Áudios abertos nesta visita, pelo id do arquivo guardado: dá para reajustar o trecho sobre a música inteira. */
const abertos = new Map<string, { audio: AudioAberto; som: Som }>();

const ABAS: [FonteSom, string][] = [
  ["trilha", "Trilhas"],
  ["youtube", "YouTube"],
  ["audio", "Meu áudio"],
];
type Candidato = { som: Som; aberto?: AudioAberto; /** acabou de ser escolhida: já toca */ toca?: boolean };

/** Escolher a música (trilha da casa, YouTube ou áudio da pessoa) e o trecho. */
export default function EscolheMusica({ valor, onChange, contexto, duracaoAlvo, aoOcupar }: Props) {
  const [aba, setAba] = useState<FonteSom>(valor?.fonte ?? "trilha");
  const [trocando, setTrocando] = useState(false);
  /** Escolhida agora: o YouTube ainda por confirmar, ou o áudio aberto com o trecho sobre o original. */
  const [novo, setNovo] = useState<Candidato | null>(null);
  const [aviso, setAviso] = useState("");
  /** O link que o player não abriu volta para o campo: tentar de novo é um toque só. */
  const [linkFalho, setLinkFalho] = useState("");
  const [guardando, setGuardando] = useState<number | null>(null);
  const fila = useRef<{ timer: number; fio: AbortController | null; feito: string }>({ timer: 0, fio: null, feito: "" });
  const fora = useRef({ onChange, aoOcupar });
  fora.current = { onChange, aoOcupar };
  const vivo = useRef(true);
  useEffect(() => {
    vivo.current = true;
    return () => void (vivo.current = false);
  }, []);

  // Voltou à tela com um áudio próprio: abre o que está guardado para a régua ter o desenho da música.
  const idAudio = valor?.fonte === "audio" ? valor.id : "";
  useEffect(() => {
    if (!idAudio || novo?.som.fonte === "audio") return;
    const ja = abertos.get(idAudio);
    if (ja) return setNovo({ som: ja.som, aberto: ja.audio });
    let ok = true;
    void lerLocal(idAudio)
      .then((b) => b && abrirAudio(new File([b], "musica.m4a", { type: b.type })))
      .then((audio) => {
        if (!audio || !ok || !valor) return;
        const som = { ...valor, duracao: audio.duracao };
        abertos.set(idAudio, { audio, som });
        setNovo({ som, aberto: audio });
      })
      .catch(() => undefined);
    return () => void (ok = false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idAudio]);

  /** Grava o trecho do áudio da pessoa um instante depois da última mexida. */
  const guardaAudio = (audio: AudioAberto, som: Som, ja = false) => {
    const f = fila.current;
    window.clearTimeout(f.timer);
    f.fio?.abort();
    const fio = (f.fio = new AbortController());
    setGuardando(0);
    fora.current.aoOcupar?.(true);
    f.timer = window.setTimeout(
      () => {
        void gravarTrecho(audio, som.inicio, som.fim, fio.signal, (p) => vivo.current && setGuardando(p)).then(
          ({ id, duracao }) => {
            const velho = f.feito;
            f.feito = id;
            abertos.set(id, { audio, som });
            fora.current.onChange({ ...som, id, duracao, inicio: 0, fim: 0 });
            if (velho) {
              abertos.delete(velho);
              void apagarLocal([velho]);
            }
            fora.current.aoOcupar?.(false);
            if (vivo.current) setGuardando(null);
          },
          (err: unknown) => {
            if (fio.signal.aborted) return;
            fora.current.aoOcupar?.(false);
            if (!vivo.current) return;
            setGuardando(null);
            setAviso(err instanceof ErroAudio ? err.message : "Não deu para preparar a música. Tente de novo.");
          },
        );
      },
      ja ? 0 : 700,
    );
  };
  const cancelaAudio = () => {
    const f = fila.current;
    window.clearTimeout(f.timer);
    f.fio?.abort();
    setGuardando(null);
    fora.current.aoOcupar?.(false);
  };

  const base = { inicio: 0, fim: 0, ...(contexto === "carta" ? { repetir: true } : {}) };
  /** No vídeo a música já entra do tamanho dele. */
  const comeco = (duracao: number, max = Infinity) => {
    const alvo = contexto === "montagem" && duracaoAlvo ? duracaoAlvo : duracao > max ? 60 : 0;
    if (!alvo || !duracao || alvo >= duracao) return {};
    const t = trechoSugerido(duracao, alvo);
    return ehInteira(t, duracao) ? {} : t;
  };
  const escolheTrilha = (t: Trilha) => {
    cancelaAudio();
    const som: Som = { fonte: "trilha", id: t.id, titulo: t.nome, autor: t.autor, duracao: t.duracao, ...base, ...comeco(t.duracao) };
    setNovo({ som, toca: true });
    onChange(som);
    setTrocando(false);
    setAviso("");
  };
  const escolheVideo = (v: VideoAchado, inicio: number) => {
    cancelaAudio();
    setAviso("");
    // A duração só o player sabe: até lá, o ponto que veio no link vale como começo.
    setNovo({ som: { fonte: "youtube", id: v.id, titulo: v.titulo, ...(v.canal ? { autor: v.canal } : {}), duracao: 0, ...base, inicio: Math.floor(inicio) }, toca: true });
    fora.current.aoOcupar?.(true);
    setTrocando(false);
  };
  const escolheArquivo = async (arquivo: File) => {
    const audio = await abrirAudio(arquivo);
    if (!vivo.current) return;
    const som: Som = { fonte: "audio", id: "", titulo: audio.nome, duracao: audio.duracao, ...base, ...comeco(audio.duracao, MAX_AUDIO) };
    setAviso("");
    setNovo({ som, aberto: audio, toca: true });
    setTrocando(false);
    guardaAudio(audio, som, true);
  };

  const atual = trocando ? null : (novo ?? (valor && { som: valor }));
  // Na carta aberta de novo em outro aparelho, o áudio pode não estar aqui.
  if (atual) {
    const { som, aberto } = atual as Candidato;
    const mudar = (s: Som) => {
      setAviso("");
      setNovo({ som: s, aberto });
      if (aberto) guardaAudio(aberto, s);
      else if (s.fonte !== "youtube" || valor?.id === s.id) onChange(s);
    };
    return (
      <div className="musica">
        <AjusteMusica
          key={`${som.fonte}${aberto?.url ?? som.id}`}
          som={som}
          aberto={aberto}
          contexto={contexto}
          duracaoAlvo={duracaoAlvo}
          nova={Boolean((atual as Candidato).toca)}
          onMudar={mudar}
          onConfirmar={(s, saindo) => {
            // Saiu para escolher outra: esta não vale.
            if (saindo && vivo.current) return;
            fora.current.aoOcupar?.(false);
            if (valor?.id === s.id) return;
            if (!saindo) setNovo({ som: s });
            fora.current.onChange(s);
          }}
          onRecusar={(m) => {
            fora.current.aoOcupar?.(false);
            if (som.fonte === "youtube") {
              setAviso(AVISO_YOUTUBE[m]);
              setLinkFalho(`https://youtu.be/${som.id}${som.inicio >= 1 ? `?t=${Math.floor(som.inicio)}` : ""}`);
              // Sem internet não é culpa da música: o que já estava escolhido fica.
              if (m !== "rede" && valor?.id === som.id) onChange(null);
              setNovo(null);
              setAba("youtube");
              setTrocando(true);
            } else setAviso("Não deu para tocar esta música agora. Confira a internet.");
          }}
        />
        {som.fonte === "audio" && aberto ? (
          <label className="musica-campo">
            <span>Nome que aparece na carta</span>
            <input
              value={som.titulo}
              maxLength={120}
              onChange={(e) => {
                const titulo = e.target.value;
                setNovo({ som: { ...som, titulo }, aberto });
                if (valor?.fonte === "audio" && guardando === null) onChange({ ...valor, titulo });
              }}
            />
          </label>
        ) : null}
        {guardando !== null ? (
          <p className="musica-guardando" role="status">
            <progress max={1} value={guardando} aria-label="Guardando a música" /> Guardando a música…
          </p>
        ) : null}
        {aviso ? (
          <p className="musica-aviso" role="alert">
            {aviso}
          </p>
        ) : null}
        {som.fonte === "youtube" && contexto === "montagem" ? <p className="musica-dica">A música do YouTube toca com o vídeo na carta, mas não vai junto no arquivo baixado.</p> : null}
        <div className="musica-pe">
          <button
            type="button"
            onClick={() => {
              void liberarSom();
              setAba(som.fonte);
              setTrocando(true);
            }}
          >
            Trocar
          </button>
          <button
            type="button"
            onClick={() => {
              toque();
              cancelaAudio();
              setNovo(null);
              setTrocando(true);
              onChange(null);
            }}
          >
            Tirar a música
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="musica">
      <div className="segmento" role="tablist" aria-label="De onde vem a música">
        {ABAS.map(([id, nome]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`musica-aba-${id}`}
            aria-selected={aba === id}
            aria-controls="musica-painel"
            tabIndex={aba === id ? 0 : -1}
            onClick={() => {
              toque();
              setAba(id);
              setAviso("");
            }}
            onKeyDown={(e) => {
              const lado = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
              if (!lado) return;
              const k = ABAS[(ABAS.findIndex(([x]) => x === aba) + lado + 3) % 3][0];
              setAba(k);
              document.getElementById(`musica-aba-${k}`)?.focus();
            }}
          >
            {nome}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="musica-painel" aria-labelledby={`musica-aba-${aba}`}>
        {aba === "trilha" ? <Trilhas atual={valor?.id} onEscolher={escolheTrilha} /> : null}
        {aba === "youtube" ? <YouTube aviso={aviso} link={aviso ? linkFalho : ""} onEscolher={escolheVideo} /> : null}
        {aba === "audio" ? <MeuAudio onArquivo={escolheArquivo} /> : null}
      </div>
      {valor ? (
        <div className="musica-pe">
          <button type="button" onClick={() => setTrocando(false)}>
            Ficar com {valor.titulo}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Trilhas({ atual, onEscolher }: { atual?: string; onEscolher: (t: Trilha) => void }) {
  const [ouve, setOuve] = useState<{ id: string; estado: EstadoSom } | null>(null);
  const toca = useRef<{ id: string; t: TocadorDeMusica; solta: () => void } | null>(null);
  const barra = useRef<HTMLSpanElement>(null);
  const para = () => {
    toca.current?.t.destruir();
    toca.current?.solta();
    toca.current = null;
    setOuve(null);
  };
  useEffect(
    () => () => {
      toca.current?.t.destruir();
      toca.current?.solta();
    },
    [],
  );
  useEffect(() => {
    if (!ouve) return;
    const i = window.setInterval(() => {
      const t = toca.current?.t;
      if (t && barra.current) barra.current.style.transform = `scaleX(${Math.min(1, t.tempo() / Math.max(1, t.duracao()))})`;
    }, 100);
    return () => window.clearInterval(i);
  }, [ouve]);
  const previa = (x: Trilha) => {
    toque();
    if (toca.current?.id === x.id) return para();
    para();
    const t = tocadorDeArquivo({ inicio: 0, fim: 0, duracao: x.duracao }, arquivoDaTrilha(x.id), { suave: 0.25 });
    toca.current = { id: x.id, t, solta: tomarSom(para) };
    setOuve({ id: x.id, estado: "carregando" });
    t.aoMudar((e) => (e === "fim" || e === "erro" ? para() : setOuve({ id: x.id, estado: e })));
    void t.tocar();
  };
  return (
    <>
      <ul className="trilhas">
        {TRILHAS.map((t) => {
          const esta = ouve?.id === t.id;
          return (
            <li key={t.id} data-tocando={esta || undefined}>
              <button type="button" className="trilha-previa" aria-pressed={esta} aria-label={`${esta ? "Parar" : "Ouvir"} ${t.nome}`} onClick={() => previa(t)}>
                <span className="trilha-capa">
                  <img src={capaDaTrilha(t.id)} alt="" width={56} height={56} loading="lazy" />
                  <i aria-hidden="true">{esta && ouve?.estado === "carregando" ? <Loader2 size={18} className="gira" /> : esta ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}</i>
                </span>
                <span className="trilha-nome">
                  <b>{t.nome}</b>
                  <span>{t.clima}</span>
                  <small>
                    {t.autor} · {relogio(t.duracao)}
                  </small>
                </span>
              </button>
              <button
                type="button"
                className="trilha-usar"
                aria-label={`Usar ${t.nome}`}
                onClick={() => {
                  toque("medio");
                  void liberarSom();
                  para();
                  onEscolher(t);
                }}
              >
                {atual === t.id ? "Escolhida" : "Usar"}
              </button>
              {esta ? <span className="trilha-barra" ref={barra} aria-hidden="true" /> : null}
            </li>
          );
        })}
      </ul>
      <p className="musica-dica">
        Interpretações e composições próprias.{" "}
        <Link to="/creditos" target="_blank">
          Ver os créditos
        </Link>
      </p>
    </>
  );
}

let temBusca: Promise<boolean> | null = null;

function YouTube({ aviso, link: linkAntes, onEscolher }: { aviso: string; link: string; onEscolher: (v: VideoAchado, inicio: number) => void }) {
  const [texto, setTexto] = useState(linkAntes);
  const [busca, setBusca] = useState(false);
  const [lendo, setLendo] = useState(false);
  const [erro, setErro] = useState(aviso);
  const [achados, setAchados] = useState<VideoAchado[] | null>(null);
  const vez = useRef(0);
  useEffect(() => {
    let vivo = true;
    temBusca ??= temBuscaYouTube().catch(() => ((temBusca = null), false));
    void temBusca.then((t) => vivo && setBusca(t));
    return () => {
      vivo = false;
      vez.current = -1;
    };
  }, []);

  const vai = async (t: string, enviou = false) => {
    const minha = ++vez.current;
    setErro("");
    const link = lerLinkYouTube(t);
    if (link) {
      setAchados(null);
      setLendo(true);
      const r = await conferirYouTube({ data: link.id }).catch(() => ({ ok: false as const, motivo: "rede" as const }));
      if (minha !== vez.current) return;
      setLendo(false);
      if (r.ok) onEscolher(r.video, link.inicio);
      else setErro(AVISO_YOUTUBE[r.motivo]);
      return;
    }
    setLendo(false);
    if (!enviou || !t.trim()) return;
    const dica = dicaDoLink(t);
    if (dica || !busca) return setErro(dica || "Cole aqui o link da música no YouTube.");
    setLendo(true);
    const r = await buscarYouTube({ data: t }).catch(() => ({ ok: false as const }));
    if (minha !== vez.current) return;
    setLendo(false);
    if (!r.ok) return setErro("A busca não respondeu agora. Você ainda pode colar o link da música.");
    setAchados(r.videos);
    if (!r.videos.length) setErro("Não achei essa música. Tente com o nome do cantor junto.");
  };

  return (
    <div className="yt-escolha">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void liberarSom();
          void vai(texto, true);
        }}
      >
        <label className="musica-campo">
          <span>{busca ? "Nome da música ou link do YouTube" : "Link da música no YouTube"}</span>
          <span className="yt-linha">
            <input
              value={texto}
              type="text"
              inputMode={busca ? "search" : "url"}
              enterKeyHint={busca ? "search" : "go"}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={busca ? "Ex.: Eu sei que vou te amar" : "https://youtu.be/…"}
              aria-describedby="yt-erro"
              onChange={(e) => {
                setTexto(e.target.value);
                void vai(e.target.value);
              }}
            />
            <button type="submit" aria-label={busca ? "Procurar" : "Abrir a música"} disabled={!texto.trim() || lendo}>
              {lendo ? <Loader2 size={20} className="gira" /> : <Search size={20} />}
            </button>
          </span>
        </label>
      </form>
      <p id="yt-erro" className={erro ? "musica-aviso" : "sr-only"} role="alert">
        {erro}
      </p>
      {achados?.length ? (
        <ul className="trilhas">
          {achados.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                className="trilha-previa"
                onClick={() => {
                  void liberarSom();
                  onEscolher(v, 0);
                }}
              >
                <img className="yt-capa" src={v.capa} alt="" width={96} height={54} loading="lazy" />
                <span className="trilha-nome">
                  <b>{v.titulo}</b>
                  <small>{v.canal}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <ol className="yt-passos">
          <li>Abra a música no YouTube.</li>
          <li>Toque em Compartilhar e depois em Copiar link.</li>
          <li>Volte aqui e cole.</li>
        </ol>
      )}
      <p className="musica-dica">
        O vídeo aparece no topo da carta, no player do YouTube, e pode ter anúncios. Ao usar, valem os{" "}
        <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">
          Termos do YouTube
        </a>
        .
      </p>
    </div>
  );
}

function MeuAudio({ onArquivo }: { onArquivo: (f: File) => Promise<void> }) {
  const campo = useRef<HTMLInputElement>(null);
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState("");
  return (
    <div className="meu-audio">
      <input
        ref={campo}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setErro("");
          setAbrindo(true);
          onArquivo(f)
            .catch((err: unknown) => setErro(err instanceof ErroAudio ? err.message : "Não deu para abrir este arquivo. Tente outro."))
            .finally(() => setAbrindo(false));
        }}
      />
      <button
        type="button"
        className="meu-audio-botao"
        disabled={abrindo}
        onClick={() => {
          void liberarSom();
          campo.current?.click();
        }}
      >
        {abrindo ? <Loader2 size={24} className="gira" /> : <FileAudio size={24} />}
        <b>{abrindo ? "Abrindo a música…" : "Escolher um áudio do aparelho"}</b>
        <span>MP3, M4A, WAV e outros, até 15 minutos</span>
      </button>
      {erro ? (
        <p className="musica-aviso" role="alert">
          {erro}
        </p>
      ) : null}
      <p className="musica-dica">Use uma música sua ou que você tenha direito de usar. Só o trecho escolhido vai na carta.</p>
    </div>
  );
}
