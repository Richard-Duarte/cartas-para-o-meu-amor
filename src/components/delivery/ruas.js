/* eslint-disable */
// @ts-nocheck
// Ruas, rios, parques, bairros e nomes do mapa ao vivo, desenhados nas cores do site a partir dos dados abertos do
// OpenStreetMap (pedaços vetoriais do OpenFreeMap, sem chave). Não depende da página: roda no ruasWorker.js e, onde
// não há OffscreenCanvas, na própria página.
const FONTE = 'https://tiles.openfreemap.org/planet', Z_MAX = 14;

// ---- leitura do formato (Mapbox Vector Tile, protobuf)
function leitor(b) {
  let i = 0; const vista = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const varint = () => { let r = 0, m = 1, c; do { c = b[i++]; r += (c & 127) * m; m *= 128; } while (c > 127); return r; };
  return { get i() { return i; }, set i(v) { i = v; }, fim: b.length, varint, f32: () => { const v = vista.getFloat32(i, true); i += 4; return v; }, f64: () => { const v = vista.getFloat64(i, true); i += 8; return v; },
    bytes: () => { const n = varint(), s = b.subarray(i, i + n); i += n; return s; }, pula: (t) => { if (t === 0) varint(); else if (t === 1) i += 8; else if (t === 2) { const n = varint(); i += n; } else i += 4; } };
}
const texto = new TextDecoder(), zig = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
function valor(b) { const l = leitor(b); let v = null; while (l.i < l.fim) { const k = l.varint(), c = k >> 3; if (c === 1) v = texto.decode(l.bytes()); else if (c === 2) v = l.f32(); else if (c === 3) v = l.f64(); else if (c === 4 || c === 5) v = l.varint(); else if (c === 6) v = zig(l.varint()); else if (c === 7) v = l.varint() === 1; else l.pula(k & 7); } return v; }
function numeros(b) { const l = leitor(b), r = []; while (l.i < l.fim) r.push(l.varint()); return r; }
/** Pedaço em bytes → { camada: { extensao, itens: [{ tipo, dados, linhas }] } }; `linhas` = listas de x,y seguidos. */
export function decodifica(bytes, quais) {
  const saida = {}, l = leitor(bytes);
  while (l.i < l.fim) {
    const k = l.varint(); if (k >> 3 !== 3) { l.pula(k & 7); continue; }
    const c = leitor(l.bytes()), crus = [], chaves = [], valores = []; let nome = '', extensao = 4096;
    while (c.i < c.fim) { const q = c.varint(), n = q >> 3; if (n === 1) nome = texto.decode(c.bytes()); else if (n === 2) crus.push(c.bytes()); else if (n === 3) chaves.push(texto.decode(c.bytes())); else if (n === 4) valores.push(c.bytes()); else if (n === 5) extensao = c.varint(); else c.pula(q & 7); }
    if (quais && !quais.has(nome)) continue; const lidos = [];
    saida[nome] = { extensao, itens: crus.map((b) => {
      const f = leitor(b), dados = {}; let tipo = 0, linhas = [];
      while (f.i < f.fim) { const q = f.varint(), n = q >> 3;
        if (n === 2) { const t = numeros(f.bytes()); for (let i = 0; i < t.length; i += 2) dados[chaves[t[i]]] = lidos[t[i + 1]] ??= valor(valores[t[i + 1]]); }
        else if (n === 3) tipo = f.varint();
        else if (n === 4) { const g = numeros(f.bytes()); let x = 0, y = 0, atual = null; for (let i = 0; i < g.length;) { const cmd = g[i] & 7, vezes = g[i++] >> 3; if (cmd === 7) { if (atual) atual.push(atual[0], atual[1]); continue; } for (let v = 0; v < vezes; v++) { x += zig(g[i++]); y += zig(g[i++]); if (cmd === 1) linhas.push((atual = [])); atual.push(x, y); } } }
        else f.pula(q & 7); }
      return { tipo, dados, linhas };
    }) };
  }
  return saida;
}

