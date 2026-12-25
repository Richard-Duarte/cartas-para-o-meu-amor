/**
 * Um controle só para as três fontes de som (trilha da casa, áudio da pessoa e YouTube), já no trecho
 * escolhido. O relógio da montagem segue `tempo()`: imagem e som não se separam.
 */
import type { Som } from "@/lib/midia";
import { arquivoDaTrilha } from "@/lib/trilhas";

export type EstadoSom = "parado" | "carregando" | "tocando" | "fim" | "erro";
export type Tocador = {
  /** Começa ou continua. `false`: o navegador pede um toque da pessoa antes de tocar com som. */
  tocar(): Promise<boolean>;
  pausar(): void;
  /** Segundos dentro do trecho (0 = início escolhido). */
  irPara(s: number): void;
  tempo(): number;
  /** Tamanho do trecho em segundos (0 = ainda não se sabe). */
  duracao(): number;
  mudo(liga?: boolean): boolean;
  estado(): EstadoSom;
  aoMudar(f: (e: EstadoSom) => void): () => void;
  destruir(): void;
};
export type OpcoesTocador = {
  /** Onde o player do YouTube aparece (as regras dele pedem 200×200 px visíveis e sem nada por cima). */
  lugar?: HTMLElement;
};

export async function criarTocador(som: Som, op: OpcoesTocador = {}): Promise<Tocador> {
  if (som.fonte === "youtube") {
    const { tocadorYouTube } = await import("./youtube");
    return tocadorYouTube(som, op);
  }
  let url = arquivoDaTrilha(som.id);
  if (som.fonte === "audio") {
    const { urlDaMidia } = await import("@/lib/midia-local");
    url = await urlDaMidia(som.id);
  }
  return tocadorDeArquivo(som, url);
}

export function tocadorDeArquivo(som: Pick<Som, "inicio" | "fim" | "duracao" | "repetir">, url: string): Tocador {
  const a = new Audio();
  a.preload = "auto";
  a.setAttribute("playsinline", "");
  a.src = url;
  let estado: EstadoSom = "parado";
  const ouvintes = new Set<(e: EstadoSom) => void>();
  const muda = (e: EstadoSom) => {
    if (e === estado) return;
    estado = e;
    ouvintes.forEach((f) => f(e));
  };
  const fim = () => som.fim || (Number.isFinite(a.duration) && a.duration > 0 ? a.duration : som.duracao);
  const chegouAoFim = () => {
    if (som.repetir) {
      a.currentTime = som.inicio;
      void a.play().catch(() => undefined);
      return;
    }
    a.pause();
    muda("fim");
  };
  a.addEventListener("playing", () => muda("tocando"));
  a.addEventListener("pause", () => estado !== "fim" && muda("parado"));
  a.addEventListener("ended", chegouAoFim);
  a.addEventListener("error", () => muda("erro"));
  a.addEventListener("timeupdate", () => som.fim && a.currentTime >= som.fim - 0.03 && !a.paused && chegouAoFim());
  if (som.inicio) a.addEventListener("loadedmetadata", () => a.currentTime < som.inicio && (a.currentTime = som.inicio), { once: true });

  return {
    async tocar() {
      if (estado === "fim" || a.currentTime < som.inicio - 0.2 || (som.fim && a.currentTime >= som.fim)) a.currentTime = som.inicio;
      if (a.readyState < 3) muda("carregando");
      try {
        await a.play();
        return true;
      } catch {
        muda(a.error ? "erro" : "parado");
        return false;
      }
    },
    pausar: () => a.pause(),
    irPara: (s) => {
      a.currentTime = som.inicio + Math.max(0, s);
      if (estado === "fim") muda("parado");
    },
    tempo: () => Math.max(0, a.currentTime - som.inicio),
    duracao: () => Math.max(0, fim() - som.inicio),
    mudo: (liga) => {
      if (liga !== undefined) a.muted = liga;
      return a.muted;
    },
    estado: () => estado,
    aoMudar: (f) => {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
    destruir: () => {
      ouvintes.clear();
      a.pause();
      a.removeAttribute("src");
      a.load();
    },
  };
}
