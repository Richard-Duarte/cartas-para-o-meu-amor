import { ExternalLink, Loader2, Music2, Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Som } from "@/lib/midia";
import { ouvirSomDaFrente } from "@/lib/som/foco";
import { liberarSom } from "@/lib/som/saida";
import { criarTocador, type EstadoSom, type TocadorDeMusica } from "@/lib/som/tocador";
import { toque } from "@/lib/toque";
import { capaDaTrilha } from "@/lib/trilhas";
import { paginaDoYouTube, type RecusaYouTube } from "@/lib/youtube";
import "./tocador-carta.css";

type Props = {
  som: Som;
  /** A carta abriu: é a hora de começar. */
  aberta: boolean;
};

const MUDA = "cartas-musica-muda";
/** Escolha desta visita; antes dela vale o som dos animais, que a pessoa pode já ter desligado no mapa. */
function comecaMuda() {
  try {
    return (sessionStorage.getItem(MUDA) ?? localStorage.getItem("cartas-mute")) === "1";
  } catch {
    return false;
  }
}

function lembraMuda(m: boolean) {
  try {
    sessionStorage.setItem(MUDA, m ? "1" : "0");
  } catch {
    /* navegação privada */
  }
}

/**
 * Música da carta: começa quando ela abre, cala quando um recado de voz ou o vídeo toca, volta depois. Os
 * botões ficam numa barra sempre à vista; o player do YouTube fica no topo da carta, sem nada por cima.
 */
