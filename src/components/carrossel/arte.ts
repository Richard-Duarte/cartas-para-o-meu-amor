/**
 * Desenhos do carrossel em SVG, feitos aqui: o mesmo endereço `data:` serve de fundo na tela e de imagem
 * no desenho parado, então os dois saem iguais.
 */
const svg = (w: number, h: number, dentro: string, x = 0, y = 0) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 8}" height="${h * 8}" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="none">${dentro}</svg>`,
  )}`;

/* ---------- coração ---------- */
const FORMA_CORACAO =
  "M50 90C47.6 90 44 87 38 82 17 65 3 49.5 3 29.5 3 14 14.5 3 29 3 37.8 3 45.6 7.4 50 14.6 54.4 7.4 62.2 3 71 3 85.5 3 97 14 97 29.5 97 49.5 83 65 62 82 56 87 52.4 90 50 90Z";
/** Recorte da foto (100 × 93). */
export const CORACAO = svg(100, 93, `<path d="${FORMA_CORACAO}"/>`);
/** Folha branca recortada um pouco maior, com a sombra dela (116 × 112, começa em -8, -7). */
export const CORACAO_PAPEL = svg(
  116,
  112,
  `<filter id="s" x="-20%" y="-20%" width="140%" height="150%"><feGaussianBlur stdDeviation="2.6"/></filter>
  <g stroke-linejoin="round"><path d="${FORMA_CORACAO}" transform="translate(0 3.4)" fill="#3a2114" stroke="#3a2114" stroke-width="4" opacity=".34" filter="url(#s)"/>
  <path d="${FORMA_CORACAO}" fill="#fffdf8" stroke="#fffdf8" stroke-width="6.4"/></g>`,
  -8,
  -7,
);
/** Coraçãozinho rabiscado a caneta na borda da polaroide. */
export const RABISCO = svg(
  20,
  18,
  `<path d="M10.3 15.6C6.4 12.6 2.6 9.6 2.7 6.1 2.8 3.4 6.2 1.9 8.4 3.9c1 .9 1.5 1.9 1.7 3 .4-1.8 1.7-4 4-4.2 2.6-.2 4 2.2 3.2 4.7-.9 2.9-3.8 5.6-7.4 8.4" fill="none" stroke="#cf4767" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`,
);

/* ---------- medalhão ---------- */
const OURO = `<linearGradient id="o" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c4"/><stop offset=".22" stop-color="#e2b75c"/><stop offset=".42" stop-color="#a8752a"/><stop offset=".56" stop-color="#f6dd97"/><stop offset=".78" stop-color="#c08f3a"/><stop offset="1" stop-color="#8a5c1d"/></linearGradient>`;
/** Aro do medalhão por cima da foto (100 × 100; a foto aparece no círculo de raio 41,5). */
export const ARO = svg(
  100,
  100,
  `${OURO}<radialGradient id="v" cx=".34" cy=".2" r=".62"><stop offset="0" stop-color="#fff" stop-opacity=".34"/><stop offset=".5" stop-color="#fff" stop-opacity=".05"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <circle cx="50" cy="50" r="41.6" fill="url(#v)"/>
  <path fill="url(#o)" fill-rule="evenodd" d="M50 .4a49.6 49.6 0 1 0 0 99.2 49.6 49.6 0 0 0 0-99.2Zm0 8a41.6 41.6 0 1 1 0 83.2 41.6 41.6 0 0 1 0-83.2Z"/>
  <g fill="none"><circle cx="50" cy="50" r="49" stroke="#7a4f17" stroke-width=".9" opacity=".7"/><circle cx="50" cy="50" r="47.9" stroke="#fff3cf" stroke-width=".7" opacity=".85"/>
  <circle cx="50" cy="50" r="45.2" stroke="#6e4512" stroke-width="2.7" stroke-linecap="round" stroke-dasharray="0 3.55" opacity=".5"/><circle cx="49.8" cy="49.7" r="45.2" stroke="#ffeebb" stroke-width="2.1" stroke-linecap="round" stroke-dasharray="0 3.55"/>
  <circle cx="50" cy="50" r="42.2" stroke="#6e4512" stroke-width="1" opacity=".75"/><circle cx="50" cy="50" r="43" stroke="#fff0c2" stroke-width=".5"/></g>`,
);
/** Lado do medalhão no instante em que ele está de perfil. */
export const ARO_PERFIL = svg(4, 100, `${OURO}<rect width="4" height="100" rx="2" fill="url(#o)"/>`);
/** Correntinha e argola (76 × 34 no desenho do medalhão). */
export const CORRENTE = svg(
  76,
  34,
  `${OURO}<g fill="none" stroke-linecap="round"><g stroke="#3a2114" opacity=".2" stroke-width="1.5" transform="translate(.3 .9)"><path d="M1 .6C10 14 24 25 37 27.6M75 .6C66 14 52 25 39 27.6"/></g>
  <g stroke="#a87a31" stroke-width="1.5" stroke-dasharray="1.7 1.75"><path d="M1 .6C10 14 24 25 37 27.6"/><path d="M75 .6C66 14 52 25 39 27.6"/></g>
  <g stroke="#f6dc98" stroke-width=".8" stroke-dasharray="1.7 1.75"><path d="M1 .6C10 14 24 25 37 27.6"/><path d="M75 .6C66 14 52 25 39 27.6"/></g>
  <circle cx="38" cy="29.4" r="3" stroke="#7a4f17" stroke-width="2.1"/><circle cx="38" cy="29.4" r="3" stroke="url(#o)" stroke-width="1.6"/></g>`,
);

