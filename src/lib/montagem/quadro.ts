/**
 * O que os estilos usam para desenhar: o quadro do segundo `t`, as fotos abertas e o cofre de desenhos
 * prontos (papel, moldura, foto tratada), para cada quadro ser só colagem.
 */
import type { Montagem } from "../midia";
import type { Jeito, Roteiro } from "./roteiro";
import type { Trilha } from "../trilhas";
import type { Fonte } from "./letras";

export type Tela = HTMLCanvasElement | OffscreenCanvas;
/** O contexto do OffscreenCanvas tem tudo o que a montagem usa. */
export type Pincel = CanvasRenderingContext2D;
export type Imagem = CanvasImageSource & { width: number; height: number };

export type Foto = {
  id: string;
  w: number;
  h: number;
  /** Foto inteira. Pode faltar por um instante (gravação solta as que já passaram): vale a miniatura. */
  img: Imagem | null;
  mini: Imagem;
  foco: [number, number];
  legenda: string;
};
export type Acervo = { fotos: Foto[]; cofre: Cofre | null };

export type Quadro = {
  g: Pincel;
  t: number;
  /** Pixels por unidade. */
  k: number;
  m: Montagem;
  r: Roteiro;
  fotos: Foto[];
  cofre: Cofre;
};

export type Estilo = Jeito & {
  id: string;
  nome: string;
  frase: string;
  /** Clima de trilha que combina, para a sugestão. */
  clima: Trilha["estilo"];
  fontes: Fonte[];
  /** Segundo do quadro que serve de capa. */
  capa?: (r: Roteiro) => number;
  pinta: (q: Quadro) => void;
};

export function novaTela(w: number, h: number): Tela {
  const [l, a] = [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
  if (typeof document === "undefined") return new OffscreenCanvas(l, a);
  const c = document.createElement("canvas");
  c.width = l;
  c.height = a;
  return c;
}
export function pincel(c: Tela): Pincel {
  const g = c.getContext("2d") as Pincel | null;
  if (!g) throw new Error("sem memória para desenhar");
  g.imageSmoothingQuality = "high";
  return g;
}

/** Desenhos prontos na escala da tela, com limite de memória: sai o que ficou mais tempo sem uso. */
export class Cofre {
  private guardados = new Map<string, Tela>();
  private contas = new Map<string, unknown>();
  private pixels = 0;
  private rasc: Tela[] = [];

  constructor(
    readonly k: number,
    private limite = 26e6,
  ) {}

  tela(chave: string, w: number, h: number, faz: (g: Pincel, w: number, h: number) => void, escala = 1): Tela {
    const ja = this.guardados.get(chave);
    if (ja) {
      this.guardados.delete(chave);
      this.guardados.set(chave, ja);
      return ja;
    }
    const c = novaTela(Math.ceil(w * this.k * escala), Math.ceil(h * this.k * escala));
    const g = pincel(c);
    g.scale(c.width / w, c.height / h);
    faz(g, w, h);
    this.guardados.set(chave, c);
    this.pixels += c.width * c.height;
    return c;
  }

  conta<T>(chave: string, faz: () => T): T {
    if (!this.contas.has(chave)) this.contas.set(chave, faz());
    return this.contas.get(chave) as T;
  }

  /** Folha de rascunho limpa (não vale de um quadro para o outro). */
  rascunho(w: number, h: number, n = 0): { c: Tela; g: Pincel } {
    const [l, a] = [Math.ceil(w * this.k), Math.ceil(h * this.k)];
    let c = this.rasc[n];
    if (!c || c.width < l || c.height < a) this.rasc[n] = c = novaTela(Math.max(l, c?.width ?? 0), Math.max(a, c?.height ?? 0));
    const g = pincel(c);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.clearRect(0, 0, c.width, c.height);
    g.scale(this.k, this.k);
    return { c, g };
  }

  /** Entre um quadro e outro, nunca no meio: o que o quadro usa não some da mão. */
  arruma() {
    for (const [chave, c] of this.guardados) {
      if (this.pixels <= this.limite) return;
      this.pixels -= c.width * c.height;
      this.guardados.delete(chave);
      c.width = c.height = 0;
    }
  }

  esvazia() {
    for (const c of [...this.guardados.values(), ...this.rasc.filter(Boolean)]) c.width = c.height = 0;
    this.guardados.clear();
    this.contas.clear();
    this.rasc = [];
    this.pixels = 0;
  }
}

/** Desenha dentro de um `save`/`restore`. */
export function solto(g: Pincel, faz: () => void) {
  g.save();
  faz();
  g.restore();
}

export function cantos(g: Pincel, x: number, y: number, w: number, h: number, r: number) {
  const q = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + q, y);
  g.arcTo(x + w, y, x + w, y + h, q);
  g.arcTo(x + w, y + h, x, y + h, q);
  g.arcTo(x, y + h, x, y, q);
  g.arcTo(x, y, x + w, y, q);
  g.closePath();
}

