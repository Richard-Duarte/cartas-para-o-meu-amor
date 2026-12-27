/**
 * O recado de voz na folha: uma tira de papel presa por um lacre de cera, com a onda da voz e a duração.
 * A lista de peças daqui é desenhada pelo player (SVG) e pelo canvas parado (envelope 3D, imagem baixada e
 * impressão): os dois saem iguais. Medidas em centésimos da altura da caixa.
 */
export type Pintura = string | { de: [number, number]; ate?: [number, number]; raio?: number; cores: [number, string][] };
export type Peca = { d: string; cor: Pintura; alfa?: number; /** Largura do traço; sem isso a peça é cheia. */ traco?: number; /** Anda e aumenta (letras). */ x?: number; y?: number; k?: number };

/** Tinta da parte já ouvida e o rosa do lacre. */
export const TINTA = "#b62f51";
export const LAPIS = "#988176";
const TEXTO = "#5a463e";
const CREME = "#fff5ec";
export const SELO = { x: 48, y: 48.5, r: 45 };
/** Menor proporção (largura ÷ altura) em que a tira cabe; caixa mais alta que isso deixa sobra em volta. */
const RAZAO_MINIMA = 2.6;
const TIRA = { x: 42, y: 13, base: 86, canto: 13 };
const MEIO = (TIRA.y + TIRA.base) / 2;
const LETRA = 34;

