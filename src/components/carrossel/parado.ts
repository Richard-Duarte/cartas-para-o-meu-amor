import type { Carrossel } from "@/lib/pages";
import { abreFoto, desenhaCarrossel, type Foto } from "./desenho";
import { getLayout } from "./layouts";

/** O carrossel parado na primeira foto, para a folha impressa, a imagem baixada e os efeitos de abertura. */
export async function pintaCarrossel(canvas: HTMLCanvasElement, c: Carrossel) {
  const g = canvas.getContext("2d");
  const n = c.fotos.length;
  if (!g || !n) return;
  const v = getLayout(c.layout).vizinhas;
  const fotos: Foto[] = Array.from({ length: n }, () => null);
  await Promise.all(c.fotos.map(async (f, i) => (i <= v || i >= n - v) && (fotos[i] = await abreFoto(f.id).catch(() => null))));
  desenhaCarrossel(g, canvas.width, canvas.height, fotos, getLayout(c.layout).id, 0);
}
