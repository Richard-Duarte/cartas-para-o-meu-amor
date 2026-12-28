/**
 * Player oficial do YouTube no mesmo formato dos outros sons. As regras dele valem aqui: o vídeo fica à vista
 * (200×200 px ou mais), sem nada por cima, e o som nunca é separado da imagem.
 * https://developers.google.com/youtube/terms/required-minimum-functionality
 */
import type { Som } from "@/lib/midia";
import { recusaDoCodigo, type RecusaYouTube } from "@/lib/youtube";
import { avisos, type OpcoesTocador, type TocadorDeMusica } from "./tocador";
import { relogioLiso } from "./trecho";

type Player = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, pode: boolean): void;
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  setVolume(v: number): void;
  getVolume(): number;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};
type Evento = { data: number; target: Player };
type ApiYouTube = { Player: new (el: HTMLElement, op: { events: Record<string, (e: Evento) => void> }) => Player };
type JanelaYT = Window & { YT?: ApiYouTube; onYouTubeIframeAPIReady?: () => void };

const PRAZO = 20_000; // internet de celular fraca leva mais de 12 s para trazer o player
let api: Promise<ApiYouTube> | null = null;

/** O programa do YouTube só entra na página quando há mesmo uma música dele para tocar. */
function carregarApi(): Promise<ApiYouTube> {
  const w = window as JanelaYT;
  if (w.YT?.Player) return Promise.resolve(w.YT);
  api ??= new Promise<ApiYouTube>((ok, erro) => {
    const s = document.createElement("script");
    const falha = () => {
      api = null;
      s.remove();
      erro(new Error("YouTube fora do ar"));
    };
    const prazo = window.setTimeout(falha, PRAZO);
    const antes = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      antes?.();
      window.clearTimeout(prazo);
      if (w.YT) ok(w.YT);
    };
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      window.clearTimeout(prazo);
      falha();
    };
    document.head.appendChild(s);
  });
  return api;
}

