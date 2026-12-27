import { Download, Pause, Play, RotateCcw, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { Montagem } from "@/lib/midia";
import type { Fotos } from "@/lib/montagem/acervo";
import { roteiro } from "@/lib/montagem/pinta";
import { toque } from "@/lib/toque";
import { cn } from "@/lib/utils";
import { relogio, semMovimento, useVideo } from "./useVideo";
import "./montagem.css";

type Props = { montagem: Montagem; fotos: RefObject<Fotos | null>; onFechar: () => void; onBaixar?: () => void };

/** O vídeo em tela cheia: toca com o som junto, pausa com um toque e fecha com o X ou puxando para baixo. */
export function VideoTela({ montagem, fotos, onFechar, onBaixar }: Props) {
  const caixa = useRef<HTMLDialogElement>(null);
  const tela = useRef<HTMLCanvasElement>(null);
  const lugar = useRef<HTMLDivElement>(null);
  const linha = useRef<HTMLInputElement>(null);
  const conta = useRef<HTMLSpanElement>(null);
  const saindo = useRef(false);
  const arrastando = useRef<{ tocava: boolean } | null>(null);
  const [mudo, setMudo] = useState(false);
  const [calmo, setCalmo] = useState(false);
  const youtube = montagem.som?.fonte === "youtube";
  const { dura } = roteiro(montagem);

  const aoAndar = useCallback(
    (t: number) => {
      if (linha.current && !arrastando.current) linha.current.value = String(t);
      linha.current?.style.setProperty("--p", `${(t / dura) * 100}%`);
      linha.current?.setAttribute("aria-valuetext", `${relogio(t)} de ${relogio(dura)}`);
      if (conta.current) conta.current.textContent = relogio(t);
    },
    [dura],
  );
  const { video, estado, rodando, aberto, somPronto, prontas, alterna, semSom } = useVideo(tela, montagem, { fotos, lugar, aoAndar });

  const fechar = useCallback(() => {
    const d = caixa.current;
    if (!d || saindo.current) return;
    saindo.current = true;
    video.current?.pausar();
    d.dataset.estado = "saindo";
    window.setTimeout(onFechar, semMovimento() ? 60 : 260);
  }, [onFechar, video]);

  useEffect(() => {
    const d = caixa.current;
    if (!d) return;
    const antes = document.activeElement as HTMLElement | null;
    if (typeof d.showModal === "function") d.showModal();
    else d.setAttribute("open", "");
    void d.offsetHeight;
    d.dataset.estado = "aberta";
    const raiz = document.documentElement;
    const rolagem = raiz.style.overflow;
    raiz.style.overflow = "hidden";
    return () => {
      raiz.style.overflow = rolagem;
      if (typeof d.close === "function" && d.open) d.close();
      if (antes?.isConnected) antes.focus({ preventScroll: true });
    };
  }, []);

  // Abriu e está tudo pronto: começa sozinho. Se o aparelho pedir um toque, fica o botão no meio.
  const comecou = useRef(false);
  useEffect(() => {
    if (!aberto || !somPronto || comecou.current) return;
    comecou.current = true;
    void video.current?.tocar();
  }, [aberto, somPronto, video]);

  // Os botões somem sozinhos enquanto o vídeo toca.
  const vez = useRef(0);
  const acorda = useCallback(() => {
    setCalmo(false);
    clearTimeout(vez.current);
    vez.current = window.setTimeout(() => setCalmo(true), 2600);
  }, []);
  useEffect(() => {
    if (rodando) acorda();
    else {
      clearTimeout(vez.current);
      setCalmo(false);
    }
    return () => clearTimeout(vez.current);
  }, [rodando, acorda]);

  // Puxar para baixo fecha; a imagem acompanha o dedo.
  const dedo = useRef<{ x: number; y: number; id: number; puxa: boolean; em: number } | null>(null);
  const palco = {
    onPointerDown: (e: React.PointerEvent) => {
      if (!e.isPrimary) return;
      dedo.current = { x: e.clientX, y: e.clientY, id: e.pointerId, puxa: false, em: e.timeStamp };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const d = dedo.current;
      if (!d || e.pointerId !== d.id) return;
      const [dx, dy] = [e.clientX - d.x, e.clientY - d.y];
      if (!d.puxa && dy > 12 && dy > Math.abs(dx) * 1.3 && e.pointerType !== "mouse") {
        d.puxa = true;
        caixa.current!.dataset.puxando = "";
        e.currentTarget.setPointerCapture(d.id);
      }
      if (d.puxa) caixa.current?.style.setProperty("--puxa", `${Math.max(0, dy)}px`);
    },
    onPointerUp: (e: React.PointerEvent) => {
      const d = dedo.current;
      dedo.current = null;
      if (!d) return;
      const dy = e.clientY - d.y;
      if (d.puxa) {
        delete caixa.current?.dataset.puxando;
        if (dy > 130 || (dy > 50 && dy / Math.max(1, e.timeStamp - d.em) > 0.5)) return fechar();
        caixa.current?.style.setProperty("--puxa", "0px");
        return;
      }
      if (Math.hypot(dy, e.clientX - d.x) > 12) return;
      toque();
      alterna();
    },
    onPointerCancel: () => {
      dedo.current = null;
      delete caixa.current?.dataset.puxando;
      caixa.current?.style.setProperty("--puxa", "0px");
    },
  };

  const fim = estado === "fim";
  const carregando = !aberto || !somPronto || estado === "esperando";
  return createPortal(
    <dialog
      ref={caixa}
      className={cn("vt", youtube && "com-youtube")}
      data-calmo={(calmo && rodando) || undefined}
      aria-label={montagem.titulo ? `Vídeo de fotos: ${montagem.titulo}` : "Vídeo de fotos"}
      onCancel={(e) => {
        e.preventDefault();
        fechar();
      }}
      onPointerMove={(e) => e.pointerType === "mouse" && rodando && acorda()}
      onFocus={acorda}
      onKeyDown={(e) => {
        e.stopPropagation();
        const alvo = e.target as HTMLElement;
        if ((e.key === " " || e.key === "k") && alvo.tagName !== "BUTTON") {
          e.preventDefault();
          alterna();
        }
        if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && alvo.tagName !== "INPUT") video.current?.irPara(video.current.tempo() + (e.key === "ArrowRight" ? 5 : -5));
      }}
    >
      <div className="vt-palco">
        <div className="vt-quadro" {...palco}>
          <canvas ref={tela} aria-hidden="true" />
          {carregando ? (
            <div className="vt-espera" role="status">
              <span className="vt-roda" aria-hidden="true" />
              {aberto ? "" : `Abrindo as fotos${prontas ? ` · ${prontas} de ${montagem.fotos.length}` : "…"}`}
            </div>
          ) : null}
          {!rodando && !carregando && !fim ? (
            <span className="vt-play" aria-hidden="true">
              <Play size={34} fill="currentColor" />
            </span>
          ) : null}
        </div>
        {youtube ? <div className="vt-youtube" ref={lugar} /> : null}
      </div>
      <div className="vt-topo vt-some">
        <button type="button" className="vt-botao" aria-label="Fechar o vídeo" onClick={fechar}>
          <X size={22} />
        </button>
        {montagem.som && !semSom ? (
          <button type="button" className="vt-botao" aria-pressed={mudo} aria-label={mudo ? "Ligar o som" : "Tirar o som"} onClick={() => setMudo(video.current?.mudo(!mudo) ?? !mudo)}>
            {mudo ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        ) : null}
      </div>
      <div className="vt-baixo vt-some">
        {semSom ? <p className="vt-aviso">A música não abriu agora. O vídeo toca sem som.</p> : null}
        {fim ? (
          <div className="vt-fim">
            <button type="button" className="vt-cheio" onClick={() => void video.current?.tocar()}>
              <RotateCcw size={18} aria-hidden="true" /> Ver de novo
            </button>
            {onBaixar ? (
              <button type="button" className="vt-vazado" onClick={onBaixar}>
                <Download size={18} aria-hidden="true" /> Guardar o vídeo
              </button>
            ) : null}
          </div>
        ) : null}
        <div className="vt-linha">
          <button type="button" className="vt-botao" aria-label={rodando ? "Pausar" : fim ? "Ver de novo" : "Tocar"} onClick={alterna}>
            {rodando ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
          </button>
          <span ref={conta} className="vt-tempo">
            0:00
          </span>
          <input
            ref={linha}
            type="range"
            min={0}
            max={dura}
            step={0.05}
            defaultValue={0}
            aria-label="Ponto do vídeo"
            onPointerDown={() => {
              arrastando.current = { tocava: rodando };
              video.current?.pausar();
            }}
            onInput={(e) => {
              acorda();
              video.current?.irPara(Number(e.currentTarget.value));
            }}
            onPointerUp={() => {
              const a = arrastando.current;
              arrastando.current = null;
              if (a?.tocava) void video.current?.tocar();
            }}
            onPointerCancel={() => (arrastando.current = null)}
          />
          <span className="vt-tempo">{relogio(dura)}</span>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}
