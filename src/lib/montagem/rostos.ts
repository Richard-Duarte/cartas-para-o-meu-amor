/**
 * Acha os rostos na hora em que a foto é escolhida, neste aparelho, para nenhum corte passar por cima deles.
 * Método e classificador: pico, de Nenad Markus (MIT; licença em public/montagem/LICENCAS.txt).
 */
type Classifica = (l: number, c: number, s: number, px: Uint8Array, larg: number) => number;
let pronto: Promise<Classifica> | undefined;

async function abre(): Promise<Classifica> {
  const r = await fetch("/montagem/rostos.bin");
  if (!r.ok) throw new Error("sem classificador");
  const v = new DataView(await r.arrayBuffer());
  const fundo = v.getInt32(8, true);
  const arvores = v.getInt32(12, true);
  const folhas = 2 ** fundo;
  const nos = new Int8Array(arvores * 4 * folhas);
  const votos = new Float32Array(arvores * folhas);
  const corte = new Float32Array(arvores);
  let p = 16;
  for (let t = 0; t < arvores; t++) {
    for (let i = 4; i < 4 * folhas; i++) nos[t * 4 * folhas + i] = v.getInt8(p++);
    for (let i = 0; i < folhas; i++, p += 4) votos[t * folhas + i] = v.getFloat32(p, true);
    corte[t] = v.getFloat32(p, true);
    p += 4;
  }
  return (l0, c0, s, px, larg) => {
    const [l, c] = [l0 * 256, c0 * 256];
    let soma = 0;
    for (let t = 0, raiz = 0; t < arvores; t++, raiz += 4 * folhas) {
      let n = 1;
      for (let j = 0; j < fundo; j++) {
        const o = raiz + 4 * n;
        const a = px[((l + nos[o] * s) >> 8) * larg + ((c + nos[o + 1] * s) >> 8)];
        const b = px[((l + nos[o + 2] * s) >> 8) * larg + ((c + nos[o + 3] * s) >> 8)];
        n = 2 * n + (a <= b ? 1 : 0);
      }
      soma += votos[t * folhas + n - folhas];
      if (soma <= corte[t]) return -1;
    }
    return soma - corte[arvores - 1];
  };
}

/** Meio dos rostos da foto, de 0 a 1, ou `null` se nenhum foi achado com certeza. */
export async function acharFoco(url: string): Promise<[number, number] | null> {
  const classifica = await (pronto ??= abre().catch((e) => {
    pronto = undefined;
    throw e;
  }));
  const img = new Image();
  img.src = url;
  await img.decode();
  const k = 320 / Math.max(img.naturalWidth, img.naturalHeight);
  const [w, h] = [Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k)];
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) return null;
  g.drawImage(img, 0, 0, w, h);
  const cor = g.getImageData(0, 0, w, h).data;
  c.width = c.height = 0;
  const px = new Uint8Array(w * h);
  for (let i = 0; i < px.length; i++) px[i] = (cor[i * 4] * 2 + cor[i * 4 + 1] * 7 + cor[i * 4 + 2]) / 10;

  const achados: { x: number; y: number; s: number; q: number }[] = [];
  for (let s = 22; s <= Math.min(w, h); s *= 1.12) {
    const passo = Math.max(1, Math.floor(s * 0.1));
    const meio = Math.floor(s / 2 + 1);
    for (let y = meio; y <= h - meio; y += passo)
      for (let x = meio; x <= w - meio; x += passo) {
        const q = classifica(y, x, s, px, w);
        if (q > 0) achados.push({ x, y, s, q });
      }
  }
  // Vários acertos no mesmo lugar são um rosto; um acerto solto costuma ser engano.
  achados.sort((a, b) => b.q - a.q);
  const rostos: { x: number; y: number; s: number; q: number }[] = [];
  const usado = new Set<number>();
  achados.forEach((a, i) => {
    if (usado.has(i)) return;
    let [x, y, s, q, n] = [0, 0, 0, 0, 0];
    achados.forEach((b, j) => {
      if (j < i || usado.has(j) || Math.abs(a.x - b.x) > a.s * 0.4 || Math.abs(a.y - b.y) > a.s * 0.4) return;
      usado.add(j);
      x += b.x;
      y += b.y;
      s += b.s;
      q += b.q;
      n++;
    });
    rostos.push({ x: x / n, y: y / n, s: s / n, q });
  });
  const certos = rostos.filter((r) => r.q > 45);
  if (!certos.length) return null;
  // Rosto pequeno lá no fundo não manda no enquadramento.
  const maior = Math.max(...certos.map((r) => r.s));
  const donos = certos.filter((r) => r.s > maior * 0.45);
  const borda = (f: (r: (typeof donos)[number]) => number) => [Math.min(...donos.map((r) => f(r) - r.s / 2)), Math.max(...donos.map((r) => f(r) + r.s / 2))];
  const [x0, x1] = borda((r) => r.x);
  const [y0, y1] = borda((r) => r.y);
  const redondo = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 100) / 100;
  return [redondo((x0 + x1) / 2 / w), redondo((y0 + y1) / 2 / h)];
}