/** Algarismos da Figtree (OFL) em contorno: a duração sai certa antes mesmo de a fonte chegar. */
const ALGARISMOS: Record<string, [largura: number, d: string]> = {
  "0": [645, "M322 12Q240 12 176 -34Q112 -81 76 -162Q39 -244 39 -350Q39 -456 76 -538Q112 -619 176 -666Q239 -712 322 -712Q405 -712 469 -666Q533 -619 570 -538Q606 -456 606 -350Q606 -244 570 -162Q533 -81 470 -34Q406 12 322 12ZM323 -93Q372 -93 410 -126Q449 -159 470 -217Q492 -275 492 -350Q492 -425 470 -484Q449 -542 410 -575Q372 -608 322 -608Q272 -608 234 -575Q196 -542 174 -484Q153 -426 153 -350Q153 -275 174 -217Q196 -159 234 -126Q273 -93 323 -93Z"],
  "1": [419, "M204 0V-552Q168 -525 130 -509Q91 -493 52 -495V-600Q75 -599 104 -614Q134 -628 164 -652Q193 -676 215 -700H316V0Z"],
  "2": [571, "M54 0V-89Q54 -120 70 -154Q86 -187 116 -221Q145 -255 185 -285L307 -373Q330 -389 350 -410Q369 -431 381 -454Q393 -478 393 -501Q393 -530 378 -554Q364 -578 338 -592Q311 -606 273 -606Q239 -606 212 -592Q186 -579 169 -557Q152 -535 145 -509L26 -531Q36 -579 68 -620Q101 -662 152 -687Q204 -712 270 -712Q344 -712 398 -685Q453 -658 482 -610Q512 -563 512 -502Q512 -440 478 -390Q445 -341 385 -296L273 -213Q240 -189 219 -162Q198 -134 190 -103H521V0Z"],
  "3": [551, "M276 12Q219 12 172 -5Q125 -22 93 -53Q61 -84 47 -123L151 -162Q159 -148 173 -131Q187 -114 210 -102Q233 -89 269 -89Q326 -89 360 -122Q393 -154 393 -204Q393 -240 374 -266Q356 -292 318 -306Q279 -320 221 -320H189V-416H221Q298 -416 338 -442Q378 -468 378 -515Q378 -542 364 -564Q351 -585 326 -598Q301 -611 267 -611Q245 -611 224 -604Q203 -597 185 -582Q167 -567 155 -543L54 -580Q69 -622 102 -652Q135 -681 179 -696Q223 -712 271 -712Q335 -712 386 -688Q436 -664 466 -622Q495 -579 495 -524Q495 -470 464 -432Q434 -393 383 -370Q441 -343 476 -298Q510 -254 510 -192Q510 -129 478 -83Q445 -37 392 -12Q339 12 276 12Z"],
  "4": [628, "M357 0V-150H33V-242L346 -700H468V-251H598V-150H468V0ZM156 -251H357V-546Z"],
  "5": [578, "M292 12Q246 12 198 -2Q151 -17 111 -46Q71 -76 50 -121L153 -159Q179 -122 214 -106Q249 -89 286 -89Q345 -89 382 -124Q419 -160 419 -219Q419 -276 383 -313Q347 -350 289 -350Q255 -350 226 -335Q196 -320 180 -299L75 -322L114 -700H501V-595H214L194 -405Q221 -421 254 -430Q288 -440 325 -440Q385 -440 433 -412Q481 -384 509 -336Q537 -287 537 -224Q537 -154 506 -101Q474 -48 419 -18Q364 12 292 12Z"],
  "6": [574, "M298 12Q227 12 178 -14Q128 -41 98 -86Q68 -132 54 -192Q40 -253 40 -322Q40 -406 58 -477Q75 -548 110 -601Q145 -654 198 -683Q250 -712 320 -712Q374 -712 426 -696Q479 -679 520 -650L460 -566Q429 -588 392 -599Q356 -610 325 -610Q238 -610 190 -535Q143 -460 147 -302L123 -320Q146 -377 196 -412Q246 -446 315 -446Q382 -446 434 -416Q486 -385 515 -332Q544 -280 544 -213Q544 -148 514 -97Q483 -46 428 -17Q372 12 298 12ZM299 -87Q336 -87 366 -104Q395 -121 412 -150Q429 -180 429 -218Q429 -256 412 -286Q395 -316 366 -332Q336 -349 299 -349Q261 -349 232 -332Q202 -316 185 -286Q168 -256 168 -218Q168 -180 185 -150Q202 -121 232 -104Q261 -87 299 -87Z"],
  "7": [548, "M89 0 390 -594H36V-700H518V-611L217 0Z"],
  "8": [613, "M306 12Q225 12 167 -12Q109 -37 78 -80Q47 -124 47 -182Q47 -245 80 -292Q112 -339 171 -365Q124 -388 98 -428Q71 -469 71 -522Q71 -578 100 -621Q128 -664 181 -688Q234 -712 306 -712Q378 -712 431 -688Q484 -664 513 -621Q542 -578 542 -522Q542 -469 516 -428Q489 -388 441 -365Q500 -340 533 -292Q566 -244 566 -182Q566 -124 534 -80Q503 -37 445 -12Q387 12 306 12ZM306 -86Q368 -86 408 -117Q448 -148 448 -196Q448 -247 408 -279Q368 -311 306 -311Q265 -311 233 -296Q201 -282 183 -256Q165 -230 165 -196Q165 -164 184 -139Q202 -114 234 -100Q265 -86 306 -86ZM306 -408Q359 -408 394 -436Q428 -465 428 -509Q428 -557 394 -587Q359 -617 306 -617Q253 -617 219 -587Q185 -557 185 -509Q185 -465 219 -436Q253 -408 306 -408Z"],
  "9": [574, "M276 -712Q348 -712 397 -686Q446 -659 476 -613Q507 -567 520 -507Q534 -447 534 -378Q534 -294 516 -222Q499 -151 464 -98Q430 -46 378 -17Q325 12 254 12Q200 12 148 -4Q96 -20 54 -50L114 -134Q145 -112 182 -101Q218 -90 249 -90Q336 -90 384 -165Q432 -240 428 -398L452 -380Q428 -323 378 -288Q328 -254 259 -254Q192 -254 140 -284Q89 -315 60 -368Q30 -420 30 -486Q30 -552 60 -603Q91 -654 146 -683Q202 -712 276 -712ZM275 -612Q238 -612 208 -596Q179 -579 162 -550Q146 -520 146 -482Q146 -444 162 -414Q179 -384 208 -367Q238 -350 275 -350Q314 -350 344 -367Q373 -384 390 -414Q406 -444 406 -482Q406 -520 390 -550Q373 -579 344 -596Q314 -612 275 -612Z"],
  ":": [282, "M141 -360Q112 -360 91 -381Q70 -402 70 -431Q70 -460 91 -480Q112 -501 141 -501Q169 -501 190 -480Q211 -460 211 -431Q211 -402 190 -381Q169 -360 141 -360ZM142 2Q113 2 92 -19Q71 -40 71 -69Q71 -98 92 -118Q113 -139 142 -139Q171 -139 192 -118Q212 -98 212 -69Q212 -40 192 -19Q171 2 142 2Z"],
};
/** Cada algarismo ocupa a mesma casa: o relógio anda sem tremer. */
const casa = (c: string) => (c === ":" ? 282 : 612);

