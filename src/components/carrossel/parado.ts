import type { Carrossel } from "@/lib/pages";
import { urlDaMidia } from "@/lib/midia-local";

/** O carrossel parado, para a folha impressa, a imagem baixada e os efeitos de abertura. */
export async function pintaCarrossel(canvas: HTMLCanvasElement, c: Carrossel) {
  const g = canvas.getContext("2d");
  const primeira = c.fotos[0];
  if (!g || !primeira) return;
  const img = new Image();
  img.src = await urlDaMidia(primeira.id);
  await img.decode();
  const { width: W, height: H } = canvas;
  g.beginPath();
  g.roundRect(0, 0, W, H, W * 0.04);
  g.clip();
  const k = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  g.drawImage(img, (W - img.naturalWidth * k) / 2, (H - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
}
