import type { IdCapitulo } from "@/components/home/Bilhetes";
import { avanco, CAUDA, criarMola, rolagemDe, TELAS } from "@/components/mundo/compasso.js";
import { CAPITULOS } from "@/components/mundo/capitulos.js";
import { PARADAS } from "@/components/mundo/viagem.js";
import { criarRitmo, definicao, qualidade, rebaixa, semPlaca } from "@/lib/qualidade.js";

export type Capitulo = { id: IdCapitulo; de: number; ate: number; texto: "esq" | "dir" | "centro" };
export const CAPS = CAPITULOS as Capitulo[];
/** O dedo conduz direto: a cena responde mais rápido que à roda do mouse, mas ainda chega macia. */
const TOQUE = "(pointer: coarse)";
const PESO_DO_DEDO = { tempo: 0.24, teto: 2.6, folga: 0.55 };

type Cena = {
  quadro: (p: number, t: number, dt: number) => void;
  /** Estreia fora de vista o próximo item que carregou; `false` quando não há mais nenhum. */
  ensaia: (t: number) => boolean;
  tamanho: (w: number, h: number, dpr: number) => void;
  detalhe: (k: number) => void;
  carregar: Promise<void>;
  ceuPronto: Promise<unknown>;
  prontos: Set<string>;
  /** 0..1: quanto a nuvem cobre a troca do céu para o vale. */
  branco?: number;
  dispose: () => void;
};
type Janela = Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number; __viagem?: () => number };

