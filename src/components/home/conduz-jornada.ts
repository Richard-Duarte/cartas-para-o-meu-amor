import type { IdCapitulo } from "@/components/home/Bilhetes";
import { avanco, CAUDA, criarMola, rolagemDe, TELAS } from "@/components/mundo/compasso.js";
import { CAPITULOS } from "@/components/mundo/capitulos.js";
import { avancoDoPasso, cenaAberta, cenaPerto, criarCamera, PARADAS, RITMO, ULTIMA } from "@/components/mundo/viagem.js";
import { criarRitmo, definicao, qualidade, rebaixa, semPlaca } from "@/lib/qualidade.js";

export type Capitulo = { id: IdCapitulo; de: number; ate: number; texto: "esq" | "dir" | "centro" };
export const CAPS = CAPITULOS as Capitulo[];
/** Celular e tablet: um deslize, uma cena. O bloco de toque em jornada.css usa a mesma regra. */
const TOQUE = "(pointer: coarse) and (prefers-reduced-motion: no-preference)";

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
  const html = document.documentElement;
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
  const camera = criarCamera();
  /** Computador: cerca de três gestos por cena, com peso (compasso.js). A mola anda em telas roladas, não em avanço da cena. */
  const mola = criarMola();
  const naMesa = () => curso / (TELAS + CAUDA);
  const poe = (p: number) => {
    camera.poe(p);
    mola.vai(rolagemDe(p));
    quieto = performance.now(); // mudou de lugar: os cartões precisam de alguns quadros para acompanhar
  };
  let toque = regra.matches;
  let vivo = true;
  let naTela = true;
  // página (só `mede` escreve)
  let topo = 0;
  let curso = 0;
  let passo = 1;
  // quem está em cena
  let perto = 0;
  let aberta = 0;
  let pulando = false;
  // gesto
  let dedos = 0;
  let mexeu = false;
  let dedoY = 0;
  let subindo = false;
  let encaixe = true;
  let fimDaRolagem = 0;
  let ultimoY = 0;
  let correndoAgora = 0;
  let rolouEm = 0;
  let correndo = 0; // sentido em que a página ainda ia quando o dedo pousou (0 = parada)
  let pousou = 0; // passo em que ela estava
  let dispensada = -1;
  let inicioX = 0;
  let inicioY = 0;
  /** Lugar que o último arrasto pediu, enquanto a página não chega lá (null = nada pedido). */
  let pedido: { y: number; sentido: number } | null = null;
  // quadro
  let raf = 0;
  let antes = 0;
  let relogio = 0;
  let quieto = 0;
  let parado = false;

  // ---------- posição ----------
  const rolaAte = (y: number, behavior: ScrollBehavior) => window.scrollTo({ top: topo + y, behavior });
  const lugar = (k: number) => (toque ? k * passo : rolagemDe(PARADAS[k]) * naMesa());
  /** Mede a página só quando ela muda de tamanho. Se a tela girou, a viagem continua na mesma cena. */
  const mede = () => {
    const r = raiz.getBoundingClientRect();
    const novo = Math.max(1, r.height - tela.getBoundingClientRect().height);
    const mudou = curso > 0 && Math.abs(novo - curso) > 8;
    const dentro = window.scrollY - topo < curso + passo / 2;
    topo = r.top + window.scrollY;
    curso = novo;
    passo = curso / ULTIMA;
    if (!mudou || !dentro || !toque || dedos) return;
    rolaAte(lugar(perto), "instant");
    poe(PARADAS[perto]);
  };

  // ---------- cartões, fotos e trilho ----------
  const chega = (k: number) => {
    if (k === perto) return;
    pontos[perto]?.removeAttribute("aria-current");
    pontos[k]?.setAttribute("aria-current", "step");
    for (let i = Math.min(k, perto); i <= Math.max(k, perto); i++) {
      fotos[i].dataset.lado = i < k ? "antes" : i > k ? "depois" : "aqui";
      cartoes[i].toggleAttribute("data-passou", i < k);
    }
    perto = k;
    if (toque) marcaPasso();
  };
  const marcaPasso = () => {
    barra.style.transform = `scaleX(${(perto + 1) / CAPS.length})`;
    fio.style.transform = `scaleY(${perto / ULTIMA})`;
  };
  /** Celular: só troca o que está aberto; o movimento é do dedo (rolagem) e das transições do CSS. */
  const cenasNoToque = (s: number) => {
    const k = cenaAberta(s, aberta);
    if (k !== aberta) {
      cartoes[aberta]?.removeAttribute("data-aberto");
      cartoes[k]?.setAttribute("data-aberto", "");
      aberta = k;
    }
    chega(cenaPerto(s, perto));
  };
  /** Computador: o papel acompanha a câmera. Só escreve no cartão que mudou desde o último quadro. */
  const escrito: string[] = [];
  const cenasNaMesa = (p: number) => {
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

  // ---------- encaixe ----------
  // O encaixe do navegador vale na viagem. Lá embaixo, nas seções, ele sai: no iPhone uma página com encaixe perde a inércia.
  // Um deslize para cima liga de novo só por aquele gesto, para a subida parar na última cena em vez de atravessar várias.
  const encaixa = () => {
    const liga = !toque || subindo || window.scrollY - topo < curso + passo * 1.6;
    if (liga === encaixe) return;
    encaixe = liga;
    html.style.scrollSnapType = liga ? "" : "none";
  };
  // Deslizes em sequência: o dedo pousa quando a página ainda está chegando na próxima cena. Essa chegada já foi pedida,
  // então ela deixa de contar como parada neste gesto; senão o segundo deslize terminaria no mesmo lugar do primeiro.
  const dispensa = (k: number) => {
    if (k === dispensada) return;
    if (dispensada >= 0) cartoes[dispensada].style.scrollSnapAlign = "";
    if (k >= 0) cartoes[k].style.scrollSnapAlign = "none";
    dispensada = k;
  };
  const emSequencia = (sentido: number) => {
    const k = correndo > 0 ? Math.ceil(pousou) : Math.floor(pousou);
    dispensa(sentido === correndo && k > 0 && k < ULTIMA && Math.abs(k - pousou) < 0.7 ? k : -1);
  };
  // Arrasto lento: sem embalo, o encaixe do navegador devolve a página à cena de onde ela saiu, e o site parece travado.
  // Todo arrasto claro pede a cena vizinha. Se o navegador já vai para lá, nada muda; se ele recua, a página é levada.
  const pede = (x: number, y: number) => {
    const andou = inicioY - y;
    const sentido = Math.sign(andou);
    if (Math.abs(andou) < 36 || Math.abs(andou) < Math.abs(inicioX - x) || subindo !== sentido < 0) return;
    const k = Math.round(pousou) + sentido;
    // Só vale para quem partiu de uma cena parada: deslizes em sequência já são resolvidos por `emSequencia`.
    if (correndo || Math.abs(pousou - Math.round(pousou)) > 0.1 || k < 0 || k > ULTIMA + 1) return;
    pedido = { y: k > ULTIMA ? raiz.offsetHeight : lugar(k), sentido };
  };
  const cumpre = () => {
    if (!pedido) return;
    const { y, sentido } = pedido;
    pedido = null;
    if ((topo + y - window.scrollY) * sentido > 4) rolaAte(y, "smooth");
  };
  const parou = () => {
    if (dedos) return;
    if (pedido) return cumpre();
    subindo = false;
    dispensa(-1);
    encaixa();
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
    if (sossego && agora - ultimoEnsaio > 220) {
      ultimoEnsaio = agora;
      cena.ensaia(relogio);
    }
    cena.quadro(camera.p, relogio, dt);
    if (bruma) bruma.style.opacity = visivel ? ((cena.branco ?? 0) * 0.34).toFixed(3) : "0";
    const mostra = pronta(Math.max(0, CAPS.findIndex((c) => camera.p >= c.de && (camera.p < c.ate || c.id === "fim"))));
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
    const s = preso(y / passo, ULTIMA);
    const x = Math.min(TELAS, Math.max(0, y / naMesa()));
    const alvo = toque ? avancoDoPasso(s) : avanco(x);
    // Página reaberta no meio (voltar, recarregar, âncora): a câmera já nasce lá, sem viajar até o ponto.
    if (!mexeu && Math.abs(alvo - camera.p) > 0.004) poe(alvo);
    let chegou: boolean;
    if (toque) chegou = camera.segue(alvo, dt, dedos ? RITMO.dedo : RITMO.solto);
    else {
      // Perto do fim a cena não pode ficar para trás: ela termina antes de a página seguir.
      const solta = Math.max(0, (curso - y) / naMesa());
      mola.passo(x, Math.min(dt, 0.1), solta < 0.6 ? solta + 0.4 : Infinity);
      camera.poe(avanco(mola.x));
      chegou = mola.parada && mola.x === x;
    }
    if (chegou !== parado) {
      parado = chegou;
      quieto = agora;
    }
    if (toque) cenasNoToque(s);
    else if (!calmo) cenasNaMesa(camera.p);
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
      const limite = performance.now() + 2500;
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
    const y = window.scrollY;
    if (y !== ultimoY) correndoAgora = Math.sign(y - ultimoY);
    ultimoY = y;
    rolouEm = performance.now();
    if (pedido && !dedos && correndoAgora === -pedido.sentido) cumpre();
    if (naTela) acorda();
    encaixa();
    window.clearTimeout(fimDaRolagem);
    fimDaRolagem = window.setTimeout(parou, 170);
  };
  const aoTocar = (e: TouchEvent) => {
    dedos = e.touches.length;
    if (e.type === "touchmove") {
      const y = e.touches[0].clientY;
      if (Math.abs(y - dedoY) < 4) return;
      subindo = y > dedoY;
      dedoY = y;
      encaixa();
      if (toque) emSequencia(subindo ? -1 : 1);
    } else if (e.type === "touchstart") {
      mexeu = true;
      subindo = false;
      dedoY = e.touches[0].clientY;
      inicioX = e.touches[0].clientX;
      inicioY = dedoY;
      pedido = null;
      correndo = performance.now() - rolouEm < 70 ? correndoAgora : 0;
      pousou = (window.scrollY - topo) / passo;
      encaixa();
    } else if (e.type === "touchend" && toque && !dedos && !pulando) {
      pede(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
    }
    if (naTela) acorda();
  };
  const aoMexer = () => {
    mexeu = true;
  };
  const aoTrocar = () => {
    toque = regra.matches;
    for (const c of cartoes) c.style.opacity = "";
    escrito.length = 0;
    if (toque) marcaPasso();
    mola.vai(rolagemDe(camera.p));
    mede();
    encaixa();
    acorda();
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
  if (toque) marcaPasso();
  vigia.observe(raiz);
  regua.observe(tela);
  regua.observe(raiz);
  regra.addEventListener("change", aoTrocar);
  document.addEventListener("visibilitychange", aoVoltar);
  // O aviso de janela chega antes do quadro; o ResizeObserver, depois dele, quando a cena já teria sido lida com a medida velha.
  window.addEventListener("resize", mede);
  const passivo = { passive: true } as const;
  window.addEventListener("scroll", aoRolar, passivo);
  for (const t of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) window.addEventListener(t, aoTocar, passivo);
  for (const t of ["wheel", "keydown", "pointerdown"] as const) window.addEventListener(t, aoMexer, passivo);
  w.__viagem = () => camera.p; // só leitura: a prova de rolagem (scripts/rolagem.mjs) acompanha a câmera por aqui
  acorda();

  const desliga = () => {
    vivo = false;
    if (raf) window.cancelAnimationFrame(raf);
    window.clearTimeout(fimDaRolagem);
    vigia.disconnect();
    regua.disconnect();
    regra.removeEventListener("change", aoTrocar);
    document.removeEventListener("visibilitychange", aoVoltar);
    window.removeEventListener("resize", mede);
    window.removeEventListener("scroll", aoRolar);
    for (const t of ["touchstart", "touchmove", "touchend", "touchcancel"] as const) window.removeEventListener(t, aoTocar);
    for (const t of ["wheel", "keydown", "pointerdown"] as const) window.removeEventListener(t, aoMexer);
    html.style.scrollSnapType = "";
    delete raiz.dataset.viva;
    olhaVaral.disconnect();
    varal?.removeAttribute("data-longe");
    delete w.__viagem;
    desistir();
  };
  return { irPara, desliga };
}