// ---- desenho
const CAMADAS = new Set(['water', 'waterway', 'landcover', 'landuse', 'park', 'transportation', 'building', 'aeroway', 'boundary', 'place', 'transportation_name', 'water_name', 'poi']);
const MATO = { wood: 'rgba(146,178,118,.42)', grass: 'rgba(176,203,138,.38)', wetland: 'rgba(150,190,170,.35)', sand: 'rgba(246,226,178,.6)', ice: 'rgba(255,255,255,.7)' };
const USO = { residential: 'rgba(240,214,198,.62)', suburb: 'rgba(240,214,198,.4)', neighbourhood: 'rgba(240,214,198,.4)', commercial: 'rgba(240,200,196,.55)', retail: 'rgba(240,200,196,.55)', industrial: 'rgba(222,208,212,.55)', school: 'rgba(250,226,180,.6)', university: 'rgba(250,226,180,.6)', hospital: 'rgba(248,196,200,.6)', cemetery: 'rgba(176,198,150,.5)', stadium: 'rgba(170,205,140,.6)', pitch: 'rgba(170,205,140,.6)' };
// classe: [largura no zoom 12, miolo, borda, zoom mínimo]
const VIAS = { path: [0.5, 'rgba(255,250,240,.9)', null, 15], service: [0.55, '#fffdf8', '#dcc4b0', 14], minor: [1.15, '#fffdf8', '#d8bda8', 12], tertiary: [2.2, '#fffaf0', '#d2b196', 11], secondary: [2.9, '#fff0cc', '#cfa67e', 9], primary: [3.6, '#fde2a6', '#c99663', 7], trunk: [4.2, '#fbd08a', '#c1844f', 5], motorway: [4.8, '#f8ba72', '#b8713f', 4] };
const ORDEM = ['path', 'service', 'minor', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];
const daVia = (c) => (VIAS[c] ? c : c === 'track' || c === 'pedestrian' ? 'path' : c === 'busway' ? 'service' : null);