export default function TocadorCarta({ som, aberta }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const quadro = useRef<HTMLDivElement>(null);
  const barra = useRef<HTMLSpanElement>(null);
  const tocador = useRef<TocadorDeMusica | null>(null);
  const pronto = useRef<Promise<TocadorDeMusica> | null>(null);
  /** O que a pessoa quer e o que a página deixa. A música toca quando tudo é verdade. */
  const v = useRef({ quer: true, livre: true, aba: true, camada: true, visto: false, barrado: false, mandou: false });
  const [camada, setCamada] = useState<HTMLElement | null>(null);
  const [naTela, setNaTela] = useState(false);
  const [estado, setEstado] = useState<EstadoSom>("carregando");
  const [pede, setPede] = useState(false);
  const [mudo, setMudo] = useState(false);
  const [motivo, setMotivo] = useState<RecusaYouTube | null>(null);
  const [vez, setVez] = useState(0);
  const youtube = som.fonte === "youtube";
  const chave = JSON.stringify(som);
  const somAgora = useRef(som);
  somAgora.current = som;

  const ajusta = useCallback(async () => {
    const t = tocador.current;
    const e = v.current;
    if (!t || t.estado() === "erro") return;
    if (!(e.quer && e.livre && e.aba && e.camada && e.visto)) {
      if (e.mandou) t.pausar();
      e.mandou = false;
      return;
    }
    if (e.mandou || e.barrado) return;
    e.mandou = true;
    const foi = await t.tocar();
    if (tocador.current !== t || !e.mandou) return;
    if (!foi) {
      e.mandou = false;
      e.barrado = t.estado() !== "erro";
      setPede(e.barrado);
    }
  }, []);

  // O toque que abre a carta libera o som (o iPhone exige) e já traz o arquivo da música.
  useEffect(() => {
    if (aberta) return;
    const gesto = () => {
      void liberarSom().then((ok) => {
        if (ok && somAgora.current.fonte !== "youtube") {
          pronto.current ??= criarTocador(somAgora.current, { suave: 1.2 });
          pronto.current.catch(() => (pronto.current = null));
        }
      });
    };
    const nomes = ["pointerup", "touchend", "keydown"];
    nomes.forEach((n) => document.addEventListener(n, gesto, { capture: true, passive: true }));
    return () => nomes.forEach((n) => document.removeEventListener(n, gesto, { capture: true }));
  }, [aberta]);
  useEffect(
    () => () => {
      void pronto.current?.then((t) => t.destruir(), () => undefined);
      pronto.current = null;
    },
    [chave],
  );

  // A camada da carta: a barra mora no topo dela, e a música para quando ela fecha.
  useEffect(() => {
    if (!aberta) return;
    const el = raiz.current?.closest<HTMLElement>(".letter-overlay") ?? null;
    setCamada(el);
    const olha = () => {
      const sim = !el || el.classList.contains("open");
      v.current.camada = sim;
      setNaTela(sim);
      void ajusta();
    };
    olha();
    if (!el) return;
    const m = new MutationObserver(olha);
    m.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => m.disconnect();
  }, [aberta, ajusta]);

  useEffect(() => {
    if (!aberta) return;
    let morto = false;
    const e = v.current;
    Object.assign(e, { quer: true, barrado: false, mandou: false, visto: somAgora.current.fonte !== "youtube", aba: !document.hidden });
    const m = comecaMuda();
    setMudo(m);
    setPede(false);
    setMotivo(null);
    setEstado("carregando");
    const cria = pronto.current ?? criarTocador(somAgora.current, { lugar: quadro.current ?? undefined, suave: somAgora.current.fonte === "youtube" ? 0.8 : 1.2 });
    pronto.current = null;
    void cria.then(
      (t) => {
        if (morto) return t.destruir();
        tocador.current = t;
        // Mexeu no botão enquanto a música carregava: vale o que está escolhido agora.
        t.mudo(comecaMuda());
        const mudou = (s: EstadoSom) => {
          setEstado(s);
          // O botão de som do próprio YouTube também vale.
          if (t.mudo() !== comecaMuda()) lembraMuda(t.mudo());
          setMudo(t.mudo());
          if (s === "erro") return setMotivo(t.motivo());
          if (s === "tocando") {
            e.mandou = e.quer = true;
            e.barrado = false;
            setPede(false);
          }
          // Parou sem ordem daqui (botão do YouTube, fone desligado, ligação): a pessoa manda.
          if ((s === "parado" && e.mandou && !e.barrado) || s === "fim")
            window.setTimeout(() => {
              if (morto || document.hidden || !e.livre || (t.estado() !== "parado" && t.estado() !== "fim")) return;
              if (e.mandou) e.quer = e.mandou = false;
            }, 300);
        };
        t.aoMudar(mudou);
        mudou(t.estado());
        void ajusta();
      },
      () => {
        if (morto) return;
        setEstado("erro");
        setMotivo("rede");
      },
    );
    const sai = ouvirSomDaFrente((livre) => {
      e.livre = livre;
      void ajusta();
    });
    const aba = () => {
      e.aba = !document.hidden;
      void ajusta();
    };
    document.addEventListener("visibilitychange", aba);
    // Regra do YouTube: só começa sozinho com mais da metade do player à vista. Depois a leitura segue à vontade.
    let olho: IntersectionObserver | undefined;
    if (quadro.current && somAgora.current.fonte === "youtube") {
      olho = new IntersectionObserver(
        ([x]) => {
          if (x.intersectionRatio <= 0.5) return;
          olho?.disconnect();
          e.visto = true;
          void ajusta();
        },
        { threshold: [0.51, 0.75, 1] },
      );
      olho.observe(quadro.current);
    }
    return () => {
      morto = true;
      sai();
      olho?.disconnect();
      document.removeEventListener("visibilitychange", aba);
      tocador.current?.destruir();
      tocador.current = null;
    };
  }, [aberta, chave, vez, ajusta]);

  const alterna = useCallback(() => {
    const e = v.current;
    void liberarSom();
    e.quer = !(e.mandou && tocador.current?.estado() === "tocando");
    e.barrado = false;
    setPede(false);
    // Tocar pelo botão vale mesmo com o player do YouTube fora da vista: a página volta para ele.
    if (e.quer && !e.visto) quadro.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    if (e.quer) e.mandou = false;
    void ajusta();
  }, [ajusta]);

  // O navegador segurou o som: o primeiro toque na carta já basta para a música começar.
  useEffect(() => {
    if (!pede || youtube) return;
    const vai = (ev: Event) => {
      if ((ev.target as Element)?.closest?.(".musica-barra, .close")) return;
      alterna();
    };
    document.addEventListener("click", vai, { capture: true, once: true });
    return () => document.removeEventListener("click", vai, { capture: true });
  }, [pede, youtube, alterna]);

  // Tela bloqueada e fone: nome da música e tocar/pausar. O player do YouTube cuida do dele.
  useEffect(() => {
    const ms = navigator.mediaSession;
    if (!ms || youtube || !naTela) return;
    const s = somAgora.current;
    ms.metadata = new MediaMetadata({
      title: s.titulo,
      artist: s.autor ?? "Carta para o meu amor",
      artwork: s.fonte === "trilha" ? [{ src: new URL(capaDaTrilha(s.id), location.href).href, type: "image/webp" }] : [],
    });
    const poe = (f: (() => void) | null) => (["play", "pause"] as const).forEach((a) => ms.setActionHandler(a, f));
    poe(alterna);
    return () => {
      ms.metadata = null;
      poe(null);
    };
  }, [naTela, youtube, chave, alterna]);

  useEffect(() => {
    if (estado !== "tocando") return;
    const i = window.setInterval(() => {
      const t = tocador.current;
      if (t && barra.current) barra.current.style.transform = `scaleX(${Math.min(1, t.tempo() / (t.duracao() || Infinity))})`;
    }, 250);
    return () => window.clearInterval(i);
  }, [estado]);

  if (!aberta) return null;
  const tocando = estado === "tocando";
  const erro = estado === "erro";
  const link = youtube ? (
    <a className="musica-fora" href={paginaDoYouTube(som.id, som.inicio)} target="_blank" rel="noreferrer">
      Ouvir no YouTube <ExternalLink size={15} aria-hidden="true" />
    </a>
  ) : null;

  const controle = naTela ? (
    <div className="musica-barra" role="group" aria-label="Música da carta" data-camada={camada ? "" : undefined}>
      {som.fonte === "trilha" ? <img src={capaDaTrilha(som.id)} alt="" width={40} height={40} /> : <span className="musica-nota" aria-hidden="true"><Music2 size={20} /></span>}
      {pede && !youtube ? (
        <button type="button" className="musica-convite" onClick={() => { toque(); alterna(); }}>
          <Play size={18} fill="currentColor" aria-hidden="true" /> Tocar a música
        </button>
      ) : (
        <span className="musica-qual">
          <b>{som.titulo}</b>
          <small>{erro ? "Não tocou agora" : pede ? "Toque no vídeo para ouvir" : som.autor}</small>
        </span>
      )}
      {erro ? (
        <button type="button" aria-label="Tentar de novo" onClick={() => setVez((n) => n + 1)}>
          <RotateCcw size={20} />
        </button>
      ) : pede && !youtube ? null : (
        <button type="button" aria-label={tocando ? "Pausar a música" : "Tocar a música"} onClick={() => { toque(); alterna(); }}>
          {estado === "carregando" ? <Loader2 size={20} className="musica-gira" /> : tocando ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
        </button>
      )}
      <button
        type="button"
        aria-label={mudo ? "Ligar o som da música" : "Silenciar a música"}
        aria-pressed={mudo}
        onClick={() => {
          toque();
          const m = !mudo;
          tocador.current?.mudo(m);
          setMudo(m);
          lembraMuda(m);
        }}
      >
        {mudo ? <VolumeX size={21} /> : <Volume2 size={21} />}
      </button>
      <span className="musica-andou" aria-hidden="true">
        <span ref={barra} />
      </span>
    </div>
  ) : null;

  return (
    <div className="musica-carta" ref={raiz} data-fonte={som.fonte}>
      {youtube ? (
        <section className="musica-yt" aria-label="Música no YouTube">
          <div className="musica-yt-quadro" ref={quadro} hidden={erro} />
          {erro ? <p role="status">{motivo === "rede" ? "O YouTube não respondeu. Confira a internet e tente de novo." : "Esta música não toca mais por aqui."}</p> : null}
          {link}
        </section>
      ) : null}
      {controle && camada ? createPortal(controle, camada) : controle}
    </div>
  );
}