export const relogio = (s: number) => `${Math.floor(Math.round(s) / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

const n = (v: number) => Math.round(v * 100) / 100;

/** Contorno de cera: redondo, com a borda que escorreu um pouco. */
function cera({ x, y, r }: { x: number; y: number; r: number }) {
  const f = [1, 0.985, 1.022, 1.004, 0.978, 1.002, 1.026, 0.996, 0.98, 1.012, 1.02, 0.988, 0.99, 1.014];
  const p = f.map((k, i) => [x + Math.cos((i / f.length) * 2 * Math.PI) * r * k, y + Math.sin((i / f.length) * 2 * Math.PI) * r * k]);
  const em = (i: number) => p[(i + p.length) % p.length];
  return (
    p.reduce((d, b, i) => {
      const [a, c, e] = [em(i - 1), em(i + 1), em(i + 2)];
      return `${d}C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (e[0] - b[0]) / 6)} ${n(c[1] - (e[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`;
    }, `M${n(p[0][0])} ${n(p[0][1])}`) + "Z"
  );
}
const roda = (x: number, y: number, r: number) => `M${n(x - r)} ${n(y)}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;

/** A cera sem o sinal do meio (tocar, pausar, microfone…). */
export function pecasDoSelo({ x, y, r } = SELO): Peca[] {
  const dentro = r * 0.71;
  return [
    { d: cera({ x, y: y + r * 0.07, r }), cor: "#3c0e1a", alfa: 0.3 },
    { d: cera({ x, y, r }), cor: { de: [x - r * 0.3, y - r * 0.42], raio: r * 1.5, cores: [[0, "#dc5a79"], [0.5, TINTA], [1, "#8a1e3a"]] } },
    { d: roda(x, y, n(dentro)), cor: { de: [x, y - dentro], ate: [x, y + dentro], cores: [[0, "#96233f"], [1, "#b23052"]] } },
    { d: roda(x, y, n(dentro)), traco: r * 0.055, cor: { de: [x - dentro * 0.7, y - dentro * 0.7], ate: [x + dentro * 0.7, y + dentro * 0.7], cores: [[0, "rgba(94,12,34,0.8)"], [0.5, "rgba(94,12,34,0)"], [1, "rgba(255,206,217,0.65)"]] } },
  ];
}
export const SINAL = {
  cor: CREME,
  tocar: "M38 35.2Q38 30.6 42 32.8L64 45.6Q67.6 48.5 64 51.4L42 64.2Q38 66.4 38 61.8Z",
  deNovo: "M60.6 40.4A15 15 0 1 0 63 50.5M61.5 32.5V41.5H52.5",
  pausar: "M37 34.5a3.6 3.6 0 0 1 7.2 0v28a3.6 3.6 0 0 1-7.2 0ZM51.8 34.5a3.6 3.6 0 0 1 7.2 0v28a3.6 3.6 0 0 1-7.2 0Z",
};

export type Tira = {
  /** Largura do desenho quando a altura é 100. */
  W: number;
  fundo: Peca[];
  onda: { x0: number; x1: number; d: string; traco: number };
  /** Onde a duração termina, à direita. */
  fimDoTempo: number;
};

export function tira(picos: number[], razao: number): Tira {
  const W = Math.max(RAZAO_MINIMA, razao) * 100;
  const papel = contorno(W - 3, 0);
  const fimDoTempo = W - 25;
  const x0 = 107;
  const x1 = fimDoTempo - larguraDoTempo("0:00") - 17;
  return {
    W,
    fundo: [
      { d: contorno(W - 3, 0, 2.6), cor: "#3c1e14", alfa: 0.2 },
      { d: papel, cor: { de: [0, TIRA.y], ate: [0, TIRA.base], cores: [[0, "#fffcf7"], [1, "#fbf0e4"]] } },
      { d: papel, cor: "#8a5a46", alfa: 0.3, traco: 0.9 },
      { d: contorno(W - 3, 5.5), cor: "#c88f98", alfa: 0.75, traco: 1.1 },
    ],
    onda: onda(picos, x0, x1),
    fimDoTempo,
  };
}

/** Papel de etiqueta: cantos da direita recortados para dentro. `dentro` = distância da borda. */
function contorno(direita: number, dentro: number, desce = 0) {
  const { x, y, base, canto } = TIRA;
  const r = canto + dentro;
  const k = n(Math.sqrt(r * r - dentro * dentro));
  const cima = y + desce;
  const baixo = base + desce;
  return `M${x} ${n(cima + dentro)}H${n(direita - k)}A${r} ${r} 0 0 0 ${n(direita - dentro)} ${n(cima + k)}V${n(baixo - k)}A${r} ${r} 0 0 0 ${n(direita - k)} ${n(baixo - dentro)}H${x}Z`;
}

function onda(picos: number[], x0: number, x1: number) {
  // Tira curta: menos barras, cada uma com o maior pico das que juntou.
  const quantas = Math.max(8, Math.min(picos.length || 1, Math.floor((x1 - x0) / 5)));
  const passo = (x1 - x0) / quantas;
  const traco = n(Math.min(4.6, passo * 0.56));
  let d = "";
  for (let i = 0; i < quantas; i++) {
    const de = Math.floor((i * picos.length) / quantas);
    const p = Math.max(0, ...picos.slice(de, Math.max(de + 1, Math.floor(((i + 1) * picos.length) / quantas))));
    const h = Math.max(0.05, (Math.min(100, p) / 100) * 48 - traco);
    d += `M${n(x0 + (i + 0.5) * passo)} ${n(MEIO - h / 2)}V${n(MEIO + h / 2)}`;
  }
  return { x0, x1, d, traco };
}

const larguraDoTempo = (texto: string) => ([...texto].reduce((s, c) => s + casa(c), 0) * LETRA) / 1000;
export function pecasDoTempo(s: number, direita: number): Peca[] {
  const texto = relogio(s);
  let x = direita - larguraDoTempo(texto);
  return [...texto].map((c) => {
    const [largura, d] = ALGARISMOS[c];
    const peca = { d, cor: TEXTO, x: n(x + ((casa(c) - largura) * LETRA) / 2000), y: n(MEIO + LETRA * 0.35), k: LETRA / 1000 };
    x += (casa(c) * LETRA) / 1000;
    return peca;
  });
}
