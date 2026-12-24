/** Frente do envelope: "Para <nome>" em destaque e "De <nome>" menor. */
export function paintEnvelopeNames(canvas: HTMLCanvasElement, toName: string, fromName: string, ink?: { nome: string; menor: string }) {
  const g = canvas.getContext("2d");
  if (!g) return;
  const W = canvas.width;
  const H = canvas.height;
  g.clearRect(0, 0, W, H);
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const fit = (text: string, font: (px: number) => string, start: number, max: number) => {
    let px = start;
    g.font = font(px);
    while (px > 12 && g.measureText(text).width > max) g.font = font(--px);
    return px;
  };
  const to = `Para: ${toName}`.slice(0, 40);
  g.fillStyle = ink?.nome ?? "#7a2e40";
  const big = fit(to, (px) => `italic 600 ${px}px "Fraunces", "Cormorant Garamond", serif`, Math.round(H * 0.5), W * 0.94);
  g.fillText(to, W / 2, H * 0.45);
  if (fromName) {
    const from = `De: ${fromName}`.slice(0, 44);
    g.fillStyle = ink?.menor ?? "rgba(90,62,50,0.85)";
    fit(from, (px) => `500 ${px}px "Fraunces", serif`, Math.round(big * 0.56), W * 0.9);
    g.fillText(from, W / 2, H * 0.79);
  }
}

/**
 * Resolve quando a tela assentou: rola o palco do envelope para a vista (abaixo do
 * cabeçalho), espera fontes, layout estável e o palco visível. Máx. ~4s.
 */
export function whenStageSettled(stage: HTMLElement | null): Promise<void> {
  if (!stage) return Promise.resolve();
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const run = async () => {
    const header = document.querySelector<HTMLElement>(".site-header");
    const headerH = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
    const r = stage.getBoundingClientRect();
    const target = r.top + window.scrollY - headerH - 12;
    window.scrollTo({ top: Math.max(0, Math.min(target, window.scrollY + r.top)), behavior: "auto" });
    try {
      await Promise.race([document.fonts.ready, wait(2000)]);
    } catch {
      /* segue */
    }
    // layout estável: mesma posição/tamanho em quadros seguidos
    let prev = "";
    for (let i = 0; i < 30; i++) {
      await frame();
      const b = stage.getBoundingClientRect();
      const key = `${Math.round(b.top)}:${Math.round(b.height)}:${Math.round(b.width)}`;
      if (key === prev && b.height > 0) break;
      prev = key;
      await wait(40);
    }
    await new Promise<void>((resolve) => {
      if (typeof IntersectionObserver === "undefined") return resolve();
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.intersectionRatio >= 0.75)) {
            io.disconnect();
            resolve();
          }
        },
        { threshold: [0, 0.75, 1] },
      );
      io.observe(stage);
    });
  };
  return Promise.race([run(), wait(4000)]);
}
