import { Mic, RotateCcw, Square, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Folha, useFecharFolha } from "@/components/app/Folha";
import { LIMITES } from "@/lib/midia";
import { guardarLocal } from "@/lib/midia-local";
import type { Voz } from "@/lib/pages";
import { relogio } from "@/lib/relogio";
import { abrirAudio, contextoDeSom, gravarAac, picosDe, recortar } from "@/lib/som/arquivo";
import { toque } from "@/lib/toque";
import { cn } from "@/lib/utils";
import PlayerVoz from "./PlayerVoz";
import "./voz.css";

type Props = {
  /** Folha de baixo no celular, janela no computador. */
  aberto: boolean;
  onFechar: () => void;
  /** Gravação pronta e guardada em lib/midia-local. */
  onPronto: (voz: Voz) => void;
};

type Fase = "inicio" | "pedindo" | "gravando" | "preparando" | "pronto";

/** Tira o silêncio das pontas, iguala o volume e guarda em AAC neste aparelho. */
async function preparar(arquivo: Blob): Promise<Voz> {
  const b = await abrirAudio(arquivo);
  const x = b.getChannelData(0);
  const bloco = Math.floor(b.sampleRate * 0.02);
  const forca: number[] = [];
  for (let i = 0; i + bloco <= x.length; i += bloco) {
    let s = 0;
    for (let j = i; j < i + bloco; j += 2) s += x[j] * x[j];
    forca.push(Math.sqrt((s * 2) / bloco));
  }
  const topo = Math.max(...forca, 0);
  if (topo < 0.002) throw new Error("Não ouvimos nada nesta gravação. Confira o microfone e grave de novo.");
  const corte = Math.max(0.004, topo * 0.05);
  const ini = Math.max(0, forca.findIndex((v) => v > corte) * 0.02 - 0.25);
  const ultimo = forca.length - 1 - [...forca].reverse().findIndex((v) => v > corte);
  const fim = Math.min(b.duration, ultimo * 0.02 + 0.45, ini + LIMITES.vozSegundos);
  const limpo = recortar(b, ini, fim, { mono: true, nivelar: true });
  if (limpo.duration < 0.6) throw new Error("A gravação ficou curta demais. Grave de novo.");
  const id = await guardarLocal(await gravarAac(limpo, 72_000));
  return { id, s: Math.round(limpo.duration * 10) / 10, picos: picosDe(limpo, 60).map((p) => Math.round(p * 100)) };
}