/** Desenha o pedaço (z/x/y) num contexto 2D de lado S. `t` = pedaço decodificado, que pode ser o pai (f vezes maior). */
export function desenha(g, t, S, z, ox = 0, oy = 0, f = 1) {
  const caminho = (cam, itens) => { const k = (S * f) / cam.extensao, a = ox * S, b = oy * S; g.beginPath(); for (const it of itens) for (const l of it.linhas) { g.moveTo(l[0] * k - a, l[1] * k - b); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i] * k - a, l[i + 1] * k - b); } };
  const grupos = (cam, tipo, chave) => { const m = new Map(); if (cam) for (const it of cam.itens) if (it.tipo === tipo) { const c = chave(it.dados); if (c) (m.get(c) || m.set(c, []).get(c)).push(it); } return m; };
  g.lineJoin = g.lineCap = 'round';
  const areas = (cam, chave) => { for (const [c, itens] of grupos(cam, 3, chave)) { g.fillStyle = c; caminho(cam, itens); g.fill('evenodd'); } };
  areas(t.landcover, (d) => MATO[d.class]); areas(t.landuse, (d) => USO[d.class]); areas(t.park, () => 'rgba(160,196,126,.34)');
  areas(t.water, (d) => d.brunnel !== 'tunnel' && '#a9d1d8');
  for (const [c, itens] of grupos(t.waterway, 2, (d) => d.brunnel !== 'tunnel' && (d.class === 'river' || d.class === 'canal' ? 'rio' : z >= 13 && 'corrego'))) { g.strokeStyle = '#a0cbd4'; g.lineWidth = Math.max(0.8, (c === 'rio' ? 2.2 : 1) * 1.5 ** (z - 12)); caminho(t.waterway, itens); g.stroke(); }
  if (z >= 14) { for (const [, itens] of grupos(t.building, 3, () => 1)) { g.fillStyle = 'rgba(214,184,166,.62)'; g.strokeStyle = 'rgba(176,138,118,.45)'; g.lineWidth = 0.8; caminho(t.building, itens); g.fill('evenodd'); g.stroke(); } }
  for (const [, itens] of grupos(t.aeroway, 2, () => 1)) { g.strokeStyle = 'rgba(214,204,206,.95)'; g.lineWidth = Math.max(1, 6 * 1.8 ** (z - 13)); caminho(t.aeroway, itens); g.stroke(); }
  for (const [nivel, itens] of grupos(t.boundary, 2, (d) => !d.maritime && (d.admin_level <= 2 ? 2 : d.admin_level <= 4 && 4))) { g.strokeStyle = 'rgba(176,96,112,.6)'; g.lineWidth = nivel === 2 ? 2 : 1.2; g.setLineDash(nivel === 2 ? [] : [6, 5]); caminho(t.boundary, itens); g.stroke(); g.setLineDash([]); }
  const vias = grupos(t.transportation, 2, (d) => { const c = daVia(d.class); return c && z >= VIAS[c][3] && d.brunnel !== 'tunnel' && c; }), larg = (c) => Math.max(c === 'motorway' || c === 'trunk' ? 1.5 : 0.9, VIAS[c][0] * (z > 14 ? 1.6 ** 2 * 1.9 ** (z - 14) : 1.6 ** (z - 12)));
  for (const c of ORDEM) if (vias.has(c) && VIAS[c][2]) { g.strokeStyle = VIAS[c][2]; g.lineWidth = larg(c) + Math.min(3, 1 + larg(c) * 0.18); caminho(t.transportation, vias.get(c)); g.stroke(); }
  for (const c of ORDEM) if (vias.has(c)) { g.strokeStyle = VIAS[c][1]; g.lineWidth = larg(c); if (c === 'path') g.setLineDash([4, 5]); caminho(t.transportation, vias.get(c)); g.stroke(); g.setLineDash([]); }
  if (z >= 11) for (const [, itens] of grupos(t.transportation, 2, (d) => d.class === 'rail')) { g.strokeStyle = 'rgba(140,112,112,.75)'; g.lineWidth = Math.max(1, 1.2 * 1.3 ** (z - 12)); g.setLineDash([7, 4]); caminho(t.transportation, itens); g.stroke(); g.setLineDash([]); }
}

// ---- nomes: [tipo, prioridade] (menor aparece primeiro)
const LUGAR = { country: ['pais', 0], state: ['estado', 1.6], city: ['cidade', 1], town: ['cidade', 2], village: ['bairro', 3.2], suburb: ['bairro', 3.6], quarter: ['bairro', 4], neighbourhood: ['bairro', 4.4], hamlet: ['bairro', 5], island: ['bairro', 3.4] };
const RUA = { motorway: 3, trunk: 3.2, primary: 3.8, secondary: 4.6, tertiary: 5.2, minor: 6 };
const LOCAL = { hospital: 1, attraction: 1, stadium: 1, museum: 1, railway: 1, bus: 0, college: 1, school: 1, park: 1, town_hall: 1, zoo: 1, castle: 1, theatre: 1, library: 1, airport: 1 };
/** Nomes que caem dentro do pedaço, em posição 0..1. */
export function nomes(t, z, ox = 0, oy = 0, f = 1) {
  const r = [], vistos = new Set(), chama = (d) => d['name:pt'] || d['name:latin'] || d.name;
  const poe = (cam, x, y, texto, tipo, pr) => { const u = (x / cam.extensao) * f - ox, v = (y / cam.extensao) * f - oy; if (!texto || u < 0 || v < 0 || u >= 1 || v >= 1 || vistos.has(texto)) return; vistos.add(texto); r.push({ texto, tipo, pr, u, v }); };
  if (t.place) for (const { dados: d, linhas: [l] } of t.place.itens) { const c = LUGAR[d.class]; if (c && l) poe(t.place, l[0], l[1], chama(d), c[0], c[1] + Math.min(20, d.rank || 10) / 25); }
  if (t.water_name) for (const { dados: d, linhas: [l] } of t.water_name.itens) if (l) { const m = (l.length >> 2) * 2; poe(t.water_name, l[m], l[m + 1], chama(d), 'agua', 3.3); }
  if (t.transportation_name) { const itens = t.transportation_name.itens.map((it) => ({ ...it, l: it.linhas.reduce((a, b) => (b.length > a.length ? b : a), []) })).filter((it) => it.tipo === 2 && RUA[it.dados.class] && it.l.length).sort((a, b) => b.l.length - a.l.length);
    for (const { dados: d, l } of itens) { const m = (l.length >> 2) * 2; poe(t.transportation_name, l[m], l[m + 1], chama(d) || (d.class === 'motorway' || d.class === 'trunk' ? d.ref : ''), 'rua', RUA[d.class]); } }
  if (z >= 13 && t.poi) for (const { dados: d, linhas: [l] } of t.poi.itens) if (l && LOCAL[d.class] && (d.rank || 99) <= 12) poe(t.poi, l[0], l[1], chama(d), 'local', 5 + (d.rank || 9) / 12);
  return r;
}