const preso = (x: number, max = 1) => (x < 0 ? 0 : x > max ? max : x);
const rampa = (x: number, a: number, b: number) => {
  const k = preso((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** O aparelho dá conta do 3D? Sem placa de vídeo ou com economia de dados, ficam os quadros parados. */
function podeTresD() {
  if (new URLSearchParams(window.location.search).get("cena") === "3d") return true;
  const rede = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (rede?.saveData || /(^|-)2g$/.test(rede?.effectiveType || "")) return false;
  return !semPlaca();
}

/**
 * A parte viva da viagem: lê a rolagem, leva a câmera atrás dela, abre cartões e desenha o 3D.
 * Fica fora do React de propósito: trocar de cena não refaz a árvore, só mexe em dois ou três atributos.
 */
export function conduzJornada(raiz: HTMLElement) {
  const w = window as Janela;
  const lista = (s: string) => Array.from(raiz.querySelectorAll<HTMLElement>(s));
  const tela = raiz.querySelector<HTMLElement>(".jornada-tela")!;
  const veu = raiz.querySelector<HTMLElement>(".jornada-veu")!;
  const fio = raiz.querySelector<HTMLElement>(".trilho-fio")!;
  const barra = raiz.querySelector<HTMLElement>(".jornada-barra i")!;
  const cartoes = lista(".trecho");
  const papeis = cartoes.map((c) => c.querySelector<HTMLElement>(".bilhete, .abertura, .frase")!);
  const fotos = lista(".jornada-foto");
  const pontos = CAPS.map((c) => raiz.querySelector(`[data-parada="${c.id}"]`));

  const regra = window.matchMedia(TOQUE);
  const bruma = raiz.querySelector<HTMLElement>(".jornada-bruma");
  /** A cena vem atrás da rolagem, com peso (compasso.js). A mola anda em telas roladas; `p` é o avanço da cena (0..1). */
  const mola = criarMola(regra.matches ? PESO_DO_DEDO : undefined);
  let p = 0;
  const naMesa = () => curso / (TELAS + CAUDA);
  const poe = (novo: number) => {
    p = novo;
    mola.vai(rolagemDe(novo));
    quieto = performance.now(); // mudou de lugar: os cartões precisam de alguns quadros para acompanhar
  };
  let vivo = true;
  let naTela = true;
  // página (só `mede` escreve)
  let topo = 0;
  let curso = 0;
  let largura = 0;
  // quem está em cena
  let perto = 0;
  let pulando = false;
  // gesto
  let dedos = 0;
  let mexeu = false;
  // quadro
  let raf = 0;
  let antes = 0;
  let relogio = 0;
  let quieto = 0;
  let parado = false;

  // ---------- posição ----------
  const rolaAte = (y: number, behavior: ScrollBehavior) => window.scrollTo({ top: topo + y, behavior });
  const lugar = (k: number) => rolagemDe(PARADAS[k]) * naMesa();
  /** Mede a página só quando ela muda de tamanho. Se a tela girou, a viagem continua no mesmo ponto. */
  const mede = () => {
    const r = raiz.getBoundingClientRect();
    const dentro = curso > 0 && window.scrollY > topo && window.scrollY - topo < curso;
    const girou = largura > 0 && window.innerWidth !== largura;
    topo = r.top + window.scrollY;
    curso = Math.max(1, r.height - tela.getBoundingClientRect().height);
    largura = window.innerWidth;
    if (girou && dentro && !dedos) rolaAte(rolagemDe(p) * naMesa(), "instant");
  };

  // ---------- cartões, fotos e trilho ----------
  const chega = (k: number) => {
    if (k === perto) return;
    pontos[perto]?.removeAttribute("aria-current");
    pontos[k]?.setAttribute("aria-current", "step");
    perto = k;
  };
  /** Quadros parados (sem 3D, ou enquanto ele carrega): também andam com a rolagem, aproximando devagar e passando um para o outro. */
  const visto: string[] = [];
  const mexeFotos = () => {
    let acima = 0; // quanto o quadro seguinte já cobre este
    for (let i = CAPS.length - 1; i >= 0; i--) {
      const c = CAPS[i];
      const op = i ? rampa(p, c.de - 0.014, c.de + 0.006) : 1;
      const k = preso((p - c.de + 0.014) / (c.ate - c.de + 0.02));
      const novo = op > 0 && acima < 1 ? `${op.toFixed(3)}|translate3d(0,${(2 - 4 * k).toFixed(2)}%,0) scale(${(1.06 + 0.12 * k).toFixed(4)})` : "";
      acima = Math.max(acima, op);
      if (novo === visto[i]) continue;
      visto[i] = novo;
      const [o, giro] = novo.split("|");
      fotos[i].style.visibility = novo ? "visible" : "hidden";
      if (!novo) continue;
      fotos[i].style.opacity = o;
      fotos[i].style.transform = giro;
    }
  };
  /** O papel acompanha a câmera, quadro a quadro. Só escreve no cartão que mudou desde o último quadro. */
  const escrito: string[] = [];
  const mexeCartoes = () => {
    CAPS.forEach((c, i) => {
      const fim = c.id === "fim";
      const k = Math.min(1, (c.ate - c.de) / 0.07); // capítulo curto, entrada e saída curtas
      const entra = c.id === "inicio" ? 1 : rampa(p, c.de + (fim ? 0.012 : 0.002), c.de + (fim ? 0.035 : 0.02 * k));
      const saiu = fim ? 0 : c.id === "inicio" ? rampa(p, 0.03, 0.058) : rampa(p, c.ate - 0.03 * k, c.ate - 0.014 * k);
      const novo = [entra * (1 - saiu), 1 - entra, saiu].map((x) => x.toFixed(3));
      if (novo.join() === escrito[i]) return;
      escrito[i] = novo.join();
      cartoes[i].style.opacity = novo[0];
      papeis[i].style.setProperty("--entra", novo[1]);
      papeis[i].style.setProperty("--sai", novo[2]);
      cartoes[i].toggleAttribute("data-aberto", Number(novo[0]) > 0.5);
    });
    barra.style.transform = `scaleX(${p.toFixed(4)})`;
    fio.style.transform = `scaleY(${p.toFixed(4)})`;
    chega(Math.max(0, CAPS.findIndex((c) => p >= c.de && (p < c.ate || c.id === "fim"))));
  };

  // ---------- atalhos ----------
  const irPara = (id: IdCapitulo) => {
    const k = CAPS.findIndex((c) => c.id === id);
    if (k < 0 || pulando) return;
    mexeu = true;
    if (Math.abs(k - perto) <= 1) return rolaAte(lugar(k), "smooth");
    // Longe demais para rolar: uma nuvem cobre a tela, a câmera muda de lugar, a nuvem abre.
    pulando = true;
    veu.classList.add("cobre");
    window.setTimeout(() => {
      if (!vivo) return;
      rolaAte(lugar(k), "instant");
      poe(PARADAS[k]);
      acorda();
      window.setTimeout(() => {
        veu.classList.remove("cobre");
        pulando = false;
      }, 120);
    }, 340);
  };

  // ---------- 3D ----------
  let cena: Cena | null = null;
  let canvas: HTMLCanvasElement | null = null;
  let abriu = false;
  let visivel = false;
  let tudoPronto = false;
  let medida: "" | "ja" | "calma" = "";
  let detalhe = 1;
  let ultimoEnsaio = 0;
  const fixo = new URLSearchParams(window.location.search).get("cena") === "3d";
  const desistir = () => {
    cena?.dispose();
    cena = null;
    canvas?.remove();
    canvas = null;
    visivel = false;
    tela.removeAttribute("data-cena");
    quieto = performance.now(); // os quadros parados voltam já no ponto certo
    acorda();
  };
  // Mede o ritmo dos quadros: se a máquina aperta, tira definição, depois fios de pelo e relva, e só então desiste.
  const ritmo = criarRitmo({
    min: 0.58,
    aoMudar: (k: number) => {
      detalhe = k > 0.75 ? 1 : k > 0.62 ? 0.7 : 0.5;
      medida ||= "calma";
    },
    aoDesistir: () => {
      rebaixa();
      desistir();
    },
  });
  /** Refazer a tela custa um tranco e a apaga: só com a câmera parada, ou já quando a janela muda, e sempre colado ao próximo quadro. */
  const dimensiona = () => {
    const lw = tela.clientWidth;
    const lh = tela.clientHeight;
    if (!cena || lw < 2 || lh < 2) return;
    medida = "";
    cena.tamanho(lw, lh, definicao(lw, lh, ritmo.escala));
    cena.detalhe(detalhe);
  };
  const pronta = (k: number) => {
    const { id, de } = CAPS[k];
    if (!cena || (de >= 0.43 && !cena.prontos.has("terra"))) return false;
    return id === "inicio" || id === "terra" || id === "fim" || cena.prontos.has(id);
  };
  const desenha = (agora: number, dt: number) => {
    if (!cena || !canvas) return;
    const sossego = parado && !dedos && agora - quieto > 180;
    if (medida === "ja" || (medida && sossego)) dimensiona();
    // quem rola sem parar também vê o 3D chegar: depois de um segundo e meio de espera, estreia assim mesmo
    if (agora - ultimoEnsaio > (sossego ? 220 : 1500)) {
      ultimoEnsaio = agora;
      cena.ensaia(relogio);
    }
    cena.quadro(p, relogio, dt);
    if (bruma) bruma.style.opacity = visivel ? ((cena.branco ?? 0) * 0.34).toFixed(3) : "0";
    const mostra = pronta(Math.max(0, CAPS.findIndex((c) => p >= c.de && (p < c.ate || c.id === "fim"))));
    if (mostra === visivel) return;
    visivel = mostra;
    canvas.style.opacity = mostra ? "1" : "0";
    tela.toggleAttribute("data-cena", mostra);
  };

  // ---------- quadro ----------
  const laco = (agora: number) => {
    raf = 0;
    if (!vivo || !naTela || document.hidden) {
      antes = 0;
      ritmo.pausa();
      return;
    }
    // Sem 3D e com tudo parado não há o que desenhar: o laço dorme e a próxima rolagem o acorda.
    if (!cena && parado && agora - quieto > 400) {
      antes = 0;
      return;
    }
    raf = window.requestAnimationFrame(laco);
    const calmo = parado && agora - quieto > 900;
    if (!cena || !tudoPronto || fixo || parado) ritmo.pausa();
    else ritmo.mede(agora);
    if (!ritmo.vez(agora, calmo)) return;
    const dt = antes ? (agora - antes) / 1000 : 0;
    antes = agora;
    relogio += Math.min(dt, 0.05);

    const y = window.scrollY - topo;
    const x = Math.min(TELAS, Math.max(0, y / naMesa()));
    // Página reaberta no meio (voltar, recarregar, âncora): a câmera já nasce lá, sem viajar até o ponto.
    if (!mexeu && Math.abs(avanco(x) - p) > 0.004) poe(avanco(x));
    // Perto do fim a cena não pode ficar para trás: ela termina antes de a página seguir.
    const solta = Math.max(0, (curso - y) / naMesa());
    mola.passo(x, Math.min(dt, 0.1), solta < 0.6 ? solta + 0.4 : Infinity);
    p = avanco(mola.x);
    const chegou = mola.parada && mola.x === x;
    if (chegou !== parado) {
      parado = chegou;
      quieto = agora;
    }
    if (!calmo) {
      mexeCartoes();
      if (!visivel) mexeFotos();
    }
    desenha(agora, Math.min(dt, 0.05));
  };
  const acorda = () => {
    if (raf || !vivo) return;
    quieto = performance.now();
    raf = window.requestAnimationFrame(laco);
  };

  const ocioso = (ok: () => void, limite: number) => {
    if (w.requestIdleCallback) w.requestIdleCallback(ok, { timeout: limite });
    else window.setTimeout(ok, 24);
  };
  /** Monta a cena aos pedaços, entre um gesto e outro: carregar nunca disputa a tela com quem está rolando. */
  const folego = () =>
    new Promise<void>((ok) => {
      const limite = performance.now() + 700;
      const tenta = () => {
        if ((dedos || !parado) && naTela && performance.now() < limite) window.setTimeout(tenta, 90);
        else ocioso(ok, 400);
      };
      tenta();
    });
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
      tela.appendChild(canvas);
      const nova = (await criarJornada(canvas, { nivel: qualidade(), folego })) as unknown as Cena;
      await nova.ceuPronto;
      if (!vivo || !canvas) return nova.dispose();
      cena = nova;
      medida = "ja";
      acorda();
      nova.carregar.then(
        () => window.setTimeout(() => (tudoPronto = true), 1200),
        () => {},
      );
    } catch (e) {
      console.warn("[jornada] sem 3D:", e);
      desistir();
    }
  };

  // ---------- liga ----------
  const aoRolar = () => {
    if (naTela) acorda();
  };
  const aoTocar = (e: TouchEvent) => {
    dedos = e.touches.length;
    if (e.type === "touchstart") mexeu = true;
    if (naTela) acorda();
  };
  const aoMexer = () => {
    mexeu = true;
  };
  const aoVoltar = () => acorda();
  const vigia = new IntersectionObserver(([e]) => {
    naTela = e.isIntersecting;
    if (!naTela) return;
    acorda();
    if (abriu) return;
    abriu = true;
    window.setTimeout(() => ocioso(() => void abrir(), 900), 120);
  });
  const regua = new ResizeObserver(() => {
    mede();
    medida = "ja";
    acorda();
  });

  raiz.dataset.viva = "";
  // O varal, lá embaixo, balança 28 papéis: longe da tela ele descansa, senão cada quadro da viagem paga por isso.
  const varal = document.querySelector<HTMLElement>(".clothesline");
  const olhaVaral = new IntersectionObserver(([e]) => varal?.toggleAttribute("data-longe", !e.isIntersecting), { rootMargin: "200px" });
  if (varal) olhaVaral.observe(varal);
  mede();
  vigia.observe(raiz);
  regua.observe(tela);
  regua.observe(raiz);
  document.addEventListener("visibilitychange", aoVoltar);
  // O aviso de janela chega antes do quadro; o ResizeObserver, depois dele, quando a cena já teria sido lida com a medida velha.
  window.addEventListener("resize", mede);
  const passivo = { passive: true } as const;
  window.addEventListener("scroll", aoRolar, passivo);
  for (const t of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) window.addEventListener(t, aoTocar, passivo);
  for (const t of ["wheel", "keydown", "pointerdown"] as const) window.addEventListener(t, aoMexer, passivo);
  w.__viagem = () => p; // só leitura: a prova de rolagem (scripts/rolagem.mjs) acompanha a câmera por aqui
  acorda();

  const desliga = () => {
    vivo = false;
    if (raf) window.cancelAnimationFrame(raf);
    vigia.disconnect();
    regua.disconnect();
    document.removeEventListener("visibilitychange", aoVoltar);
    window.removeEventListener("resize", mede);
    window.removeEventListener("scroll", aoRolar);
    for (const t of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) window.removeEventListener(t, aoTocar);
    for (const t of ["wheel", "keydown", "pointerdown"] as const) window.removeEventListener(t, aoMexer);
    delete raiz.dataset.viva;
    olhaVaral.disconnect();
    varal?.removeAttribute("data-longe");
    delete w.__viagem;
    desistir();
  };
  return { irPara, desliga };
}
