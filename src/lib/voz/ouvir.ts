/** Toca um recado de voz: um de cada vez, a música da carta espera e volta depois. */
import { useCallback, useEffect, useRef, useState } from "react";
import { urlDaMidia } from "@/lib/midia-local";
import type { Voz } from "@/lib/pages";
import { tomarSom } from "@/lib/som/foco";

export type EstadoRecado = "parado" | "carregando" | "tocando" | "pausado" | "erro";
export const VELOCIDADES = [1, 1.5, 2];
/** Quem acelerou um recado ouve os próximos no mesmo passo. */
let preferida = 1;

/** `url`: som que ainda não foi guardado (prévia do gravador). `ligado` = false: só o desenho. */
export function useRecado(voz: Voz, url: string | undefined, ligado: boolean) {
  const [guardado, setGuardado] = useState<string>();
  const endereco = url ?? guardado;
  /** Sobe a cada "tentar de novo" de um arquivo que não veio. */
  const [vez, setVez] = useState(0);
  const falhou = useRef(false);
  const [estado, setEstado] = useState<EstadoRecado>("parado");
  const [velocidade, setVelocidade] = useState(preferida);
  const audio = useRef<HTMLAudioElement | null>(null);
  const soltar = useRef<(() => void) | null>(null);
  /** A pessoa quer ouvir (mesmo que o som ainda esteja chegando). */
  const quer = useRef(false);
  const espera = useRef<number | null>(null);

  useEffect(() => {
    if (!ligado) return;
    const a = new Audio();
    a.preload = "metadata";
    a.setAttribute("playsinline", "");
    (a as HTMLAudioElement & { webkitPreservesPitch?: boolean }).webkitPreservesPitch = a.preservesPitch = true;
    audio.current = a;
    const larga = () => {
      quer.current = false;
      soltar.current?.();
      soltar.current = null;
    };
    a.onplaying = () => setEstado("tocando");
    a.onwaiting = () => quer.current && setEstado("carregando");
    a.onpause = () => {
      if (a.ended) return;
      larga();
      setEstado((e) => (e === "erro" ? e : a.currentTime > 0 ? "pausado" : "parado"));
    };
    a.onended = () => {
      larga();
      a.currentTime = 0;
      setEstado("parado");
    };
    a.onerror = () => {
      if (!a.getAttribute("src")) return;
      const queria = quer.current;
      larga();
      // Falha ao abrir a página não assusta: só aparece para quem tocou.
      if (queria) setEstado("erro");
    };
    a.onloadedmetadata = () => {
      if (espera.current !== null) a.currentTime = espera.current;
      espera.current = null;
    };
    return () => {
      a.onplaying = a.onwaiting = a.onpause = a.onended = a.onerror = a.onloadedmetadata = null;
      a.pause();
      larga();
      a.removeAttribute("src");
      a.load();
      audio.current = null;
    };
  }, [ligado]);

  const comeca = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    a.defaultPlaybackRate = a.playbackRate = preferida;
    if (a.error) a.load();
    a.play().catch((err: DOMException) => {
      if (err.name === "AbortError" || !quer.current) return;
      quer.current = false;
      soltar.current?.();
      setEstado(err.name === "NotAllowedError" ? "parado" : "erro");
    });
  }, []);

  useEffect(() => {
    const a = audio.current;
    if (!a || !endereco) return;
    a.src = endereco;
    if (quer.current) comeca();
    else setEstado("parado");
  }, [endereco, comeca, ligado]);

  useEffect(() => {
    if (!ligado || url) return;
    let vivo = true;
    falhou.current = false;
    urlDaMidia(voz.id).then(
      (u) => vivo && setGuardado(u),
      () => {
        if (!vivo) return;
        falhou.current = true;
        if (!quer.current) return;
        quer.current = false;
        soltar.current?.();
        setEstado("erro");
      },
    );
    return () => {
      vivo = false;
      setGuardado(undefined);
    };
  }, [ligado, url, voz.id, vez]);

  const tocar = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    quer.current = true;
    soltar.current?.();
    soltar.current = tomarSom(() => {
      quer.current = false;
      a.pause();
    });
    setVelocidade(preferida);
    if (a.readyState < 3) setEstado("carregando");
    if (endereco) comeca();
    // Ainda sem endereço: este toque já autoriza o som no iPhone, e ele começa quando chegar.
    else {
      a.load();
      if (falhou.current) setVez((v) => v + 1);
    }
  }, [endereco, comeca]);

  const pausar = useCallback(() => {
    const a = audio.current;
    if (!a) return;
    quer.current = false;
    if (a.paused) {
      soltar.current?.();
      setEstado(a.currentTime > 0 ? "pausado" : "parado");
    } else a.pause();
  }, []);

  const duracao = useCallback(() => {
    const d = audio.current?.duration ?? 0;
    return Number.isFinite(d) && d > 0 ? d : voz.s;
  }, [voz.s]);
  const tempo = useCallback(() => espera.current ?? audio.current?.currentTime ?? 0, []);
  const irPara = useCallback(
    (s: number) => {
      const a = audio.current;
      if (!a) return;
      const t = Math.min(Math.max(0, s), Math.max(0, duracao() - 0.05));
      if (a.readyState < 1) espera.current = t;
      else a.currentTime = t;
      if (!quer.current) setEstado((e) => (e === "erro" ? e : t > 0 ? "pausado" : "parado"));
    },
    [duracao],
  );
  const acelerar = useCallback(() => {
    preferida = VELOCIDADES[(VELOCIDADES.indexOf(preferida) + 1) % VELOCIDADES.length];
    const a = audio.current;
    if (a) a.defaultPlaybackRate = a.playbackRate = preferida;
    setVelocidade(preferida);
  }, []);

  return { estado, velocidade, tocar, pausar, irPara, tempo, duracao, acelerar };
}