/* ---------- varal ---------- */
export const PREGADOR = svg(
  10,
  26,
  `<linearGradient id="m" x1="0" x2="1"><stop offset="0" stop-color="#c8935a"/><stop offset=".3" stop-color="#eac592"/><stop offset=".7" stop-color="#dcae74"/><stop offset="1" stop-color="#a87340"/></linearGradient>
  <path d="M1.4 24.4 1 3.2C1 1.6 1.9.8 3.1.8h3.8C8.1.8 9 1.6 9 3.2l-.4 21.2c0 .7-.5 1-1 1H2.4c-.5 0-1-.3-1-1Z" fill="url(#m)"/><path d="M5 1v24.2" stroke="#7d5128" stroke-width=".7" opacity=".7"/>
  <rect x=".2" y="8.8" width="9.6" height="2.7" rx="1.3" fill="#c9c4bb"/><path d="M.8 9.6h8.4" stroke="#fff" stroke-width=".6" opacity=".8"/><path d="M.8 10.9h8.4" stroke="#77716a" stroke-width=".5" opacity=".7"/>`,
);
/** Barbante de ponta a ponta: `w` × `h` com a barriga no meio. */
export const barbante = (w: number, h: number) => {
  const d = `M-2 1.4Q${w / 2} ${(h - 1.4) * 2 - 1.4} ${w + 2} 1.4`;
  return svg(w, h + 1.6, `<g fill="none"><path d="${d}" transform="translate(0 .9)" stroke="#3a2114" stroke-width="1" opacity=".2"/><path d="${d}" stroke="#a37a48" stroke-width="1.15"/><path d="${d}" stroke="#ecd2a6" stroke-width=".75" stroke-dasharray="1.1 .9"/></g>`);
};

/* ---------- filme ---------- */
/** Um furo da tira (6 × 8): furado de verdade, o papel aparece. */
export const FURO = svg(
  6,
  8,
  `<path fill="#1d1613" fill-rule="evenodd" d="M-1-1H7V9H-1ZM2.2 2.1h1.6a.9.9 0 0 1 .9.9v2a.9.9 0 0 1-.9.9H2.2a.9.9 0 0 1-.9-.9V3a.9.9 0 0 1 .9-.9Z"/>`,
);
export const BRILHO_FILME = svg(10, 10, `<linearGradient id="b" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".13"/><stop offset=".28" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><rect width="10" height="10" fill="url(#b)"/>`);

/* ---------- baralho ---------- */
/** Os dois cantos da carta (58 × 78): número da foto e um coração. */
export const cantosDaCarta = (numero: number) => {
  const canto = `<g fill="#c43b5b"><text x="4.5" y="8.6" font-family="Georgia,'Times New Roman',serif" font-weight="700" font-size="7" text-anchor="middle">${numero}</text><path transform="translate(2.35 10.6) scale(.043)" d="${FORMA_CORACAO}"/></g>`;
  return svg(58, 78, `${canto}<g transform="rotate(180 29 39)">${canto}</g>`);
};

/* ---------- chão ---------- */
/** Sombra no papel embaixo de quem fica de pé. */
export const SOMBRA_CHAO = svg(100, 20, `<radialGradient id="c"><stop stop-color="#2e1c12" stop-opacity=".46"/><stop offset=".45" stop-color="#2e1c12" stop-opacity=".22"/><stop offset="1" stop-color="#2e1c12" stop-opacity="0"/></radialGradient><rect width="100" height="20" fill="url(#c)"/>`);

