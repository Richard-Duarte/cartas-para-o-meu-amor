/** Abre as fotos da montagem no tamanho que o vídeo usa, uma de cada vez para não estourar a memória. */
import type { Montagem } from "../midia";
import { urlDaMidia } from "../midia-local";
import { FOCO_PADRAO } from "./fotos";
import type { Acervo, Foto } from "./quadro";

function reduz(img: HTMLImageElement, lado: number) {
  const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.naturalWidth * k));
  c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const g = c.getContext("2d");
  if (!g) throw new Error("sem memória para as fotos");
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

async function abre(id: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = await urlDaMidia(id);
  await img.decode();
  return img;
}

type Aberta = Pick<Foto, "img" | "mini" | "w" | "h">;
/** Fotos já abertas, para trocar de estilo ou de ordem sem abrir tudo de novo. */
export class Fotos {
  private abertas = new Map<string, Aberta>();
  constructor(private lado = 1200) {}

  /** Traz as que faltam. Foto que não abre vira um papel liso: o vídeo toca mesmo assim. */
  async traz(m: Pick<Montagem, "fotos">, aoAndar?: (prontas: number) => void, sinal?: AbortSignal): Promise<void> {
    let n = 0;
    for (const f of m.fotos) {
      if (sinal?.aborted) return;
      if (!this.abertas.has(f.id)) this.abertas.set(f.id, await this.uma(f.id, f.w, f.h));
      aoAndar?.(++n);
    }
  }
  private async uma(id: string, w: number, h: number): Promise<Aberta> {
    for (let vez = 0; vez < 2; vez++) {
      try {
        const img = await abre(id);
        return { img: reduz(img, this.lado), mini: reduz(img, 420), w: img.naturalWidth, h: img.naturalHeight };
      } catch {
        await new Promise((ok) => setTimeout(ok, 400));
      }
    }
    const c = document.createElement("canvas");
    c.width = 60;
    c.height = Math.round((60 * h) / w) || 60;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#d9c9bb";
      g.fillRect(0, 0, c.width, c.height);
    }
    return { img: null, mini: c, w, h };
  }

  /** O acervo desta montagem, só com as fotos que já abriram. */
  acervo(m: Pick<Montagem, "fotos">): Acervo | null {
    const fotos: Foto[] = [];
    for (const f of m.fotos) {
      const a = this.abertas.get(f.id);
      if (!a) return null;
      fotos.push({ ...a, id: f.id, foco: f.foco ?? FOCO_PADRAO, legenda: f.legenda ?? "" });
    }
    return { fotos, cofre: null };
  }

  solta() {
    for (const a of this.abertas.values()) for (const c of [a.img, a.mini]) if (c instanceof HTMLCanvasElement) c.width = c.height = 0;
    this.abertas.clear();
  }
}