export default function GravadorVoz({ aberto, onFechar, onPronto }: Props) {
  const [fase, setFase] = useState<Fase>("inicio");
  const [s, setS] = useState(0);
  const [erro, setErro] = useState("");
  const [voz, setVoz] = useState<Voz | null>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const grava = useRef<{ rec: MediaRecorder; larga: () => void } | null>(null);

  const larga = useCallback(() => {
    const g = grava.current;
    grava.current = null;
    if (g) {
      g.rec.ondataavailable = null;
      g.rec.onstop = null;
      if (g.rec.state !== "inactive") g.rec.stop();
      g.larga();
    }
  }, []);
  useEffect(() => larga, [larga]);

  async function termina(arquivo: Blob) {
    setFase("preparando");
    try {
      setVoz(await preparar(arquivo));
      setFase("pronto");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não deu para preparar o recado. Tente de novo.");
      setFase("inicio");
    }
  }

  async function comeca() {
    setErro("");
    setVoz(null);
    setS(0);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setErro("Este navegador não grava áudio. Use um áudio do aparelho.");
    setFase("pedindo");
    const ctx = contextoDeSom();
    void ctx.resume();
    let fluxo: MediaStream;
    try {
      fluxo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      const nome = e instanceof DOMException ? e.name : "";
      setErro(nome === "NotFoundError" ? "Não achamos um microfone neste aparelho." : "O microfone está bloqueado. Libere o microfone nas permissões do site e toque em Gravar outra vez.");
      return setFase("inicio");
    }
    const tipo = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(fluxo, tipo ? { mimeType: tipo, audioBitsPerSecond: 128_000 } : undefined);
    const partes: Blob[] = [];
    const fonte = ctx.createMediaStreamSource(fluxo);
    const olho = ctx.createAnalyser();
    olho.fftSize = 1024;
    fonte.connect(olho);
    const amostra = new Float32Array(olho.fftSize);
    const niveis: number[] = [];
    const t0 = performance.now();
    let quadro = 0;
    let ultimo = 0;
    const anda = () => {
      quadro = requestAnimationFrame(anda);
      const t = (performance.now() - t0) / 1000;
      if (t - ultimo > 0.055) {
        ultimo = t;
        olho.getFloatTimeDomainData(amostra);
        niveis.push(Math.min(1, Math.sqrt(amostra.reduce((a, v) => a + v * v, 0) / amostra.length) * 5) ** 0.7);
        setS(t);
        desenhaAoVivo(tela.current, niveis);
        if (t >= LIMITES.vozSegundos && rec.state === "recording") rec.stop();
      }
    };
    grava.current = {
      rec,
      larga: () => {
        cancelAnimationFrame(quadro);
        fonte.disconnect();
        fluxo.getTracks().forEach((x) => x.stop());
      },
    };
    rec.ondataavailable = (e) => e.data.size && partes.push(e.data);
    rec.onstop = () => {
      grava.current?.larga();
      grava.current = null;
      void termina(new Blob(partes, { type: rec.mimeType || tipo }));
    };
    rec.start(500);
    toque("medio");
    setFase("gravando");
    quadro = requestAnimationFrame(anda);
  }

  function fecha() {
    larga();
    setFase("inicio");
    setVoz(null);
    setErro("");
    onFechar();
  }

  const gravando = fase === "gravando";
  return (
    <Folha aberta={aberto} onFechar={fecha} titulo="Recado de voz" solta={!gravando && fase !== "preparando"} rodape={fase === "pronto" && voz ? <Usar voz={voz} onPronto={onPronto} onRefazer={() => void comeca()} /> : undefined}>
      <div className="voz-estudio">
        {fase === "pronto" && voz ? (
          <>
            <p className="voz-fala">Ouça antes de colocar na carta.</p>
            <div className="voz-previa">
              <PlayerVoz voz={voz} />
            </div>
          </>
        ) : (
          <>
            <p className="voz-fala" aria-live="polite">
              {gravando ? "Gravando. Fale perto do aparelho." : fase === "preparando" ? "Preparando o recado…" : fase === "pedindo" ? "Libere o microfone para começar." : `Quem receber ouve a sua voz ao tocar no lacre. Até ${LIMITES.vozSegundos / 60} minutos.`}
            </p>
            <canvas ref={tela} className={cn("voz-onda", gravando && "viva")} width={960} height={200} aria-hidden="true" />
            <p className="voz-relogio" role="timer">
              {relogio(s)}
              <span> de {relogio(LIMITES.vozSegundos)}</span>
            </p>
            <button
              type="button"
              className={cn("voz-lacre", gravando && "gravando")}
              disabled={fase === "pedindo" || fase === "preparando"}
              aria-label={gravando ? "Parar de gravar" : "Gravar"}
              onClick={() => {
                if (gravando) {
                  toque();
                  grava.current?.rec.stop();
                } else void comeca();
              }}
            >
              {gravando ? <Square size={30} fill="currentColor" /> : <Mic size={36} />}
            </button>
            {erro ? (
              <p role="alert" className="voz-erro">
                {erro}
              </p>
            ) : null}
            {!gravando ? (
              <button type="button" className="voz-arquivo" disabled={fase !== "inicio"} onClick={() => campo.current?.click()}>
                <Upload size={18} aria-hidden="true" /> Usar um áudio do aparelho
              </button>
            ) : null}
            <input
              ref={campo}
              type="file"
              hidden
              accept="audio/*,.opus,.ogg,.m4a,.mp3,.wav"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                setErro("");
                if (f) void termina(f);
              }}
            />
          </>
        )}
      </div>
    </Folha>
  );
}

function Usar({ voz, onPronto, onRefazer }: { voz: Voz; onPronto: (v: Voz) => void; onRefazer: () => void }) {
  const fechar = useFecharFolha();
  return (
    <div className="voz-acoes">
      <button type="button" className="voz-refaz" onClick={onRefazer}>
        <RotateCcw size={18} aria-hidden="true" /> Regravar
      </button>
      <button type="button" className="min-h-12 rounded-full bg-rosa-botao px-6 text-paper" onClick={() => fechar(() => onPronto(voz))}>
        Colocar na carta
      </button>
    </div>
  );
}

function desenhaAoVivo(c: HTMLCanvasElement | null, niveis: number[]) {
  const g = c?.getContext("2d");
  if (!c || !g) return;
  const { width: W, height: H } = c;
  const passo = 13;
  const n = Math.floor(W / passo);
  g.clearRect(0, 0, W, H);
  g.lineCap = "round";
  g.lineWidth = 6;
  const parte = niveis.slice(-n);
  parte.forEach((v, i) => {
    const x = W - (parte.length - i - 0.5) * passo;
    const h = Math.max(3, v * H * 0.44);
    g.strokeStyle = `rgb(182 47 81 / ${Math.min(1, 0.25 + (x / W) * 0.9)})`;
    g.beginPath();
    g.moveTo(x, H / 2 - h);
    g.lineTo(x, H / 2 + h);
    g.stroke();
  });
}