export async function tocadorYouTube(som: Som, { lugar, suave = 0, vale = () => true }: OpcoesTocador): Promise<TocadorDeMusica> {
  if (!lugar) throw new Error("O player do YouTube precisa de um lugar à vista na página.");
  let { inicio, fim: fimPedido } = som;
  let motivo: RecusaYouTube | null = null;
  let p: Player | null = null;
  let quer = false;
  let morto = false;
  let comecou = false;
  let silenciado = false;
  /** Ponto pedido antes da primeira reprodução: `seekTo` antes dela faria o vídeo tocar sozinho. */
  let pendente: number | null = null;
  let resposta: ((tocou: boolean) => void) | null = null;
  let vigia = 0;
  let rampa = 0;
  let ultimaVolta = 0;
  const av = avisos();
  const relogio = relogioLiso();
  relogio.pula(inicio);

  const quadro = document.createElement("iframe");
  const q = new URLSearchParams({ enablejsapi: "1", playsinline: "1", rel: "0", hl: "pt-BR", origin: location.origin });
  if (inicio >= 1) q.set("start", String(Math.floor(inicio)));
  quadro.src = `https://www.youtube-nocookie.com/embed/${som.id}?${q}`;
  quadro.title = `${som.titulo}, no YouTube`;
  quadro.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  // Sem saber de que site veio o pedido, o YouTube recusa (erro 153).
  quadro.referrerPolicy = "strict-origin-when-cross-origin";

  const responde = (tocou: boolean) => {
    resposta?.(tocou);
    resposta = null;
  };
  const falha = (m: RecusaYouTube) => {
    motivo = m;
    quer = false;
    window.clearInterval(vigia);
    responde(false);
    av.muda("erro");
  };
  const fimReal = () => fimPedido || p?.getDuration?.() || som.duracao;
  const cheio = () => {
    window.clearInterval(rampa);
    p?.setVolume(100);
  };
  const sobe = () => {
    window.clearInterval(rampa);
    if (!suave) return;
    let k = 0;
    p?.setVolume(0);
    rampa = window.setInterval(() => {
      k = Math.min(1, k + 0.06 / suave);
      p?.setVolume(Math.round(k * 100));
      if (k >= 1) window.clearInterval(rampa);
    }, 60);
  };
  const pula = (t: number) => {
    relogio.pula(t);
    if (!comecou) return void (pendente = t);
    p?.seekTo(t, true);
  };
  const volta = () => {
    ultimaVolta = performance.now();
    pula(inicio);
    p?.playVideo();
  };
  const olha = () => {
    if (!p || av.le() !== "tocando") return;
    const real = p.getCurrentTime();
    // Logo depois de um pulo o player ainda conta o tempo antigo.
    if (performance.now() - ultimaVolta > 600) relogio.noticia(real, true);
    const mudoDoPlayer = p.isMuted();
    if (mudoDoPlayer !== silenciado) {
      silenciado = mudoDoPlayer;
      av.muda(av.le(), true);
    }
    const f = fimReal();
    if (!f || (!fimPedido && !som.repetir) || relogio.le() < f - (som.repetir ? 0.25 : 0.05) || performance.now() - ultimaVolta < 1000) return;
    if (som.repetir) return volta();
    quer = false;
    p.pauseVideo();
    window.clearInterval(vigia);
    av.muda("fim");
  };
  const mudou = (e: Evento) => {
    if (morto || !p) return;
    if (e.data === 1) {
      if (!comecou) {
        comecou = true;
        if (pendente !== null && Math.abs(pendente - p.getCurrentTime()) > 1) p.seekTo(pendente, true);
        pendente = null;
      }
      quer = true;
      if (performance.now() - ultimaVolta > 600) relogio.noticia(p.getCurrentTime(), true);
      window.clearInterval(vigia);
      vigia = window.setInterval(olha, 100);
      av.muda("tocando");
      responde(true);
      return;
    }
    relogio.noticia(relogio.le(), false);
    if (e.data === 3) av.muda("carregando");
    else if (e.data === 0) {
      if (som.repetir && quer) return volta();
      quer = false;
      av.muda("fim");
    } else if (e.data === 2 && av.le() !== "fim") {
      quer = false;
      av.muda("parado");
    }
  };

  try {
    const comecoDoPrazo = performance.now();
    const YT = await carregarApi();
    if (!vale()) throw new Error("outro player tomou o lugar");
    await new Promise<void>((ok, erro) => {
      const prazo = window.setTimeout(() => erro(new Error("prazo")), Math.max(4000, PRAZO - (performance.now() - comecoDoPrazo)));
      const pronto = () => {
        window.clearTimeout(prazo);
        ok();
      };
      lugar.replaceChildren(quadro);
      const novo = new YT.Player(quadro, {
        events: {
          onReady: () => {
            p = novo;
            pronto();
          },
          onStateChange: mudou,
          onError: (e) => {
            falha(recusaDoCodigo(e.data));
            pronto();
          },
          onAutoplayBlocked: () => {
            quer = false;
            responde(false);
            av.muda("parado");
          },
        },
      });
    });
  } catch {
    falha("rede");
  }

  return {
    tocar() {
      if (motivo || !p) return Promise.resolve(false);
      const t = relogio.le();
      if (av.le() === "fim" || (comecou && (t < inicio - 1 || (fimPedido && t >= fimPedido - 0.05)))) pula(inicio);
      quer = true;
      if (av.le() !== "tocando") {
        sobe();
        av.muda("carregando");
      }
      p.playVideo();
      return new Promise<boolean>((ok) => {
        responde(true);
        resposta = ok;
        window.setTimeout(() => {
          if (resposta !== ok) return;
          // Internet lenta ainda está carregando; parado de verdade é o navegador esperando um toque.
          const tentando = av.le() === "tocando" || (comecou && av.le() === "carregando");
          if (!tentando) av.muda("parado");
          responde(tentando);
        }, 4000);
      });
    },
    pausar() {
      quer = false;
      cheio();
      p?.pauseVideo();
    },
    irPara(s) {
      ultimaVolta = performance.now();
      pula(inicio + Math.max(0, s));
      if (av.le() === "fim") av.muda("parado");
    },
    tempo: () => Math.max(0, relogio.le() - inicio),
    duracao: () => Math.max(0, fimReal() - inicio),
    mudo(liga) {
      if (liga !== undefined && p) {
        silenciado = liga;
        if (liga) p.mute();
        else p.unMute();
      }
      return silenciado;
    },
    trecho(i, f) {
      inicio = i;
      fimPedido = f;
    },
    total: () => p?.getDuration?.() || som.duracao,
    motivo: () => motivo,
    estado: av.le,
    aoMudar: av.aoMudar,
    destruir() {
      morto = true;
      av.ouvintes.clear();
      responde(false);
      window.clearInterval(vigia);
      window.clearInterval(rampa);
      try {
        p?.destroy();
      } catch {
        /* o quadro já saiu da página */
      }
      quadro.remove();
    },
  };
}
