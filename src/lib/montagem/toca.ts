/**
 * Toca a montagem num canvas junto com o som. Quem manda no tempo é o som: a imagem corre no relógio da
 * tela e se acerta aos poucos por ele. Se o som engasga, a imagem espera.
 */
import type { Montagem } from "../midia";
import type { Tocador } from "../som/tocador";
import { tomarSom } from "../som/foco";
import { pinta, quadroDeCapa, roteiro } from "./pinta";
import type { Acervo } from "./quadro";
import { ALT, LARG, limita } from "./util";

export type EstadoVideo = "parado" | "tocando" | "esperando" | "fim";
export type Video = ReturnType<typeof criarVideo>;
/** O tocador pode ter volume (para o fim em fade); sem ele o som só para. */
type ComVolume = Tocador & { volume?: (v: number) => unknown };

export function criarVideo(tela: HTMLCanvasElement, op: { calma: boolean; aoMudar: () => void; aoAndar: (t: number) => void; maxW?: number }) {
  const g = tela.getContext("2d", { alpha: false });
  let m: Montagem | null = null;
  let acervo: Acervo | null = null;
  let som: ComVolume | null = null;
  let largaSom: (() => void) | undefined;
  let estado: EstadoVideo = "parado";
  /** O som já acabou ou falhou: o relógio segue sozinho. */
  let solo = true;
  let semSom = false;
  let t = 0;
  let antes = 0;
  let quadro = 0;
  let quando = { lido: -1, em: 0 };
  let esperaDesde = 0;
  let W = 0;
  let teto = op.maxW ?? 1080;
  let custo = 0;
  let caros = 0;
  let aquecida = -1;
  let morto = false;
  let pedido = 0;

  const muda = (e: EstadoVideo) => {
    if (e === estado) return;
    estado = e;
    op.aoMudar();
  };
  const dura = () => (m ? roteiro(m).dura : 0);

  function mede() {
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(limita(tela.clientWidth * dpr, 160, teto) / 16) * 16;
    if (w === W) return;
    W = w;
    tela.width = W;
    tela.height = Math.round((W * ALT) / LARG);
  }
  function desenha() {
    if (!g || !m || !acervo || morto) return;
    mede();
    pinta(g, m, acervo, t, { W: tela.width, H: tela.height, calma: op.calma });
  }

  /** Prepara os desenhos da próxima cena enquanto a atual está calma, para o corte não engasgar. */
  function aquece() {
    if (!m || !acervo || op.calma) return;
    const r = roteiro(m);
    let i = 0;
    while (i < r.cenas.length - 1 && t >= r.cenas[i + 1].de) i++;
    const c = r.cenas[i];
    if (i + 1 >= r.cenas.length || aquecida === i + 1 || t < c.de + 0.9 || t > r.cenas[i + 1].de - 0.8) return;
    aquecida = i + 1;
    // Um desenho de rascunho no próprio canvas, logo coberto pelo quadro certo antes de a tela atualizar.
    if (g) pinta(g, m, acervo, r.cenas[i + 1].de + 0.3, { W: tela.width, H: tela.height });
  }

  function anda(agora: number) {
    quadro = 0;
    if (estado !== "tocando" && estado !== "esperando") return;
    const dt = Math.min(0.1, Math.max(0, (agora - antes) / 1000));
    antes = agora;
    if (som && !solo) {
      const e = som.estado();
      const s = som.tempo();
      if (e === "erro") {
        solo = true;
        semSom = true;
        op.aoMudar();
      } else if (e === "fim") solo = true;
      else if (e === "tocando") {
        if (s !== quando.lido) quando = { lido: s, em: agora };
        const parado = (agora - quando.em) / 1000;
        // O relógio do som anda aos pulinhos em alguns aparelhos: entre um e outro, completa com o da tela.
        const certo = quando.lido + Math.min(parado, 0.3);
        if (parado > 0.6) muda("esperando");
        else {
          muda("tocando");
          const falta = certo - t;
          t = Math.abs(falta) > 0.25 ? certo : t + dt * (1 + limita(falta * 4, -0.6, 0.6));
          esperaDesde = 0;
        }
      } else if (agora - pedido < 700 || e === "carregando") {
        muda("esperando");
        esperaDesde ||= agora;
        // Internet ruim: melhor o vídeo mudo do que nada.
        if (agora - esperaDesde > 9000) {
          solo = true;
          semSom = true;
          som.pausar();
          op.aoMudar();
        }
      } else {
        // Pausado por fora (fone, ligação, player do YouTube).
        muda("parado");
        largaSom?.();
        return;
      }
    } else {
      muda("tocando");
      t += dt;
    }
    if (som?.volume && !solo) som.volume(limita((dura() - t) / 1.4));
    if (t >= dura() - 0.001) {
      t = dura();
      desenha();
      op.aoAndar(t);
      som?.pausar();
      largaSom?.();
      muda("fim");
      return;
    }
    const a = performance.now();
    aquece();
    const b = performance.now();
    desenha();
    const gasto = performance.now() - b;
    // Aparelho mais simples: menos pixels, mesma fluidez.
    if (b - a < 1) {
      custo = custo * 0.9 + gasto * 0.1;
      caros = custo > 15 ? caros + 1 : 0;
      if (caros > 24 && W > 480) {
        teto = Math.max(480, Math.round(W * 0.75));
        caros = custo = 0;
      }
    }
    op.aoAndar(t);
    segue();
  }
  const segue = () => {
    if (!quadro && !morto) quadro = requestAnimationFrame(anda);
  };

  return {
    /** Troca o que toca. Mantém o segundo atual quando ainda existe. */
    poe(nova: Montagem, a: Acervo) {
      if (acervo && acervo !== a) acervo.cofre?.esvazia();
      m = nova;
      acervo = a;
      aquecida = -1;
      t = Math.min(t, dura());
      if (estado === "parado" || estado === "fim") desenha();
    },
    poeSom(novo: Tocador | null) {
      som = novo;
      semSom = false;
      solo = !novo;
      novo?.irPara(t);
    },
    /** Chame dentro do toque da pessoa. `false`: o aparelho não deixou o som começar. */
    async tocar(): Promise<boolean> {
      if (!m) return false;
      if (estado === "fim" || t >= dura() - 0.05) {
        t = 0;
        solo = !som;
        som?.irPara(0);
      }
      antes = pedido = performance.now();
      quando = { lido: -1, em: antes };
      esperaDesde = 0;
      largaSom?.();
      if (som && !semSom) {
        const trecho = som.duracao();
        solo = trecho > 0 && t >= trecho - 0.05;
        if (!solo) {
          largaSom = tomarSom(() => this.pausar());
          som.volume?.(1);
          const p = som.tocar();
          muda("esperando");
          segue();
          const ok = await p.catch(() => false);
          if (!ok && !morto && som.estado() !== "erro") {
            muda("parado");
            largaSom?.();
            return false;
          }
          return true;
        }
      }
      muda("tocando");
      segue();
      return true;
    },
    pausar() {
      if (estado !== "tocando" && estado !== "esperando") return;
      muda("parado");
      som?.pausar();
      largaSom?.();
    },
    irPara(s: number) {
      t = limita(s, 0, dura());
      const trecho = som?.duracao() ?? 0;
      solo = !som || semSom || (trecho > 0 && t >= trecho - 0.05);
      if (solo) som?.pausar();
      else som?.irPara(t);
      quando = { lido: -1, em: performance.now() };
      if (estado === "fim") muda("parado");
      desenha();
      op.aoAndar(t);
    },
    capa() {
      if (!m) return;
      t = quadroDeCapa(m);
      desenha();
    },
    redesenha: () => {
      if (estado === "parado" || estado === "fim") desenha();
    },
    mudo: (liga?: boolean) => som?.mudo(liga) ?? false,
    tempo: () => t,
    dura,
    estado: () => estado,
    semSom: () => semSom,
    largura: () => W,
    destruir() {
      morto = true;
      cancelAnimationFrame(quadro);
      largaSom?.();
      som?.pausar();
      acervo?.cofre?.esvazia();
      tela.width = tela.height = 0;
    },
  };
}
