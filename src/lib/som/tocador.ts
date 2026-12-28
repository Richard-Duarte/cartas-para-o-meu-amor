/**
 * Um controle só para as três fontes de som (trilha da casa, áudio da pessoa e YouTube), já no trecho
 * escolhido. O relógio da montagem segue `tempo()`: imagem e som não se separam.
 */
import type { Som } from "@/lib/midia";
import { arquivoDaTrilha } from "@/lib/trilhas";
import type { RecusaYouTube } from "@/lib/youtube";
import { abreCanal, acordarSeUsa, type Canal } from "./saida";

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
/** O que `criarTocador` devolve: o tocador e mais o que a régua e a carta precisam. */
export type TocadorDeMusica = Tocador & {
  /** Troca o trecho sem carregar a música de novo. `fim` 0 = até o final. */
  trecho(inicio: number, fim: number): void;
  /** Segundos da música inteira (0 = ainda não se sabe). */
  total(): number;
  /** Com `estado()` em "erro": por quê. */
  motivo(): RecusaYouTube | null;
};
export type OpcoesTocador = {
  /** Onde o player do YouTube aparece (as regras dele pedem 200×200 px visíveis e sem nada por cima). */
  lugar?: HTMLElement;
  /** Segundos para o som entrar e sair macio. Sem isto, começa e para seco. */
  suave?: number;
  /** `false`: outro player já foi pedido para o mesmo lugar, e este não pode mais mexer nele. */
  vale?: () => boolean;
};

/** O último pedido de player de cada lugar da página: o que carregar atrasado não toma o lugar do novo. */
const donos = new WeakMap<HTMLElement, symbol>();

/** YouTube nunca lança erro aqui: volta um tocador em "erro", com o `motivo()`. */
export async function criarTocador(som: Som, op: OpcoesTocador = {}): Promise<TocadorDeMusica> {
  if (som.fonte === "youtube") {
    const { lugar } = op;
    const vez = Symbol();
    if (lugar) donos.set(lugar, vez);
    const { tocadorYouTube } = await import("./youtube");
    return tocadorYouTube(som, { ...op, vale: () => !lugar || donos.get(lugar) === vez });
  }
  let url = arquivoDaTrilha(som.id);
  if (som.fonte === "audio") {
    const { urlDaMidia } = await import("@/lib/midia-local");
    url = await urlDaMidia(som.id);
  }
  return tocadorDeArquivo(som, url, op);
}

/** Lista de quem quer saber quando o estado muda. */
export function avisos() {
  let estado: EstadoSom = "parado";
  const ouvintes = new Set<(e: EstadoSom) => void>();
  return {
    ouvintes,
    le: () => estado,
    muda(e: EstadoSom, avisaSempre = false) {
      if (e === estado && !avisaSempre) return;
      estado = e;
      ouvintes.forEach((f) => f(e));
    },
    aoMudar(f: (e: EstadoSom) => void) {
      ouvintes.add(f);
      return () => void ouvintes.delete(f);
    },
  };
}

/** Com volume 0 o Safari deixa começar sem toque e pausa logo que o som sobe: assim ele responde na hora. */
const BAIXINHO = 0.02;

type Pista = Canal & { /** ponto pedido antes de a música carregar */ espera?: number; sai: () => void };

/**
 * Trilha ou áudio da pessoa. Para repetir sem buraco, a volta entra num segundo elemento enquanto o fim do
 * trecho vai sumindo no primeiro.
 */
