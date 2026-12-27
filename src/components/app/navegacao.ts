import type { AnyRouter, RouterHistory } from "@tanstack/react-router";

/**
 * Troca de tela com cara de app: avançar entra da direita com a de baixo recuando, voltar faz o
 * inverso, o login sobe como folha e trocar de aba não desliza. Aqui se escolhe o sentido; o
 * desenho fica em app.css, pelo atributo data-troca do <html>.
 */
type Sentido = "avancar" | "voltar" | "subir" | "descer" | "aba";
type Tela = { pathname: string; search?: unknown; state?: unknown };

/** Telas com a barra de abas embaixo (BarraAbas). */
export const ABAS: readonly string[] = ["/acompanhar", "/avisos", "/conta"];

const passoDe = (t: Tela) => (t.pathname === "/escrever" ? ((t.search as { passo?: number } | undefined)?.passo ?? 1) : 0);
const posicao = (t: Tela) => (t.state as { __TSR_index?: number } | undefined)?.__TSR_index ?? 0;
const ajustando = (t: Tela) => (t.search as { voltar?: string } | undefined)?.voltar === "pagar";

/** Lugar na conversa escrever → pagar. "Ajustar" abre por cima do resumo e volta para ele. */
function lugarNoFluxo(t: Tela) {
  if (t.pathname === "/pagar") return 7;
  return passoDe(t) + (ajustando(t) ? 10 : 0);
}

function qualSentido(de: Tela, para: Tela, historico: boolean): Sentido | null {
  if (de.pathname === para.pathname && passoDe(de) === passoDe(para)) return null;
  if (de.pathname.startsWith("/admin") && para.pathname.startsWith("/admin")) return null;
  const abaDe = ABAS.includes(de.pathname);
  const abaPara = ABAS.includes(para.pathname);
  if (abaDe && abaPara) return "aba";
  const fluxoDe = lugarNoFluxo(de);
  const fluxoPara = lugarNoFluxo(para);
  const volta = historico
    ? posicao(para) < posicao(de)
    : para.pathname === "/" || (fluxoDe && fluxoPara ? fluxoPara < fluxoDe : abaPara && de.pathname !== "/");
  if (volta) return de.pathname === "/login" ? "descer" : "voltar";
  if (para.pathname === "/login") return "subir";
  return "avancar";
}

/** Endereços abertos nesta aba, pela posição no histórico: o "voltar" da tela acha a entrada certa. */
const CHAVE = "cartas:pilha:v1";
let pilha: string[] = [];
let porBotao = false;

function anotar(i: number, href: string) {
  pilha[i] = href;
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify(pilha));
  } catch {
    /* sem espaço: a pilha vale só até recarregar */
  }
}

/** Volta até a tela que serve, se ela já está no histórico. Devolve false quando não está. */
export function voltarPara(router: AnyRouter, serve: (url: URL) => boolean): boolean {
  const aqui = posicao(router.history.location);
  for (let i = aqui - 1; i >= 0; i--) {
    const href = pilha[i];
    if (href && serve(new URL(href, window.location.origin))) {
      porBotao = true;
      router.history.go(i - aqui);
      return true;
    }
  }
  return false;
}

/** Botão "voltar" da tela: volta uma, ou abre a reserva quando a pessoa chegou direto por um link. */
export function voltarTela(router: AnyRouter, reserva = "/") {
  if (voltarPara(router, () => true)) return;
  void router.navigate({ to: reserva, replace: true });
}

export function ligarNavegacao(router: AnyRouter) {
  let historico = false;
  let gesto = false;
  let atual: ViewTransition | null = null;
  const html = document.documentElement;
  const sabeDoGesto = typeof PopStateEvent !== "undefined" && "hasUAVisualTransition" in PopStateEvent.prototype;

  // Primeira tela desta aba (ou deste carregamento): o que veio antes não é nosso.
  const inicio = posicao(router.history.location);
  if (inicio > 0) {
    try {
      pilha = JSON.parse(sessionStorage.getItem(CHAVE) ?? "[]") as string[];
    } catch {
      pilha = [];
    }
  }
  anotar(inicio, router.history.location.href);

  // O gesto de voltar do próprio navegador já animou a troca: a nossa ficaria em dobro.
  window.addEventListener(
    "popstate",
    (e) => {
      gesto = sabeDoGesto ? Boolean((e as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition) : !porBotao;
    },
    true,
  );
  (router.history as RouterHistory).subscribe(({ location, action }) => {
    historico = action.type !== "PUSH" && action.type !== "REPLACE";
    if (action.type === "PUSH") pilha.length = posicao(location);
    anotar(posicao(location), location.href);
  });

  // Tocou no meio da animação: ela termina ali mesmo e o toque vale para o que está embaixo do dedo.
  // (Durante a troca o navegador entrega o toque ao <html>, não ao botão.)
  let cortou = 0;
  window.addEventListener(
    "pointerdown",
    () => {
      if (!html.dataset.troca || !atual) return;
      atual.skipTransition();
      cortou = performance.now();
    },
    true,
  );
  window.addEventListener(
    "click",
    (e) => {
      if (e.target !== html || performance.now() - cortou > 700) return;
      cortou = 0;
      e.stopPropagation();
      const alvo = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("a, button, input, textarea, select, label, [role=button]");
      alvo?.focus({ preventScroll: true });
      alvo?.click();
    },
    true,
  );

  router.startViewTransition = async (trocar) => {
    const de = router.stores.resolvedLocation.get() as Tela | undefined;
    const sentido = de && !(historico && gesto) ? qualSentido(de, router.latestLocation, historico) : null;
    historico = gesto = porBotao = false;
    // Menos movimento: a tela troca direto, sem segurar o toque enquanto uma animação termina.
    if (!sentido || document.visibilityState !== "visible" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return trocar();

    if (typeof document.startViewTransition !== "function") {
      // Navegador sem essa API: a tela nova só chega (app.css anima o <main>), sem esperar nada.
      await trocar();
      html.dataset.entra = sentido;
      window.setTimeout(() => delete html.dataset.entra, 420);
      return;
    }
    html.dataset.troca = sentido;
    // Começar outra troca encerra a anterior na hora: tocar de novo nunca espera a animação.
    const troca = document.startViewTransition(trocar);
    atual = troca;
    troca.ready.catch(() => undefined);
    troca.finished
      .catch(() => undefined)
      .finally(() => {
        if (atual === troca) delete html.dataset.troca;
      });
    return troca.updateCallbackDone;
  };
}
