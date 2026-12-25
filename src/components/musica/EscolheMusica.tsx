import { Check, Pause, Play, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { LIMITES, type FonteSom, type Som } from "@/lib/midia";
import { guardarLocal } from "@/lib/midia-local";
import { relogio } from "@/lib/relogio";
import { abrirAudio, contextoDeSom, gravarAac, picosDe } from "@/lib/som/arquivo";
import type { Tocador } from "@/lib/som/tocador";
import { criarTocador } from "@/lib/som/tocador";
import type { TocadorYouTube } from "@/lib/som/youtube";
import { capaDaTrilha, TRILHAS } from "@/lib/trilhas";
import { cn } from "@/lib/utils";
import { Trecho } from "./Trecho";
import "./musica.css";

type Props = {
  valor: Som | null;
  onChange: (som: Som | null) => void;
  /** Na carta a música é um extra com preço; no vídeo ela já está incluída. */
  contexto: "carta" | "montagem";
  /** Tamanho do vídeo em segundos: sugere um trecho desse tamanho. */
  duracaoAlvo?: number;
};

const ABAS: { id: FonteSom; nome: string }[] = [
  { id: "trilha", nome: "Da casa" },
  { id: "youtube", nome: "YouTube" },
  { id: "audio", nome: "Meu áudio" },
];
const MAX_AUDIO = 7 * 60;

/** Escolher a música (trilha da casa, YouTube ou áudio da pessoa) e o trecho. */
export default function EscolheMusica({ valor, onChange, contexto, duracaoAlvo }: Props) {
  const [aba, setAba] = useState<FonteSom>(valor?.fonte ?? "trilha");
  const repetir = contexto === "carta";
  const ouvir = useOuvir(valor);
  return (
    <div className="musica">
      <div className="musica-abas" role="tablist" aria-label="De onde vem a música">
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            id={`musica-aba-${a.id}`}
            aria-selected={aba === a.id}
            aria-controls="musica-painel"
            onClick={() => {
              ouvir.parar();
              setAba(a.id);
            }}
          >
            {a.nome}
          </button>
        ))}
      </div>
      <div id="musica-painel" role="tabpanel" aria-labelledby={`musica-aba-${aba}`}>
        {aba === "trilha" ? <DaCasa valor={valor} repetir={repetir} onChange={onChange} ouvir={ouvir} alvo={duracaoAlvo} /> : null}
        {aba === "youtube" ? <DoYouTube valor={valor?.fonte === "youtube" ? valor : null} repetir={repetir} onChange={onChange} contexto={contexto} alvo={duracaoAlvo} /> : null}
        {aba === "audio" ? <MeuAudio valor={valor?.fonte === "audio" ? valor : null} repetir={repetir} onChange={onChange} ouvir={ouvir} alvo={duracaoAlvo} /> : null}
      </div>
      {valor ? (
        <div className="musica-pe">
          {contexto === "carta" ? (
            <label className="musica-repete">
              <input type="checkbox" checked={Boolean(valor.repetir)} onChange={(e) => onChange({ ...valor, repetir: e.target.checked || undefined })} />
              Repetir enquanto a carta estiver aberta
            </label>
          ) : null}
          <button
            type="button"
            className="musica-tira"
            onClick={() => {
              ouvir.parar();
              onChange(null);
            }}
          >
            Deixar sem música
          </button>
        </div>
      ) : null}
    </div>
  );
}

type Ouvir = { tocando: string | null; tempo?: number; alterna: (som: Som) => void; parar: () => void };

