import { baixarArquivo } from "./compartilhar";
import { drawItem, drawPaper, loadPaper, measureSheet, sheetReady } from "./letter-measure";

function slug(value: string) {
  const s = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
  return s || "carta";
}

/**
 * A carta em imagem. As folhas são desenhadas palavra por palavra a partir da tela (o mesmo desenho
 * que sai do envelope), então as linhas quebram no mesmo lugar em qualquer navegador.
 */
export async function downloadLetterPng(root: HTMLElement, toName: string) {
  const folhas = [...root.querySelectorAll<HTMLElement>("[data-letter-page]")];
  if (!folhas.length) throw new Error("Não foi possível desenhar a carta");
  // O iPhone não desenha telas com mais de 16 milhões de pontos.
  const larg = Math.min(1440, Math.floor(Math.sqrt(15.5e6 / (folhas.length * 1.52 + 0.34))));
  const u = larg / 100;
  const data = root.querySelector(".letter-data")?.textContent?.trim();
  const nome = root.querySelector(".letter-assina em")?.textContent?.trim();
  // A data em cima e a despedida embaixo, como na tela, com uma margem em volta das folhas.
  const gap = 5 * u;
  const topo = data ? 13 * u : gap;
  const pe = nome ? 19 * u : gap;
  const medidas = [];
  for (const f of folhas) {
    await sheetReady(f);
    const s = measureSheet(f);
    medidas.push({ s, h: Math.round((larg * s.h) / s.w), papel: await loadPaper(s.paperSrc) });
  }
  const tela = document.createElement("canvas");
  tela.width = Math.round(larg + gap * 2);
  tela.height = Math.round(topo + medidas.reduce((n, m) => n + m.h, 0) + gap * (medidas.length - 1) + pe);
  const g = tela.getContext("2d");
  if (!g) throw new Error("Não foi possível desenhar a carta");
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#f6ede4";
  g.fillRect(0, 0, tela.width, tela.height);
  g.fillStyle = "#1a1410";
  g.textBaseline = "middle";
  if (data) {
    g.font = `italic 400 ${3.4 * u}px Figtree, sans-serif`;
    g.fillText(data, gap, topo / 2 + 0.8 * u);
  }
  if (nome) {
    g.textAlign = "center";
    g.font = `400 ${3.6 * u}px Fraunces, Georgia, serif`;
    g.fillText("Com todo o carinho,", tela.width / 2, tela.height - pe + 6.6 * u);
    g.font = `italic 400 ${5.4 * u}px Fraunces, Georgia, serif`;
    g.fillText(nome, tela.width / 2, tela.height - pe + 12.6 * u);
  }
  let y = topo;
  for (const { s, h, papel } of medidas) {
    g.save();
    g.translate(gap, y);
    g.shadowColor = "rgb(60 24 34 / 0.22)";
    g.shadowBlur = 2.4 * u;
    g.shadowOffsetY = 0.8 * u;
    g.fillStyle = "#fbf6f0";
    g.fillRect(0, 0, larg, h);
    g.shadowColor = "transparent";
    g.beginPath();
    g.rect(0, 0, larg, h);
    g.clip();
    drawPaper(g, papel, larg, h);
    g.scale(larg / s.w, larg / s.w);
    for (const it of s.items) drawItem(g, it);
    g.restore();
    y += h + gap;
  }
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, "image/png"));
  if (!blob) throw new Error("Não foi possível desenhar a carta");
  baixarArquivo(blob, `carta-para-${slug(toName)}.png`);
}
