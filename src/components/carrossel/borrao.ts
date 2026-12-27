/** A foto bem desfocada, para encher a sobra da janela. Reduzida e aumentada aos poucos: leve e igual em todo navegador. */
export function borrar(img: HTMLImageElement): HTMLCanvasElement {
  const a = img.naturalWidth / img.naturalHeight;
  let antes: CanvasImageSource = img;
  let tela = document.createElement("canvas");
  for (const lado of [160, 40, 12, 36, 108]) {
    tela = document.createElement("canvas");
    tela.width = Math.max(4, Math.round(a > 1 ? lado : lado * a));
    tela.height = Math.max(4, Math.round(a > 1 ? lado / a : lado));
    const g = tela.getContext("2d")!;
    g.imageSmoothingQuality = "high";
    g.drawImage(antes, 0, 0, tela.width, tela.height);
    antes = tela;
  }
  const g = tela.getContext("2d")!;
  g.fillStyle = "rgb(30 18 12 / 0.22)";
  g.fillRect(0, 0, tela.width, tela.height);
  return tela;
}
