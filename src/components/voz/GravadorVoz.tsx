import { Mic, Pause, Play, RotateCcw, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { LIMITES } from "@/lib/midia";
import { guardarLocal } from "@/lib/midia-local";
import type { Voz } from "@/lib/pages";
import { toque } from "@/lib/toque";
import { ajudaDoMicrofone, ErroMicrofone, gravar, type Ajuda, type Gravacao } from "@/lib/voz/microfone";
import type { Preparado } from "@/lib/voz/preparar";
import { pecasDoSelo, relogio } from "./desenho";
import { OndaAoVivo } from "./OndaAoVivo";
import PlayerVoz from "./PlayerVoz";
import "./gravador-voz.css";

type Props = {
  /** Folha de baixo no celular, janela no computador. */
  aberto: boolean;
  onFechar: () => void;
  /** Gravação pronta e guardada em lib/midia-local. */
  onPronto: (voz: Voz) => void;
};

type Fase = "inicio" | "pedindo" | "gravando" | "pausado" | "preparando" | "pronto";
const MAX = LIMITES.vozSegundos;
const trazerPreparo = () => import("@/lib/voz/preparar");

/** Fechou sem querer? O que foi gravado e não entrou na carta espera aqui enquanto a página estiver aberta. */
let esquecido: Blob | null = null;

export default function GravadorVoz({ aberto, onFechar, onPronto }: Props) {
  const [fase, setFase] = useState<Fase>("inicio");
  const [ajuda, setAjuda] = useState<Ajuda | null>(null);
  const [aviso, setAviso] = useState("");
  const [segundos, setSegundos] = useState(0);
  const [feito, setFeito] = useState<(Preparado & { url: string }) | null>(null);
  const [certeza, setCerteza] = useState(false);
  const gravacao = useRef<Gravacao | null>(null);
  const halo = useRef<HTMLSpanElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const vivo = useRef(true);
  /** Cada gravação ou arquivo novo aposenta a resposta atrasada do anterior. */
  const vez = useRef(0);

  const nivel = useCallback(() => gravacao.current?.nivel() ?? 0, []);

  const preparar = useCallback(async (som: Blob) => {
    const minha = ++vez.current;
    setFase("preparando");
    setAjuda(null);
    setAviso("");
    try {
      const p = await (await trazerPreparo()).preparar(som);
      if (minha !== vez.current || !vivo.current) return p.cancelar();
      esquecido = som;
      setFeito({ ...p, url: URL.createObjectURL(p.previa) });
      setFase("pronto");
      toque();
    } catch (err) {
      if (minha !== vez.current || !vivo.current) return;
      const nossa = err instanceof (await trazerPreparo()).ErroVoz;
      if (!nossa) console.warn("[voz] preparar", err);
      setAjuda({ titulo: nossa ? (err as Error).message : "Não deu para preparar o recado. Tente de novo." });
      setFase("inicio");
    }
  }, []);

  useEffect(() => {
    vivo.current = true;
    void trazerPreparo().then((m) => m.aquecer()).catch(() => undefined);
    if (esquecido) void preparar(esquecido);
    return () => {
      vivo.current = false;
      vez.current++;
      const g = gravacao.current;
      gravacao.current = null;
      // Fechou gravando: solta o microfone, mas guarda o que já foi dito.
      if (g && g.tempo() > 3) void g.parar().then((som) => (esquecido = som));
      else g?.cancelar();
    };
  }, [preparar]);

  useEffect(
    () => () => {
      if (!feito) return;
      feito.cancelar();
      URL.revokeObjectURL(feito.url);
    },
    [feito],
  );

  const terminar = useCallback(async () => {
    const g = gravacao.current;
    if (!g) return;
    gravacao.current = null;
    toque("medio");
    setFase("preparando");
    const som = await g.parar();
    if (vivo.current) void preparar(som);
  }, [preparar]);

  async function comecar() {
    gravacao.current?.cancelar();
    gravacao.current = null;
    const minha = ++vez.current;
    setAjuda(null);
    setAviso("");
    setCerteza(false);
    setSegundos(0);
    setFase("pedindo");
    try {
      const g = await gravar({
        caiu: () => void terminar(),
        mudou: () => {
          g.pausar();
          setFase("pausado");
          setAviso("O aparelho pausou o microfone. Toque em Continuar.");
        },
      });
      // Fechou enquanto o aparelho perguntava.
      if (!vivo.current || minha !== vez.current) return g.cancelar();
      gravacao.current = g;
      esquecido = null;
      setFeito(null);
      toque("medio");
      setFase("gravando");
    } catch (err) {
      if (!vivo.current || minha !== vez.current) return;
      setAjuda(ajudaDoMicrofone(err instanceof ErroMicrofone ? err.motivo : "navegador"));
      setFase("inicio");
    }
  }

  // Relógio, limite, aviso de microfone mudo e o halo que responde à voz.
  useEffect(() => {
    if (fase !== "gravando") return;
    const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let ouviu = 0;
    const olha = window.setInterval(() => {
      const g = gravacao.current;
      if (!g) return;
      const s = g.tempo();
      if (s >= MAX) return void terminar();
      setSegundos(Math.floor(s));
      ouviu = Math.max(ouviu, g.nivel());
      setAviso(ouviu < 0.12 && s > 3 ? "Não estou ouvindo nada. Fale mais perto do microfone." : "");
    }, 200);
    let quadro = 0;
    let v = 0;
    const anda = () => {
      v += (nivel() - v) * 0.22;
      if (halo.current) halo.current.style.scale = (1 + v * 0.42).toFixed(3);
      quadro = requestAnimationFrame(anda);
    };
    if (!calma) quadro = requestAnimationFrame(anda);
    return () => {
      window.clearInterval(olha);
      cancelAnimationFrame(quadro);
    };
  }, [fase, nivel, terminar]);

  function pausa() {
    const g = gravacao.current;
    if (!g) return;
    toque();
    setAviso("");
    if (fase === "gravando") {
      g.pausar();
      setFase("pausado");
    } else {
      g.continuar();
      setFase("gravando");
    }
  }

  // Recomeçar apaga o que foi dito: com mais de 10 s, pede um segundo toque.
  function recomecar() {
    if (segundos >= 10 && !certeza) {
      setCerteza(true);
      window.setTimeout(() => setCerteza(false), 3500);
      return;
    }
    void comecar();
  }

  const noAr = fase === "gravando" || fase === "pausado";
  const falta = MAX - segundos;
  const dica = aviso || (feito?.baixinho ? "Quase não dá para ouvir. Se puder, grave mais perto do microfone." : feito?.cortado ? "O áudio era maior: ficaram os 3 primeiros minutos." : "É assim que fica na carta. Depois você muda o lugar e o tamanho.");

  return (
    <Folha
      aberta={aberto}
      onFechar={onFechar}
      titulo="Recado de voz"
      selo="Grátis"
      solta={!noAr && fase !== "pedindo"}
      className="gv"
      rodape={
        fase === "pronto" && feito ? (
          <Colocar feito={feito} onRefazer={() => setFase("inicio")} onPronto={onPronto} onErro={(titulo) => {
            setAjuda({ titulo });
            setFase("inicio");
          }} />
        ) : (
          <button type="button" className="gv-arquivo" disabled={fase !== "inicio"} onClick={() => campo.current?.click()}>
            <Upload size={18} aria-hidden="true" />
            Enviar um áudio do aparelho
          </button>
        )
      }
    >
      <p className="gv-fala" role="status">
        {fase === "gravando" ? "Gravando" : fase === "pausado" ? "Pausado" : fase === "preparando" ? "Preparando o recado" : fase === "pronto" ? "Recado pronto para ouvir" : ""}
      </p>
      {fase === "pronto" && feito ? (
        <div className="gv-pronto">
          <div className="gv-papel">
            <div className="gv-tira">
              <PlayerVoz voz={{ id: "", s: feito.s, picos: feito.picos }} url={feito.url} />
            </div>
          </div>
          <p className="gv-dica">{dica}</p>
        </div>
      ) : (
        <div className="gv-palco">
          {ajuda && fase === "inicio" ? (
            <div className="gv-ajuda" role="alert">
              <h3>{ajuda.titulo}</h3>
              {ajuda.texto ? <p>{ajuda.texto}</p> : null}
              {ajuda.passos ? (
                <ol>
                  {ajuda.passos.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ol>
              ) : null}
              {ajuda.nota ? <p className="gv-nota">{ajuda.nota}</p> : null}
            </div>
          ) : (
            <div className="gv-escuta">
              <p className="gv-relogio" role="timer">
                {relogio(segundos)}
              </p>
              <p className={falta <= 10 && noAr ? "gv-falta is-pouco" : "gv-falta"}>
                {noAr ? aviso || (fase === "pausado" ? "Pausado" : `faltam ${relogio(falta)}`) : fase === "preparando" ? "Preparando…" : "Até 3 minutos, de graça"}
              </p>
              <OndaAoVivo key={fase === "inicio" || fase === "pedindo" ? "nova" : "onda"} nivel={nivel} gravando={fase === "gravando"} />
            </div>
          )}
          <div className="gv-botoes">
            {noAr ? (
              <button type="button" className="gv-lado" onClick={pausa}>
                <i>{fase === "gravando" ? <Pause size={22} /> : <Play size={22} />}</i>
                {fase === "gravando" ? "Pausar" : "Continuar"}
              </button>
            ) : null}
            <button type="button" className="gv-grava" data-fase={fase} disabled={fase === "pedindo" || fase === "preparando"} onClick={() => (noAr ? void terminar() : void comecar())}>
              <i>
                <span ref={halo} className="gv-halo" />
                <Lacre />
                <Mic className="gv-mic" size={34} strokeWidth={1.8} />
                <span className="gv-pare" />
              </i>
              {noAr ? "Terminar" : fase === "pedindo" ? "Toque em Permitir" : "Gravar"}
            </button>
            {noAr ? (
              <button type="button" className={certeza ? "gv-lado is-certeza" : "gv-lado"} onClick={recomecar}>
                <i>
                  <RotateCcw size={21} />
                </i>
                {certeza ? "Apagar tudo?" : "Recomeçar"}
              </button>
            ) : null}
          </div>
          {noAr ? null : feito && fase === "inicio" ? (
            <button type="button" className="gv-volta" onClick={() => setFase("pronto")}>
              Voltar ao recado de {relogio(feito.s)}
            </button>
          ) : (
            <p className="gv-dica">{ajuda ? "" : "O aparelho pede o microfone só para gravar este recado."}</p>
          )}
        </div>
      )}
      <input
        ref={campo}
        type="file"
        accept="audio/*,.opus,.ogg,.oga,.m4a,.mp3,.aac,.wav,application/ogg"
        hidden
        onChange={(e) => {
          const arquivo = e.target.files?.[0];
          e.target.value = "";
          if (arquivo) void preparar(arquivo);
        }}
      />
    </Folha>
  );
}

const cera = pecasDoSelo();
/** O mesmo lacre da carta, em tamanho de botão. */
function Lacre() {
  return (
    <svg viewBox="0 0 96 97" aria-hidden="true">
      <defs>
        <radialGradient id="gv-cera" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#dc5a79" />
          <stop offset="0.5" stopColor="#b62f51" />
          <stop offset="1" stopColor="#8a1e3a" />
        </radialGradient>
        <linearGradient id="gv-fundo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#96233f" />
          <stop offset="1" stopColor="#b23052" />
        </linearGradient>
      </defs>
      <path d={cera[0].d} fill="#3c0e1a" opacity="0.28" />
      <path d={cera[1].d} fill="url(#gv-cera)" />
      <path d={cera[2].d} fill="url(#gv-fundo)" />
    </svg>
  );
}

function Colocar({ feito, onRefazer, onPronto, onErro }: { feito: Preparado; onRefazer: () => void; onPronto: (voz: Voz) => void; onErro: (texto: string) => void }) {
  const fechar = useFecharFolha();
  const [parte, setParte] = useState(0);
  const [indo, setIndo] = useState(false);
  useEffect(() => feito.aoAndar(setParte), [feito]);
  async function coloca() {
    toque("medio");
    setIndo(true);
    try {
      const id = await guardarLocal(await feito.arquivo);
      esquecido = null;
      fechar(() => onPronto({ id, s: feito.s, picos: feito.picos }));
    } catch (err) {
      setIndo(false);
      onErro(err instanceof Error && err.name === "Error" ? err.message : "Não deu para preparar o recado. Grave de novo.");
    }
  }
  return (
    <div className="gv-fim">
      <button type="button" className="gv-refaz" disabled={indo} onClick={onRefazer}>
        Gravar de novo
      </button>
      <button type="button" className="gv-coloca" disabled={indo} onClick={() => void coloca()}>
        {indo ? `Colocando… ${parte < 1 ? `${Math.round(parte * 100)}%` : ""}` : "Colocar na carta"}
      </button>
    </div>
  );
}
