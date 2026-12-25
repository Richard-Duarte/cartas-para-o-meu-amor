"use client";

import { avanco, CAUDA, criarMola, rolagemDe, TELAS } from "@/components/mundo/compasso.js";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { bilhete, Selo, type IdCapitulo } from "@/components/home/Bilhetes";
import { getMessenger } from "@/lib/messengers";
import { criarRitmo, definicao, qualidade, rebaixa, semPlaca } from "@/lib/qualidade.js";
import { CAPITULOS } from "@/components/mundo/capitulos.js";

type Capitulo = { id: IdCapitulo; de: number; ate: number; texto: "esq" | "dir" | "centro" };
const CAPS = CAPITULOS as Capitulo[];
const PARADAS = CAPS.filter((c) => c.id !== "terra");
/** Alturas de tela que a viagem inteira ocupa. */

const preso = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const rampa = (x: number, a: number, b: number) => {
  const k = preso((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};
const quadro = (id: string, em: "d" | "m") => `/jornada/${id}-${em}.webp`;
const nomeParada = (id: IdCapitulo) => (id === "inicio" ? "Começo" : id === "fim" ? "Chegada" : getMessenger(id).name);

type Cena = {
  R: { domElement: HTMLCanvasElement };
  quadro: (p: number, t: number, dt: number) => void;
  tamanho: (w: number, h: number, dpr: number) => void;
  detalhe: (k: number) => void;
  aquecer: (p: number) => void;
  carregar: Promise<void>;
  ceuPronto: Promise<unknown>;
  branco: number;
  bichos: Record<string, unknown>;
  T: { pronta: boolean };
  dispose: () => void;
};

/** O aparelho dá conta do 3D? Sem placa de vídeo ou com economia de dados, ficam os quadros parados. */
function podeTresD() {
  if (new URLSearchParams(window.location.search).get("cena") === "3d") return true;
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (rede?.saveData || /(^|-)2g$/.test(rede?.effectiveType || "")) return false;
  return !semPlaca();
}

/**
 * "Do céu à terra": a viagem da carta conduzida pela rolagem.
 * Três camadas: quadros parados (sempre), a cena 3D por cima quando fica pronta, e os textos, que são HTML de verdade.
 */
export function JornadaCeuTerra() {
  const raiz = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const tela = useRef<HTMLDivElement>(null);
  const veu = useRef<HTMLDivElement>(null);
  const bruma = useRef<HTMLDivElement>(null);
  const cartoes = useRef(new Map<string, HTMLElement>());
  const fotos = useRef(new Map<string, HTMLElement>());
  const salto = useRef<((p: number) => void) | null>(null);
  const [parada, setParada] = useState(false);
  const [aqui, setAqui] = useState<IdCapitulo>("inicio");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setParada(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const irPara = useCallback(
    (id: IdCapitulo) => {
      const c = CAPS.find((x) => x.id === id);
      if (!c) return;
      if (parada) {
        document.getElementById(`parada-${id}`)?.scrollIntoView({ block: "start" });
        return;
      }
      salto.current?.(id === "inicio" ? 0 : id === "fim" ? 1 : c.de + (c.ate - c.de) * 0.55);
    },
    [parada],
  );

  useEffect(() => {
    const el = raiz.current;
    const caixa = palco.current;
    const folha = tela.current;
    if (parada || !el || !caixa || !folha) return;
    let vivo = true;
    let cena: Cena | null = null;
    let canvas: HTMLCanvasElement | null = null;
    let raf = 0;
    let naTela = true;
    let visivel = false;
    let p = 0;
    let antes = 0;
    let relogio = 0;
    let atual: IdCapitulo = "inicio";
    let quieto = 0;
    let tudoPronto = false;
    let pulando = false;
    let primeira = true;

    const mola = criarMola();
    /** Quanto já se rolou, em telas da viagem, e quanto falta para o palco soltar. */
    const medir = () => {
      const r = el.getBoundingClientRect();
      const curso = Math.max(1, r.height - caixa.offsetHeight);
      const tela = curso / (TELAS + CAUDA);
      return { x: Math.min(TELAS, Math.max(0, -r.top / tela)), solta: Math.max(0, (curso + r.top) / tela) };
    };
    const irA = (alvo: number) => {
      const r = el.getBoundingClientRect();
      const tela = (r.height - caixa.offsetHeight) / (TELAS + CAUDA);
      window.scrollTo({ top: window.scrollY + r.top + rolagemDe(alvo) * tela, behavior: "instant" });
    };
    // Atalho longe demais para rolar: uma nuvem cobre a tela, a câmera muda de lugar, a nuvem abre.
    salto.current = (alvo) => {
      const nuvem = veu.current;
      if (pulando || !nuvem) return;
      if (Math.abs(alvo - p) < 0.02) return irA(alvo);
      pulando = true;
      nuvem.classList.add("cobre");
      window.setTimeout(() => {
        irA(alvo);
        p = alvo;
        mola.vai(rolagemDe(alvo));
        window.setTimeout(() => {
          nuvem.classList.remove("cobre");
          pulando = false;
        }, 120);
      }, 340);
    };

    const pronto = (c: Capitulo) => {
      if (!cena) return false;
      if (c.de >= 0.43 && !cena.T.pronta) return false;
      const bicho = c.id === "inicio" || c.id === "terra" || c.id === "fim" ? null : c.id;
      return !bicho || Boolean(cena.bichos[bicho]);
    };

    const textos = () => {
      let novo = atual;
      for (const c of CAPS) {
        const cartao = cartoes.current.get(c.id);
        const foto = fotos.current.get(c.id);
        const dentro = p >= c.de && (p < c.ate || c.id === "fim");
        if (dentro) novo = c.id;
        if (foto) foto.style.opacity = dentro ? "1" : "0";
        if (!cartao) continue;
        const k = Math.min(1, (c.ate - c.de) / 0.07); // capítulo curto, entrada e saída curtas
        const entra = c.id === "inicio" ? 1 : rampa(p, c.de + (c.id === "fim" ? 0.012 : 0.002), c.de + (c.id === "fim" ? 0.035 : 0.02 * k));
        const saiu = c.id === "fim" ? 0 : c.id === "inicio" ? rampa(p, 0.03, 0.058) : rampa(p, c.ate - 0.03 * k, c.ate - 0.014 * k);
        const o = entra * (1 - saiu);
        cartao.style.opacity = o.toFixed(3);
        cartao.style.setProperty("--entra", (1 - entra).toFixed(3));
        cartao.style.setProperty("--sai", saiu.toFixed(3));
        cartao.toggleAttribute("data-aberto", o > 0.5);
      }
      caixa.style.setProperty("--p", p.toFixed(4));
      if (novo !== atual) {
        atual = novo;
        setAqui(novo);
      }
    };

    const desistir = () => {
      cena?.dispose();
      cena = null;
      canvas?.remove();
      canvas = null;
    };

    // Mede o ritmo dos quadros: se a máquina aperta, tira definição, depois fios de pelo e relva, e só então desiste.
    const fixo = new URLSearchParams(window.location.search).get("cena") === "3d";
    const ritmo = criarRitmo({
      min: 0.58,
      aoMudar: (k: number) => {
        tamanho();
        cena?.detalhe(k > 0.75 ? 1 : k > 0.62 ? 0.7 : 0.5);
      },
      aoDesistir: () => {
        rebaixa();
        desistir();
      },
    });
    // Mudar o tamanho apaga a tela, então isso só acontece colado ao próximo quadro.
    let refazer = false;
    const tamanho = () => {
      refazer = true;
    };
    const dimensiona = () => {
      if (!cena) return;
      const w = folha.clientWidth;
      const h = folha.clientHeight;
      if (w < 2 || h < 2) return;
      cena.tamanho(w, h, definicao(w, h, ritmo.escala));
      refazer = false;
    };

    const laco = (agora: number) => {
      raf = 0;
      if (!vivo || !naTela || document.hidden) {
        antes = 0;
        ritmo.pausa();
        return;
      }
      raf = window.requestAnimationFrame(laco);
      const { x: alvo, solta } = medir();
      const parado = mola.parada && mola.x === alvo;
      quieto = parado ? quieto || agora : 0;
      const calmo = parado && agora - quieto > 350;
      if (!cena || !tudoPronto || fixo || calmo) ritmo.pausa();
      else ritmo.mede(agora);
      if (!ritmo.vez(agora)) return;
      const cru = antes ? (agora - antes) / 1000 : 0;
      antes = agora;
      const dt = Math.min(cru, 0.05);
      relogio += dt;
      // Perto do fim a cena não pode ficar para trás: ela termina antes de a página seguir.
      if (primeira) mola.vai(alvo);
      else mola.passo(alvo, Math.min(cru, 0.1), solta < 0.6 ? solta + 0.4 : Infinity);
      p = avanco(mola.x);
      if (primeira || !calmo) textos();
      primeira = false;
      if (cena && canvas) {
        if (refazer) dimensiona();
        cena.quadro(p, relogio, dt);
        // A frente da nuvem, em qualquer qualidade: suaviza a troca do céu para o vale sem apagar o cisne.
        if (bruma.current) bruma.current.style.opacity = visivel ? (cena.branco * 0.34).toFixed(3) : "0";
        const mostra = pronto(CAPS.find((c) => p >= c.de && p < c.ate) ?? CAPS[CAPS.length - 1]);
        if (mostra !== visivel) {
          visivel = mostra;
          canvas.style.opacity = mostra ? "1" : "0";
        }
      }
    };
    const acorda = () => {
      if (!raf && vivo) raf = window.requestAnimationFrame(laco);
    };

    const io = new IntersectionObserver(([e]) => {
      naTela = e.isIntersecting;
      acorda();
    });
    io.observe(el);
    const ro = new ResizeObserver(tamanho);
    ro.observe(folha);
    document.addEventListener("visibilitychange", acorda);
    acorda();

    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const abrir = async () => {
      if (!vivo || !podeTresD()) return;
      try {
        const { criarJornada } = await import("@/components/mundo/jornada.js");
        if (!vivo) return;
        canvas = document.createElement("canvas");
        canvas.className = "jornada-canvas";
        canvas.setAttribute("aria-hidden", "true");
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault();
          desistir();
        });
        folha.appendChild(canvas);
        const nova = (await criarJornada(canvas, {
          nivel: qualidade(),
          // Monta a cena aos pedaços, só quando o navegador está livre: a rolagem não engasga enquanto carrega.
          folego: () =>
            new Promise((ok) => (w.requestIdleCallback ? w.requestIdleCallback(() => ok(0), { timeout: 400 }) : window.setTimeout(() => ok(0), 24))),
        })) as unknown as Cena;
        await nova.ceuPronto;
        if (!vivo || !canvas) return nova.dispose();
        cena = nova;
        tamanho();
        nova.carregar.then(
          () => {
            if (!vivo || !cena) return;
            // Aquece um trecho por vez, com a página parada: o primeiro encontro com cada animal não engasga a rolagem.
            const trechos = [0.1, 0.15, 0.22, 0.32, 0.39, 0.43, 0.47, 0.52, 0.6, 0.67, 0.74, 0.82, 0.88, 0.95, 0.99];
            const aquece = () => {
              if (!vivo || !cena) return;
              if (refazer || !naTela || document.hidden || (visivel && !mola.parada)) return void window.setTimeout(aquece, 160);
              const q = trechos.shift();
              if (q === undefined) return void window.setTimeout(() => (tudoPronto = true), 600);
              cena.aquecer(q);
              cena.quadro(p, relogio, 0); // no mesmo quadro: só este aparece
              if (w.requestIdleCallback) w.requestIdleCallback(aquece, { timeout: 200 });
              else window.setTimeout(aquece, 40);
            };
            tamanho();
            aquece();
          },
          () => {},
        );
      } catch (e) {
        console.warn("[jornada] sem 3D:", e);
        desistir();
      }
    };
    const espera = window.setTimeout(() => (w.requestIdleCallback ? w.requestIdleCallback(() => void abrir(), { timeout: 900 }) : void abrir()), 120);

    return () => {
      vivo = false;
      window.clearTimeout(espera);
      if (raf) window.cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", acorda);
      salto.current = null;
      desistir();
    };
  }, [parada]);

  function pular(e: React.MouseEvent) {
    e.preventDefault();
    const alvo = document.getElementById("mensageiros");
    if (!alvo) return;
    alvo.scrollIntoView({ block: "start", behavior: "instant" });
    alvo.setAttribute("tabindex", "-1");
    alvo.focus({ preventScroll: true });
  }

  return (
    <section
      ref={raiz}
      className={parada ? "jornada is-parada" : "jornada"}
      style={{ "--telas": TELAS + CAUDA } as CSSProperties}
      aria-label="A viagem da carta, do céu à terra"
    >
      <div className="jornada-palco" ref={palco}>
        <div className="jornada-tela" ref={tela} aria-hidden="true">
          {CAPS.map((c, i) => (
            <picture
              key={c.id}
              className="jornada-foto"
              style={{ opacity: i ? 0 : 1 }}
              ref={(n) => {
                if (n) fotos.current.set(c.id, n);
                else fotos.current.delete(c.id);
              }}
            >
              <source media="(max-aspect-ratio: 1/1)" srcSet={quadro(c.id, "m")} />
              <img src={quadro(c.id, "d")} alt="" loading={i ? "lazy" : "eager"} fetchPriority={i ? "low" : "high"} decoding="async" />
            </picture>
          ))}
          <div className="jornada-bruma" ref={bruma} />
        </div>

        {CAPS.map((c) => {
          const reg = (n: HTMLElement | null) => {
            if (n) cartoes.current.set(c.id, n);
            else cartoes.current.delete(c.id);
          };
          // Quem navega pelo teclado leva a viagem junto: focar um botão escondido rola até o trecho dele.
          const foco = (e: React.FocusEvent<HTMLElement>) => {
            if (!parada && !e.currentTarget.hasAttribute("data-aberto")) irPara(c.id);
          };
          const fig = parada ? (
            <picture className="parada-foto">
              <source media="(max-width: 767px)" srcSet={quadro(c.id, "d")} />
              <img src={quadro(c.id, "d")} alt="" loading={c.id === "inicio" ? "eager" : "lazy"} />
            </picture>
          ) : null;
          if (c.id === "inicio")
            return (
              <div key={c.id} id="parada-inicio" className="trecho trecho-inicio" ref={reg} data-aberto="" onFocus={foco}>
                {fig}
                <div className="abertura">
                  <h1>Carta para o meu amor</h1>
                  <p>Você escreve uma carta. Um bicho leva. Quem você ama acompanha no mapa até ela chegar.</p>
                  <div className="abertura-acoes">
                    <MagneticButton to="/escrever">Escrever minha carta</MagneticButton>
                    <a className="abertura-demo" href="/acompanhar/demo">Ver uma carta a caminho</a>
                  </div>
                </div>
                <a className="jornada-pular" href="#mensageiros" onClick={pular}>
                  Pular a viagem
                </a>
              </div>
            );
          if (c.id === "terra")
            return (
              <div key={c.id} className="trecho trecho-centro" ref={reg}>
                {fig}
                <p className="frase">Nem toda carta tem pressa.</p>
              </div>
            );
          const b = bilhete(c.id, irPara);
          return (
            <article key={c.id} id={`parada-${c.id}`} className={`trecho trecho-${c.texto} trecho-${c.id}`} ref={reg} onFocus={foco}>
              {fig}
              <div className="bilhete">
                {b.selo ? <Selo id={b.selo} /> : null}
                <h2>{b.titulo}</h2>
                <p className="bilhete-texto">{b.texto}</p>
                {b.extra ? <div className="bilhete-extra">{b.extra}</div> : null}
              </div>
            </article>
          );
        })}

        {parada ? null : (
          <>
            <nav className="trilho" aria-label="Paradas da viagem">
              <ol>
                {PARADAS.map((c) => (
                  <li key={c.id} style={{ top: `${(c.id === "fim" ? 1 : c.id === "inicio" ? 0 : (c.de + c.ate) / 2) * 100}%` }}>
                    <button type="button" onClick={() => irPara(c.id)} aria-current={aqui === c.id ? "step" : undefined}>
                      <span>{nomeParada(c.id)}</span>
                    </button>
                  </li>
                ))}
              </ol>
              <i className="trilho-fio" aria-hidden="true" />
            </nav>
            <div className="jornada-barra" aria-hidden="true" />
            <div className="jornada-veu" ref={veu} aria-hidden="true" />
          </>
        )}
      </div>
    </section>
  );
}
