import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Montagem, Som } from "@/lib/midia";
import { Fotos } from "@/lib/montagem/acervo";
import { getEstilo } from "@/lib/montagem/estilos";
import { carregaFontes } from "@/lib/montagem/letras";
import { criarVideo, type Video } from "@/lib/montagem/toca";
import { criarTocador, type Tocador } from "@/lib/som/tocador";

export const semMovimento = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const relogio = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** O som do vídeo não recomeça sozinho, mesmo que a faixa tenha vindo da música da carta. */
const chaveDoSom = (s: Som | null) => (s ? `${s.fonte}|${s.id}|${s.inicio}|${s.fim}` : "");

/**
 * Um vídeo pronto para tocar num canvas: abre as fotos, as letras e o som, e avisa quando algo muda.
 * `lugar` é onde o player do YouTube aparece.
 */
export function useVideo(tela: RefObject<HTMLCanvasElement | null>, montagem: Montagem | null, op: { fotos: RefObject<Fotos | null>; lugar?: RefObject<HTMLElement | null>; aoAndar?: (t: number) => void; capa?: boolean; maxW?: number }) {
  const video = useRef<Video | null>(null);
  const [, muda] = useState(0);
  const [prontas, setProntas] = useState(0);
  const [aberto, setAberto] = useState(false);
  const [somPronto, setSomPronto] = useState(false);
  const aoAndar = useRef(op.aoAndar);
  aoAndar.current = op.aoAndar;
  const primeira = useRef(op.capa ?? false);

  useEffect(() => {
    if (!tela.current) return;
    const v = criarVideo(tela.current, { calma: semMovimento(), maxW: op.maxW, aoMudar: () => muda((n) => n + 1), aoAndar: (t) => aoAndar.current?.(t) });
    video.current = v;
    const vigia = new ResizeObserver(() => v.redesenha());
    vigia.observe(tela.current);
    return () => {
      vigia.disconnect();
      v.destruir();
      video.current = null;
    };
    // O canvas é um só durante a vida do componente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!montagem) return;
    const fim = new AbortController();
    const caixa = (op.fotos.current ??= new Fotos(montagem.fotos.length > 10 ? 1000 : 1200));
    void Promise.all([caixa.traz(montagem, setProntas, fim.signal), carregaFontes(getEstilo(montagem.estilo).fontes)]).then(() => {
      const acervo = caixa.acervo(montagem);
      if (fim.signal.aborted || !acervo) return;
      video.current?.poe(montagem, acervo);
      if (primeira.current) video.current?.capa();
      primeira.current = false;
      setAberto(true);
    });
    return () => fim.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [montagem]);

  const som = montagem?.som ?? null;
  const chave = chaveDoSom(som);
  useEffect(() => {
    setSomPronto(!som);
    if (!som) {
      video.current?.poeSom(null);
      return;
    }
    let vivo = true;
    let meu: Tocador | null = null;
    // Pronto antes do toque: o iPhone só deixa o som começar dentro dele.
    criarTocador({ ...som, repetir: false }, { lugar: op.lugar?.current ?? undefined }).then(
      (t) => {
        if (!vivo) return t.destruir();
        meu = t;
        video.current?.poeSom(t);
        setSomPronto(true);
      },
      (err) => {
        console.warn("[vídeo] som", err);
        if (vivo) setSomPronto(true);
      },
    );
    return () => {
      vivo = false;
      video.current?.pausar();
      video.current?.poeSom(null);
      meu?.destruir();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const estado = video.current?.estado() ?? "parado";
  const alterna = useCallback(() => {
    const v = video.current;
    if (!v) return;
    if (v.estado() === "tocando" || v.estado() === "esperando") v.pausar();
    else void v.tocar();
  }, []);

  // Saiu da aba, bloqueou a tela ou atendeu uma ligação: para tudo.
  useEffect(() => {
    const some = () => document.hidden && video.current?.pausar();
    document.addEventListener("visibilitychange", some);
    window.addEventListener("pagehide", some);
    return () => {
      document.removeEventListener("visibilitychange", some);
      window.removeEventListener("pagehide", some);
    };
  }, []);

  // A tela não apaga no meio do vídeo.
  const rodando = estado === "tocando" || estado === "esperando";
  useEffect(() => {
    if (!rodando) return;
    let trava: { release: () => Promise<void> } | undefined;
    let vivo = true;
    void (navigator as { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen").then(
      (t) => (vivo ? (trava = t) : void t.release()),
      () => undefined,
    );
    return () => {
      vivo = false;
      void trava?.release().catch(() => undefined);
    };
  }, [rodando]);

  return { video, estado, rodando, aberto, somPronto, prontas, alterna, semSom: video.current?.semSom() ?? false };
}