// ---- busca
let modelo = null; const lidos = new Map();
const endereco = () => (modelo ??= fetch(FONTE).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((j) => j.tiles[0]).catch((e) => { modelo = null; throw e; }));
function pedaco(z, x, y) {
  const k = `${z}/${x}/${y}`; let p = lidos.get(k); if (p) return p;
  p = endereco().then((u) => fetch(u.replace('{z}', z).replace('{x}', x).replace('{y}', y))).then(async (r) => { if (!r.ok) throw new Error(r.status); return decodifica(new Uint8Array(await r.arrayBuffer()), CAMADAS); });
  p.catch(() => lidos.delete(k)); lidos.set(k, p); if (lidos.size > 36) lidos.delete(lidos.keys().next().value); return p;
}
/** Imagem S×S e os nomes daquele pedaço. Com `fundo` (o chão pintado), já sai colada nele; sem, sai transparente. */
export async function fazRuas(z, x, y, S, fundo) {
  const dz = Math.max(0, z - Z_MAX), f = 1 << dz, t = await pedaco(z - dz, x >> dz, y >> dz), ox = x % f, oy = y % f;
  let c; if (typeof OffscreenCanvas === 'function') c = new OffscreenCanvas(S, S); else { c = document.createElement('canvas'); c.width = c.height = S; }
  const g = c.getContext('2d'); if (fundo) g.drawImage(fundo, 0, 0, S, S);
  desenha(g, t, S, z, ox, oy, f); return { colada: Boolean(fundo), imagem: c.transferToImageBitmap ? c.transferToImageBitmap() : c, nomes: nomes(t, z, ox, oy, f) };
}

let oficina = null, conta = 0; const espera = new Map();
/** Pede as ruas de um pedaço. O desenho sai em outra linha de execução, para o mapa não engasgar. */
export function pedeRuas(z, x, y, S, fundo) {
  if (oficina === null) {
    oficina = false;
    if (typeof Worker === 'function' && typeof OffscreenCanvas === 'function') try {
      oficina = new Worker(new URL('./ruasWorker.js', import.meta.url), { type: 'module' });
      oficina.onmessage = ({ data: d }) => { const e = espera.get(d.id); espera.delete(d.id); if (e) d.erro ? e.nao(new Error(d.erro)) : e.sim(d); };
      oficina.onerror = () => { oficina = false; for (const e of espera.values()) fazRuas(...e.q).then(e.sim, e.nao); espera.clear(); };
    } catch { oficina = false; }
  }
  if (!oficina) return fazRuas(z, x, y, S, fundo);
  return new Promise((sim, nao) => { const id = ++conta; espera.set(id, { sim, nao, q: [z, x, y, S, fundo] }); oficina.postMessage({ id, z, x, y, S, fundo }); });
}
