import type { Som } from "@/lib/midia";
import { criarTocador, type Tocador } from "@/lib/som/tocador";

/**
 * O relógio do filme. Com música, segue a música (imagem e som não se separam, nem se a internet engasga);
 * sem ela, segue o relógio do aparelho. Entre uma leitura e outra anda sozinho, para o filme não tremer.
 */
export type Projetor = {
  tocar(): Promise<boolean>;
  pausar(): void;
  irPara(s: number): void;
  tempo(): number;
  tocando(): boolean;
  mudo(liga: boolean): void;
  destruir(): void;
};

export async function criarProjetor(som: Som | null, total: number, lugar?: HTMLElement): Promise<Projetor> {
  const tocador: Tocador | null = som ? await criarTocador({ ...som, repetir: true }, { lugar }).catch(() => null) : null;
  let anda = false;
  let base = 0;
  let desde = 0;
  const agora = () => performance.now() / 1000;
  const cru = () => (anda ? base + agora() - desde : base);
  const marca = (s: number) => {
    base = s;
    desde = agora();
  };
  function acerta() {
    if (!tocador || !anda) return cru();
    const e = tocador.estado();
    const t = cru();
    if (e === "carregando") {
      // A música parou para carregar: o filme espera.
      marca(t - Math.min(0.1, agora() - desde));
      return base;
    }
    if (e !== "tocando") return t;
    const d = tocador.duracao() || total;
    const s = tocador.tempo();
    const alvo = s + Math.round((t - s) / d) * d;
    const erro = alvo - t;
    marca(Math.abs(erro) > 0.3 ? alvo : t + erro * 0.04);
    return base;
  }
  return {
    async tocar() {
      const t = cru();
      const inicio = t >= total - 0.05 ? 0 : t;
      if (tocador) {
        const d = tocador.duracao() || total;
        tocador.irPara(inicio % d);
        const tocou = await tocador.tocar();
        // Sem som liberado o filme passa do mesmo jeito.
        marca(inicio);
        anda = true;
        return tocou;
      }
      marca(inicio);
      anda = true;
      return true;
    },
    pausar() {
      base = cru();
      anda = false;
      tocador?.pausar();
    },
    irPara(s) {
      marca(Math.max(0, Math.min(total - 0.05, s)));
      if (tocador && anda) tocador.irPara(base % (tocador.duracao() || total));
    },
    tempo: () => Math.min(total, acerta()),
    tocando: () => anda,
    mudo: (liga) => void tocador?.mudo(liga),
    destruir: () => {
      anda = false;
      tocador?.destruir();
    },
  };
}
