import type { Som } from "@/lib/midia";
import type { EstadoSom, OpcoesTocador, Tocador } from "./tocador";

type Player = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, pula: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getVideoData(): { title?: string; author?: string };
  mute(): void;
  unMute(): void;
  isMuted(): boolean;
  destroy(): void;
};
type YT = { Player: new (lugar: HTMLElement, op: unknown) => Player };
declare global {
  interface Window {
    YT?: YT;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YT> | undefined;
function carregar(): Promise<YT> {
  api ??= new Promise<YT>((ok, falha) => {
    if (window.YT?.Player) return ok(window.YT);
    window.onYouTubeIframeAPIReady = () => ok(window.YT as YT);
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = undefined;
      falha(new Error("O YouTube não abriu. Confira a internet e tente de novo."));
    };
    document.head.appendChild(s);
  });
  return api;
}

/** Código do vídeo em qualquer jeito de copiar o link (ou o próprio código). */
export function idDoYouTube(texto: string): string | null {
  const t = texto.trim();
  if (/^[\w-]{11}$/.test(t)) return t;
  try {
    const u = new URL(/^https?:/i.test(t) ? t : `https://${t}`);
    const site = u.hostname.replace(/^(www|m|music)\./, "");
    const id = site === "youtu.be" ? u.pathname.slice(1) : /^youtube(-nocookie)?\.com$/.test(site) ? (u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live|v)\/([\w-]{11})/)?.[1]) : null;
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

export type TocadorYouTube = Tocador & { ficha(): { titulo: string; autor: string; duracao: number } };

/** Player do YouTube no mesmo formato dos outros sons. Pelas regras dele, fica à vista e sem nada por cima. */
export async function tocadorYouTube(som: Pick<Som, "id" | "inicio" | "fim" | "duracao" | "repetir">, op: OpcoesTocador): Promise<TocadorYouTube> {
  if (!op.lugar) throw new Error("Sem lugar para o player do YouTube.");
  const yt = await carregar();
  const casa = document.createElement("div");
  op.lugar.appendChild(casa);
  let estado: EstadoSom = "carregando";
  const ouvintes = new Set<(e: EstadoSom) => void>();
  const muda = (e: EstadoSom) => {
    if (e === estado) return;
    estado = e;
    ouvintes.forEach((f) => f(e));
  };
  let vigia = 0;
  const p = await new Promise<Player>((ok, falha) => {
    const demora = window.setTimeout(() => falha(new Error("O YouTube demorou para responder. Tente de novo.")), 15_000);
    const novo = new yt.Player(casa, {
      width: "100%",
      height: "100%",
      videoId: som.id,
      host: "https://www.youtube-nocookie.com",
      playerVars: { playsinline: 1, rel: 0, start: Math.floor(som.inicio), origin: window.location.origin },
      events: {
        onReady: () => {
          window.clearTimeout(demora);
          ok(novo);
        },
        onError: (e: { data: number }) => {
          window.clearTimeout(demora);
          muda("erro");
          falha(new Error([101, 150, 153].includes(e.data) ? "Quem publicou este vídeo não deixa tocar fora do YouTube. Escolha outro." : "Este vídeo não abre. Confira o link."));
        },
        onStateChange: (e: { data: number }) => {
          if (e.data === 1) muda("tocando");
          else if (e.data === 2) muda("parado");
          else if (e.data === 3) muda("carregando");
          else if (e.data === 0) chegouAoFim();
        },
      },
    });
  }).catch((err) => {
    op.lugar?.replaceChildren();
    throw err;
  });
  const fim = () => som.fim || p.getDuration() || som.duracao;
  function chegouAoFim() {
    if (som.repetir) {
      p.seekTo(som.inicio, true);
      p.playVideo();
    } else {
      p.pauseVideo();
      muda("fim");
    }
  }
  vigia = window.setInterval(() => estado === "tocando" && som.fim && p.getCurrentTime() >= som.fim - 0.1 && chegouAoFim(), 200);
  muda("parado");
  return {
    async tocar() {
      const t = p.getCurrentTime();
      if (estado === "fim" || t < som.inicio - 0.5 || (som.fim && t >= som.fim - 0.1)) p.seekTo(som.inicio, true);
      p.playVideo();
      // Sem um toque da pessoa o navegador pode segurar o player parado.
      for (let i = 0; i < 25; i++) {
        await new Promise((r) => window.setTimeout(r, 120));
        if (estado === "tocando") return true;
      }
      return false;
    },
    pausar: () => p.pauseVideo(),
    irPara: (s) => p.seekTo(som.inicio + Math.max(0, s), true),
    tempo: () => Math.max(0, p.getCurrentTime() - som.inicio),
    duracao: () => Math.max(0, fim() - som.inicio),
    mudo: (liga) => {
      if (liga !== undefined) {
        if (liga) p.mute();
        else p.unMute();
        return liga;
      }
      return p.isMuted();
    },
    estado: () => estado,
    aoMudar: (f) => {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    destruir: () => {
      window.clearInterval(vigia);
      ouvintes.clear();
      p.destroy();
      op.lugar?.replaceChildren();
    },
    ficha: () => ({ titulo: p.getVideoData().title ?? "", autor: p.getVideoData().author ?? "", duracao: p.getDuration() || 0 }),
  };
}