/**
 * Embaça sem ler os pixels: média de cópias deslocadas, igual em todo navegador. `vazado` = desenho com
 * partes transparentes, que também se esfumam.
 */
export function embaca(c: Tela, raio: number, voltas = 2, vazado = false) {
  const g = pincel(c);
  const outra = novaTela(c.width, c.height);
  const o = pincel(outra);
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let v = 0; v < voltas * 2; v++) {
    o.globalCompositeOperation = "copy";
    o.globalAlpha = 1;
    o.drawImage(c, 0, 0);
    if (vazado) {
      g.clearRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = 1 / (raio * 2 + 1);
      for (let i = -raio; i <= raio; i++) g.drawImage(outra, v % 2 ? 0 : i, v % 2 ? i : 0);
      continue;
    }
    let n = 0;
    for (let i = -raio; i <= raio; i++) {
      g.globalAlpha = 1 / ++n;
      const [x, y] = v % 2 ? [0, i] : [i, 0];
      // A borda se repete para não escurecer nem ficar transparente.
      g.drawImage(outra, x, y);
      if (x > 0) g.drawImage(outra, 0, 0, 1, c.height, 0, 0, x, c.height);
      if (x < 0) g.drawImage(outra, c.width - 1, 0, 1, c.height, c.width + x, 0, -x, c.height);
      if (y > 0) g.drawImage(outra, 0, 0, c.width, 1, 0, 0, c.width, y);
      if (y < 0) g.drawImage(outra, 0, c.height - 1, c.width, 1, 0, c.height + y, c.width, -y);
    }
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  outra.width = outra.height = 0;
}

/**
 * Sombra macia de uma forma, sozinha (a forma não aparece). `borda` é a sobra em volta: desenhe em
 * `x - borda, y - borda`.
 */
export function sombra(q: Quadro, chave: string, w: number, h: number, macio: number, cor: string, forma?: (g: Pincel) => void) {
  const borda = macio * 1.6;
  const c = q.cofre.tela(`sombra:${chave}:${Math.round(w)}x${Math.round(h)}:${macio}`, w + borda * 2, h + borda * 2, (g) => {
    const longe = 6000;
    // Sombra ignora a escala do desenho: vai em pixels.
    g.shadowColor = cor;
    g.shadowBlur = macio * q.k;
    g.shadowOffsetX = longe * q.k;
    g.fillStyle = "#000";
    g.translate(borda - longe, borda);
    if (forma) forma(g);
    else g.fillRect(0, 0, w, h);
  });
  return { c, borda };
}
export function poeSombra(q: Quadro, chave: string, x: number, y: number, w: number, h: number, macio: number, cor: string, forma?: (g: Pincel) => void) {
  const { c, borda } = sombra(q, chave, w, h, macio, cor, forma);
  q.g.drawImage(c, x - borda, y - borda, w + borda * 2, h + borda * 2);
}