export function tocadorDeArquivo(som: Pick<Som, "inicio" | "fim" | "duracao" | "repetir">, url: string, { suave = 0 }: OpcoesTocador = {}): TocadorDeMusica {
  let { inicio, fim: fimPedido } = som;
  let quer = false;
  let silenciado = false;
  let morto = false;
  let virando = false;
  let caindo = false;
  let vigia = 0;
  let pausa = 0;
  const av = avisos();

  const vai = (p: Pista, t: number) => {
    p.espera = p.el.readyState ? undefined : t;
    p.el.currentTime = t;
  };
  const prepara = (): Pista => {
    const fio = new AbortController();
    const p: Pista = { ...abreCanal(), sai: () => fio.abort() };
    const ouve = (nome: string, f: () => void) => p.el.addEventListener(nome, () => p === atual && f(), { signal: fio.signal });
    p.el.addEventListener("loadedmetadata", () => {
      if (p.espera !== undefined && Math.abs(p.el.currentTime - p.espera) > 0.05) p.el.currentTime = p.espera;
      p.espera = undefined;
    }, { signal: fio.signal });
    ouve("playing", () => quer && av.muda("tocando"));
    ouve("waiting", () => quer && av.muda("carregando"));
    // O sistema parou (ligação, fone desligado): não foi pedido daqui.
    ouve("pause", () => quer && !p.el.ended && !virando && para());
    ouve("ended", () => quer && !virando && (som.repetir ? volta(0) : acaba()));
    ouve("error", () => {
      quer = false;
      window.clearInterval(vigia);
      av.muda("erro");
    });
    p.mudo(silenciado);
    p.el.src = url;
    vai(p, inicio);
    return p;
  };
  const larga = (p: Pista | null) => {
    p?.sai();
    p?.solta();
  };

  let atual: Pista = prepara();
  let proxima: Pista | null = null;
  let velha: Pista | null = null;

  const fimReal = () => fimPedido || (Number.isFinite(atual.el.duration) && atual.el.duration > 0 ? atual.el.duration : som.duracao);
  const agora = () => atual.espera ?? atual.el.currentTime;
  const para = () => {
    quer = false;
    window.clearInterval(vigia);
    larga(velha);
    velha = null;
    av.muda("parado");
  };
  const acaba = () => {
    quer = false;
    window.clearInterval(vigia);
    atual.el.pause();
    av.muda("fim");
  };
  const volta = (cruza: number) => {
    virando = true;
    const nova = proxima ?? prepara();
    proxima = null;
    nova.volume(cruza ? BAIXINHO : 1);
    nova.el.play().then(
      () => {
        virando = false;
        if (morto) return larga(nova);
        const sai = atual;
        atual = nova;
        if (!quer) {
          nova.el.pause();
          return larga(sai);
        }
        nova.volume(1, cruza * 0.7);
        sai.volume(0, cruza);
        larga(velha);
        velha = sai;
        window.setTimeout(() => {
          if (velha !== sai) return;
          larga(sai);
          velha = null;
        }, cruza * 1000 + 60);
        av.muda("tocando");
      },
      () => {
        // O segundo elemento não pôde tocar: volta no mesmo.
        virando = false;
        larga(nova);
        if (morto || !quer) return;
        vai(atual, inicio);
        void atual.el.play().catch(() => undefined);
      },
    );
  };
  const olha = () => {
    if (!quer || virando || atual.el.paused || atual.espera !== undefined) return;
    const t = atual.el.currentTime;
    const f = fimReal();
    if (!f) return;
    if (som.repetir) {
      const cruza = Math.min(1.2, (f - inicio) * 0.1);
      if (t >= f - cruza) volta(cruza);
      else if (!proxima && t >= f - cruza - 5) proxima = prepara();
      return;
    }
    if (suave && !caindo && t >= f - suave) {
      caindo = true;
      atual.volume(0, Math.max(0, f - t));
    }
    if (fimPedido && t >= fimPedido - 0.02) acaba();
  };

  return {
    async tocar() {
      window.clearTimeout(pausa);
      if (atual.el.error) {
        larga(atual);
        atual = prepara();
      }
      const t = agora();
      if (av.le() === "fim" || t < inicio - 0.2 || (fimPedido && t >= fimPedido - 0.02)) vai(atual, inicio);
      quer = true;
      caindo = false;
      if (atual.el.paused || atual.el.readyState < 3) av.muda("carregando");
      if (suave && atual.el.paused) atual.volume(BAIXINHO);
      const p = atual;
      try {
        acordarSeUsa();
        await p.el.play();
        if (!quer || morto) return true;
        p.volume(1, suave);
        av.muda("tocando");
        window.clearInterval(vigia);
        vigia = window.setInterval(olha, 40);
        return true;
      } catch (err) {
        // Pausou antes de começar: não é recusa do navegador.
        if ((err as Error)?.name === "AbortError") return true;
        quer = false;
        av.muda(p.el.error ? "erro" : "parado");
        return false;
      }
    },
    pausar() {
      const p = atual;
      if (!quer) return p.el.pause();
      para();
      if (!suave || document.hidden) return p.el.pause();
      p.volume(0, 0.25);
      window.clearTimeout(pausa);
      pausa = window.setTimeout(() => p.el.pause(), 270);
    },
    irPara(s) {
      caindo = false;
      vai(atual, inicio + Math.max(0, s));
      if (quer) atual.volume(1, 0.08);
      if (av.le() === "fim") av.muda("parado");
    },
    tempo: () => Math.max(0, agora() - inicio),
    duracao: () => Math.max(0, fimReal() - inicio),
    mudo(liga) {
      if (liga !== undefined) {
        silenciado = liga;
        [atual, proxima, velha].forEach((p) => p?.mudo(liga));
      }
      return silenciado;
    },
    trecho(i, f) {
      inicio = i;
      fimPedido = f;
      if (proxima) vai(proxima, i);
    },
    total: () => (Number.isFinite(atual.el.duration) && atual.el.duration > 0 ? atual.el.duration : som.duracao),
    motivo: () => (av.le() === "erro" ? "rede" : null),
    estado: av.le,
    aoMudar: av.aoMudar,
    destruir() {
      morto = true;
      quer = false;
      av.ouvintes.clear();
      window.clearInterval(vigia);
      window.clearTimeout(pausa);
      [atual, proxima, velha].forEach(larga);
    },
  };
}