/* ---------- fotos de exemplo: o estúdio já se mexe antes de a pessoa escolher as dela ---------- */
const ceu = (a: string, b: string) => `<linearGradient id="c" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
export const EXEMPLOS = [
  {
    id: "exemplo-1",
    w: 90,
    h: 120,
    src: svg(90, 120, `${ceu("#f7c59f", "#ee8a8f")}<rect width="90" height="120" fill="url(#c)"/><circle cx="45" cy="66" r="17" fill="#fff1d0"/><path d="M0 72h90v48H0z" fill="#b3546f"/><path d="M27 79h36M32 87h26M22 96h46M36 105h20" stroke="#ffdcb8" stroke-width="2.4" stroke-linecap="round" opacity=".8"/><path d="M14 34q5-5 9 0 4-5 9 0M58 24q4-4 7 0 3-4 7 0" fill="none" stroke="#8c3f56" stroke-width="1.7" stroke-linecap="round"/>`),
  },
  {
    id: "exemplo-2",
    w: 120,
    h: 90,
    src: svg(120, 90, `${ceu("#4a4775", "#c98aa0")}<rect width="120" height="90" fill="url(#c)"/><circle cx="88" cy="24" r="9" fill="#fdf0d8"/><path d="M0 66 26 36l18 20 20-28 30 36 12-12 14 16v24H0z" fill="#3b3660"/><path d="M0 78c20-14 40-10 58-2s42 6 62-6v20H0z" fill="#272448"/><g fill="#fff" opacity=".8"><circle cx="20" cy="16" r="1"/><circle cx="46" cy="10" r="1.3"/><circle cx="64" cy="20" r=".9"/><circle cx="110" cy="12" r="1"/></g>`),
  },
  {
    id: "exemplo-3",
    w: 100,
    h: 100,
    src: svg(100, 100, `<rect width="100" height="100" fill="#f3dcc4"/><path d="M50 100V52M32 100c0-20 4-26 10-34M70 100c0-18-6-24-12-32" stroke="#5f8a62" stroke-width="3" fill="none"/><path d="M50 78c-10-2-15-9-16-16 9 1 15 6 16 16Zm1 8c9-2 14-8 15-15-9 1-14 6-15 15Z" fill="#6f9c70"/><g fill="#e0607d"><path d="M38 34c0-8 5-10 12-16 7 6 12 8 12 16s-5 14-12 14-12-6-12-14Z"/><path d="M18 60c0-6 4-8 9-13 6 4 10 7 10 13s-4 11-9 11-10-5-10-11Z" opacity=".86"/><path d="M62 58c0-6 4-8 10-13 5 5 9 7 9 13s-4 11-9 11-10-5-10-11Z" opacity=".86"/></g><path d="M50 18v30" stroke="#c23f60" stroke-width="1.4" opacity=".6"/>`),
  },
  {
    id: "exemplo-4",
    w: 90,
    h: 120,
    src: svg(90, 120, `${ceu("#a9d3e8", "#fbe6dc")}<rect width="90" height="120" fill="url(#c)"/><g fill="#fff" opacity=".85"><path d="M8 92c4-8 14-7 17-2 6-3 12 1 12 6H6c0-2 1-3 2-4ZM56 22c3-6 11-5 13-1 5-2 9 1 9 5H54c0-2 1-3 2-4Z"/></g><path d="M33 36c0-13 9-21 19-21s19 8 19 21c0 11-9 20-14 27H47c-5-7-14-16-14-27Z" fill="#e0607d"/><path d="M45 36c0-13 3-21 7-21s7 8 7 21c0 11-3 20-5 27h-4c-2-7-5-16-5-27Z" fill="#fbe3d0"/><path d="M48 64l1 8h6l1-8" fill="none" stroke="#7a4a35" stroke-width="1.2"/><rect x="47" y="72" width="10" height="7" rx="1.6" fill="#a5673f"/>`),
  },
  {
    id: "exemplo-5",
    w: 120,
    h: 90,
    src: svg(120, 90, `<rect width="120" height="90" fill="#d9a878"/><path d="M0 22h120M0 46h120M0 70h120" stroke="#c48f5e" stroke-width="1.4"/><g><circle cx="42" cy="47" r="25" fill="#fff8ef"/><circle cx="42" cy="47" r="18" fill="#7b4a30"/><circle cx="82" cy="43" r="25" fill="#fff8ef"/><circle cx="82" cy="43" r="18" fill="#7b4a30"/><path transform="translate(33.5 39.5) scale(.17)" d="${FORMA_CORACAO}" fill="#f3d9bb"/><path transform="translate(73.5 35.5) scale(.17)" d="${FORMA_CORACAO}" fill="#f3d9bb"/></g>`),
  },
];