/** Uma amostra por vez. Mudou o trecho enquanto toca? Recomeça já no novo começo. */
function useOuvir(valor: Som | null): Ouvir {
  const t = useRef<{ chave: string; t: Tocador } | null>(null);
  const vez = useRef(0);
  const [tocando, setTocando] = useState<string | null>(null);
  const [tempo, setTempo] = useState<number>();
  const chave = (s: Som) => `${s.id}|${s.inicio}|${s.fim}`;
  const parar = useCallback(() => {
    vez.current++;
    t.current?.t.destruir();
    t.current = null;
    setTocando(null);
    setTempo(undefined);
  }, []);
  const toca = useCallback(
    async (som: Som) => {
      parar();
      const minha = ++vez.current;
      setTocando(som.id);
      const novo = await criarTocador({ ...som, repetir: false }).catch(() => null);
      if (!novo || minha !== vez.current) return void novo?.destruir();
      t.current = { chave: chave(som), t: novo };
      novo.aoMudar((e) => (e === "fim" || e === "erro" || e === "parado") && minha === vez.current && parar());
      if (!(await novo.tocar()) && minha === vez.current) parar();
    },
    [parar],
  );
  useEffect(() => parar, [parar]);
  useEffect(() => {
    if (!tocando) return;
    const i = window.setInterval(() => t.current && setTempo(t.current.t.tempo()), 60);
    return () => window.clearInterval(i);
  }, [tocando]);
  const agora = valor && valor.fonte !== "youtube" ? chave(valor) : "";
  useEffect(() => {
    if (!valor || !t.current || tocando !== valor.id || t.current.chave === agora) return;
    const espera = window.setTimeout(() => void toca(valor), 260);
    return () => window.clearTimeout(espera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agora]);
  return { tocando, tempo, parar, alterna: (som) => (tocando === som.id ? parar() : void toca(som)) };
}

type Aba = { valor: Som | null; repetir: boolean; onChange: (s: Som | null) => void; ouvir: Ouvir; alvo?: number };

function DaCasa({ valor, repetir, onChange, ouvir, alvo }: Aba) {
  return (
    <ul className="musica-lista">
      {TRILHAS.map((f) => {
        const ligada = valor?.fonte === "trilha" && valor.id === f.id;
        const som: Som = ligada ? valor : { fonte: "trilha", id: f.id, titulo: f.nome, autor: f.autor, duracao: f.duracao, inicio: 0, fim: 0, ...(repetir ? { repetir: true } : {}) };
        const toca = ouvir.tocando === f.id;
        return (
          <li key={f.id} className={cn("musica-faixa", ligada && "ligada", toca && "toca")}>
            <div className="musica-linha">
              <button type="button" className="musica-capa" aria-label={toca ? `Parar ${f.nome}` : `Escolher e ouvir ${f.nome}`} onClick={() => {
                // Ouvir também escolhe: quem gosta do que ouve toca em "Pronto" e espera que ela vá.
                if (!ligada) onChange(som);
                ouvir.alterna(som);
              }}>
                <img src={capaDaTrilha(f.id)} alt="" width={64} height={64} loading="lazy" />
                <span>{toca ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</span>
              </button>
              <button
                type="button"
                className="musica-nome"
                aria-pressed={ligada}
                onClick={() => {
                  if (!ligada) onChange(som);
                  if (!toca) ouvir.alterna(som);
                }}
              >
                <b>{f.nome}</b>
                <span>{f.clima}</span>
              </button>
              <span className="musica-tempo">{ligada ? <Check size={20} aria-label="Escolhida" /> : relogio(f.duracao)}</span>
            </div>
            {ligada ? <Trecho duracao={f.duracao} inicio={valor.inicio} fim={valor.fim} picos={f.picos} alvo={alvo} agulha={toca && ouvir.tempo !== undefined ? valor.inicio + ouvir.tempo : undefined} onChange={(inicio, fim) => onChange({ ...valor, inicio, fim })} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

function DoYouTube({ valor, repetir, onChange, contexto, alvo }: Omit<Aba, "ouvir"> & { contexto: Props["contexto"] }) {
  const lugar = useRef<HTMLDivElement>(null);
  const player = useRef<TocadorYouTube | null>(null);
  const [link, setLink] = useState("");
  const [id, setId] = useState(valor?.id ?? "");
  const [erro, setErro] = useState("");
  const [pronto, setPronto] = useState(false);
  const muda = useRef(onChange);
  const guarda = useRef(valor);
  useEffect(() => {
    muda.current = onChange;
    guarda.current = valor;
  });
  useEffect(() => {
    if (!id || !lugar.current) return;
    let vivo = true;
    setErro("");
    setPronto(false);
    const antes = guarda.current?.id === id ? guarda.current : null;
    void import("@/lib/som/youtube")
      .then((m) => m.tocadorYouTube({ id, inicio: antes?.inicio ?? 0, fim: 0, duracao: 0 }, { lugar: lugar.current ?? undefined }))
      .then(
        (t) => {
          if (!vivo) return t.destruir();
          player.current = t;
          const f = t.ficha();
          setPronto(true);
          if (!f.duracao) return setErro("Vídeo ao vivo não dá para usar. Escolha outro.");
          muda.current({ fonte: "youtube", id, titulo: f.titulo || antes?.titulo || "Vídeo do YouTube", ...(f.autor ? { autor: f.autor } : {}), duracao: f.duracao, inicio: antes?.inicio ?? 0, fim: antes?.fim ?? 0, ...(repetir ? { repetir: true } : {}) });
        },
        (e: Error) => vivo && setErro(e.message),
      );
    return () => {
      vivo = false;
      player.current?.destruir();
      player.current = null;
    };
  }, [id, repetir]);
  async function usa(texto: string) {
    setLink(texto);
    if (!texto.trim()) return setErro("");
    const { idDoYouTube } = await import("@/lib/som/youtube");
    const novo = idDoYouTube(texto);
    if (novo) setId(novo);
    else if (texto.length > 14) setErro("Este link não é de um vídeo do YouTube.");
  }
  return (
    <div className="musica-bloco">
      <label className="musica-campo">
        Link do vídeo
        <input type="url" inputMode="url" autoComplete="off" placeholder="youtube.com/watch?v=…" value={link} onChange={(e) => void usa(e.target.value)} />
      </label>
      {erro ? (
        <p role="alert" className="musica-erro">
          {erro}
        </p>
      ) : null}
      {id ? <div className={cn("musica-youtube", !pronto && !erro && "abrindo")} ref={lugar} hidden={Boolean(erro)} /> : <p className="musica-dica">No YouTube, toque em Compartilhar, copie o link e cole aqui.</p>}
      {valor && valor.duracao ? (
        <>
          <p className="musica-titulo">{valor.titulo}</p>
          <Trecho
            duracao={valor.duracao}
            inicio={valor.inicio}
            fim={valor.fim}
            alvo={alvo}
            onChange={(inicio, fim) => {
              if (inicio !== valor.inicio) player.current?.irPara(inicio);
              onChange({ ...valor, inicio, fim });
            }}
          />
        </>
      ) : null}
      <p className="musica-dica">{contexto === "carta" ? "O vídeo aparece pequeno no alto da carta e pode ter anúncio do YouTube." : "Toca junto na carta, com o vídeo do YouTube à vista. No arquivo baixado, o som do YouTube não entra."}</p>
    </div>
  );
}

const picosPorId = new Map<string, number[]>();
function MeuAudio({ valor, repetir, onChange, ouvir, alvo }: Aba) {
  const campo = useRef<HTMLInputElement>(null);
  const [abrindo, setAbrindo] = useState(false);
  const [erro, setErro] = useState("");
  const [, redesenha] = useState(0);
  const id = valor?.id;
  useEffect(() => {
    if (!id || picosPorId.has(id)) return;
    let vivo = true;
    void (async () => {
      const { urlDaMidia } = await import("@/lib/midia-local");
      const b = await abrirAudio(await (await fetch(await urlDaMidia(id))).blob());
      picosPorId.set(id, picosDe(b, 120));
      if (vivo) redesenha((n) => n + 1);
    })().catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [id]);
  async function abre(arquivo: File | undefined) {
    if (!arquivo) return;
    void contextoDeSom().resume();
    ouvir.parar();
    setErro("");
    setAbrindo(true);
    try {
      if (arquivo.size > 80 * 1024 * 1024) throw new Error("Este arquivo é grande demais. Escolha um áudio de até 7 minutos.");
      const b = await abrirAudio(arquivo);
      if (b.duration > MAX_AUDIO) throw new Error("Escolha um áudio de até 7 minutos.");
      if (b.duration < LIMITES.trecho) throw new Error("Este áudio é curto demais. Escolha um de 5 segundos ou mais.");
      // MP3 e M4A leves vão como vieram; o resto vira AAC do tamanho que cabe.
      const serve = /audio\/(mpeg|mp3|mp4|x-m4a|aac)/.test(arquivo.type) && arquivo.size <= LIMITES.audio;
      const blob = serve ? new Blob([arquivo], { type: /mpeg|mp3/.test(arquivo.type) ? "audio/mpeg" : "audio/mp4" }) : await gravarAac(b, Math.min(128_000, Math.floor((LIMITES.audio * 8 * 0.94) / b.duration)));
      if (blob.size > LIMITES.audio) throw new Error("Este áudio ficou grande demais. Escolha um mais curto.");
      const novo = await guardarLocal(blob);
      picosPorId.set(novo, picosDe(b, 120));
      onChange({ fonte: "audio", id: novo, titulo: arquivo.name.replace(/\.\w{2,5}$/, "").replace(/[_-]+/g, " ").slice(0, 120) || "Meu áudio", duracao: Math.round(b.duration * 100) / 100, inicio: 0, fim: 0, ...(repetir ? { repetir: true } : {}) });
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para abrir este áudio.");
    } finally {
      setAbrindo(false);
    }
  }
  const toca = Boolean(valor && ouvir.tocando === valor.id);
  return (
    <div className="musica-bloco">
      <input ref={campo} type="file" hidden accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" onChange={(e) => (void abre(e.target.files?.[0]), (e.target.value = ""))} />
      {valor ? (
        <>
          <div className="musica-linha">
            <button type="button" className="musica-capa lisa" aria-label={toca ? "Parar" : "Ouvir o trecho"} onClick={() => ouvir.alterna(valor)}>
              <span>{toca ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}</span>
            </button>
            <label className="musica-campo">
              Nome que aparece na carta
              <input value={valor.titulo} maxLength={60} onChange={(e) => onChange({ ...valor, titulo: e.target.value })} />
            </label>
          </div>
          <Trecho duracao={valor.duracao} inicio={valor.inicio} fim={valor.fim} picos={picosPorId.get(valor.id)} alvo={alvo} agulha={toca && ouvir.tempo !== undefined ? valor.inicio + ouvir.tempo : undefined} onChange={(inicio, fim) => onChange({ ...valor, inicio, fim })} />
        </>
      ) : null}
      <button type="button" className={valor ? "musica-outro" : "musica-solta"} disabled={abrindo} onClick={() => campo.current?.click()}>
        <Upload size={valor ? 18 : 26} aria-hidden="true" />
        {abrindo ? "Abrindo o áudio…" : valor ? "Trocar o áudio" : "Escolher um áudio do aparelho"}
      </button>
      {erro ? (
        <p role="alert" className="musica-erro">
          {erro}
        </p>
      ) : null}
      <p className="musica-dica">MP3, M4A ou gravação, com até 7 minutos. Use só o que é seu ou que você tem permissão para usar.</p>
    </div>
  );
}
