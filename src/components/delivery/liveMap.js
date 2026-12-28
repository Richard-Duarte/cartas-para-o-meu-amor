/* eslint-disable */
// @ts-nocheck
// Mapa ao vivo em 3D: relevo e mar de verdade (dados de elevação abertos, Terrain Tiles na AWS), pintados como
// papel, com ruas, rios, parques e nomes do OpenStreetMap por cima (ruas.js; se faltarem, as ruas da Esri). A câmera acompanha o mensageiro; "Rota inteira"
// sobe até a viagem toda caber. Desenha na mesma cena e no mesmo renderizador do animal (engine.js).
// Se nenhum pedaço do mapa carregar, chama `aoFalhar` e quem usa volta para o mapa plano.
import * as THREE from 'three';
import { softTex } from './scenes.js';
import { formaCoracao } from '../mundo/carta.js';
import { pedeRuas } from './ruas.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), preso = (x, a, b) => Math.min(b, Math.max(a, x)), suave = (k) => k * k * (3 - 2 * k);
const merc = (lat, lng) => { const s = Math.sin(preso(lat, -85, 85) * PI / 180); return [lng / 360 + 0.5, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * PI)]; };
export function distanciaKm(a, b) { const r = PI / 180, d1 = (b[0] - a[0]) * r, d2 = (b[1] - a[1]) * r, h = Math.sin(d1 / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(d2 / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); }
const RELEVO = (z, x, y) => `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${z}/${x}/${y}.png`;
const RUAS = (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/${z}/${y}/${x}`;
const NEVOA = new THREE.Color('#fbe3d8');
// cores por altitude: papel tingido à mão
const TERRA = [[0, [222, 226, 200]], [60, [214, 222, 192]], [350, [222, 221, 194]], [800, [231, 217, 190]], [1500, [226, 200, 172]], [2600, [236, 222, 208]], [4200, [252, 248, 244]]];
const MAR = [[0, [174, 209, 214]], [200, [170, 206, 213]], [6000, [146, 191, 206]]];
function cor(T, h, o) { let i = 1; while (i < T.length - 1 && h > T[i][0]) i++; const [a, A] = T[i - 1], [b, B] = T[i], k = preso((h - a) / (b - a), 0, 1); o[0] = A[0] + (B[0] - A[0]) * k; o[1] = A[1] + (B[1] - A[1]) * k; o[2] = A[2] + (B[2] - A[2]) * k; }

/**
 * @param {{ cena: THREE.Scene, bez: (t:number)=>number[], de: number[], para: number[], voa: boolean, inventado?: boolean, U: number, leve: boolean, reduzido: boolean,
 *           cartao: HTMLElement, tela: HTMLCanvasElement, rotulos: string[], aoFalhar: () => void }} o  U = escala do animal na cena
 */
export function criarMapaVivo(o) {
  const { U } = o, G = new THREE.Group(); G.scale.setScalar(U); o.cena.add(G); let vivo = true;
  const A = merc(...o.bez(0)), B = merc(...o.bez(1)), M0 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], km = distanciaKm(o.de, o.para);
  // tamanho da viagem na cena: até 500 m por unidade, para a visão ao vivo chegar ao nível das ruas
  const compr = Math.max(preso(19 + 4 * Math.log2(Math.max(km, 0.01) / 5), 6, 52), o.inventado ? 0 : Math.min(130, km / 0.5)), K = compr / Math.max(1e-9, Math.hypot(B[0] - A[0], B[1] - A[1]));
  const mundo = ([x, y], h = 0) => V((x - M0[0]) * K, h, (y - M0[1]) * K);
  const porMetro = K / (40075016 * Math.cos((o.de[0] + o.para[0]) / 2 * PI / 180)), rel = Math.min(5 * porMetro, 0.0004);
  const zFino = preso(Math.round(Math.log2(K / 0.9)), 3, 17), zGrosso = Math.max(0, zFino - 6), fog = new THREE.Fog(NEVOA, 9 * U, 26 * U);

  // ---- pedaços do mapa (árvore de detalhe)
  const N = 24, pecas = new Map(), fila = [], LADO = 512, MAXIMO = o.leve ? 90 : 150, fontes = new Set(); let agora = 0; let baixando = 0, bons = 0, ruins = 0, ruas = 0, quadroN = 0;
  const lerPng = async (url, cru) => { const r = await fetch(url, { mode: 'cors' }); if (!r.ok) throw new Error(r.status); return createImageBitmap(await r.blob(), cru ? { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } : undefined); };
  const alturas = new Map(); // relevo cru, no máximo zoom 15
  // Carta anônima: um lugar que não existe, para o mapa não entregar de onde ela veio. Mesmo relevo, sem rede.
  const acasoXY = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }, liso = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = suave(x - a), v = suave(y - b); return (acasoXY(a, b) * (1 - u) + acasoXY(a + 1, b) * u) * (1 - v) + (acasoXY(a, b + 1) * (1 - u) + acasoXY(a + 1, b + 1) * u) * v; };
  function inventa(z, x, y) {
    const n = 2 ** z, G0 = new Float32Array(65 * 65), h = new Float32Array(65536);
    for (let j = 0; j < 65; j++) for (let i = 0; i < 65; i++) {
      const X = ((x + i / 64) / n - M0[0]) * K, Z = ((y + j / 64) / n - M0[1]) * K; let s = 0, a = 0.5, q = 0.13; for (let o8 = 0; o8 < 6; o8++) { const w = liso(X * q + 31 + o8 * 17, Z * q + 9 + o8 * 5); s += a * (o8 > 1 ? 1 - Math.abs(w * 2 - 1) : w); a *= 0.5; q *= 2.05; }
      let e = (s - 0.47) * 3400; const t = preso((X - pts[0].p.x) / (pts[FN].p.x - pts[0].p.x), 0, 1), d = Z - pts[Math.round(t * FN)].p.z, perto = Math.exp(-d * d / (o.voa ? 1.2 : 5)); const chaoFirme = 70 + s * 260; if (!o.voa || t < 0.04 || t > 0.96) e = e * (1 - perto) + chaoFirme * perto; G0[j * 65 + i] = e;
    }
    for (let Y = 0; Y < 256; Y++) for (let X = 0; X < 256; X++) { const i = X >> 2, j = Y >> 2, u = (X & 3) / 4, v = (Y & 3) / 4, k = j * 65 + i; h[Y * 256 + X] = (G0[k] * (1 - u) + G0[k + 1] * u) * (1 - v) + (G0[k + 65] * (1 - u) + G0[k + 66] * u) * v; }
    return new Promise((ok) => setTimeout(() => ok(h), 0));
  }
  const obras = [], vez = () => new Promise((r) => obras.push(r)); // no máximo dois pedaços montados por quadro: o mapa não engasga
  function relevo(z, x, y) {
    const k = `${z}/${x}/${y}`; let p = alturas.get(k); if (p) return p;
    p = o.inventado ? inventa(z, x, y) : lerPng(RELEVO(z, x, y), true).then((im) => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close && im.close(); const d = g.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536); for (let i = 0; i < 65536; i++) h[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return h; });
    p.catch(() => alturas.delete(k)); alturas.set(k, p); if (alturas.size > 90) alturas.delete(alturas.keys().next().value); return p;
  }
  // o relevo vem de um pedaço maior, dividido entre vizinhos: o servidor dele é lento
  // sem relevo na segunda tentativa: chão plano, desde que as ruas cheguem
  async function monta(p) {
    const dz = Math.max(p.z - 15, o.inventado ? 0 : p.z > 10 ? 2 : p.z > 5 ? 1 : 0), f = 1 << dz; let pronto = null; const H = await relevo(p.z - dz, p.x >> dz, p.y >> dz).catch(async (e) => { if (!p.erros || o.inventado) throw e; pronto = await pedeRuas(p.z, p.x, p.y, LADO); return new Float32Array(65536).fill(120); }); await vez(); if (!vivo) return; const ox = (p.x % f) * 256 / f, oy = (p.y % f) * 256 / f;
    const h = (u, v) => { const X = preso(ox + u / f, 0, 255), Y = preso(oy + v / f, 0, 255), x0 = X | 0, y0 = Y | 0, x1 = Math.min(255, x0 + 1), y1 = Math.min(255, y0 + 1), a = X - x0, b = Y - y0; return (H[y0 * 256 + x0] * (1 - a) + H[y0 * 256 + x1] * a) * (1 - b) + (H[y1 * 256 + x0] * (1 - a) + H[y1 * 256 + x1] * a) * b; };
    p.h = (u, v) => h(u * 256, v * 256);
    // pintura: cor por altitude + luz da tarde nas encostas + fibra de papel
    const papel = document.createElement('canvas'), c = document.createElement('canvas'); papel.width = papel.height = 256; c.width = c.height = LADO; const gp = papel.getContext('2d'), g = c.getContext('2d'), im = gp.createImageData(256, 256), D = im.data, q = [0, 0, 0], mpp = 40075016 * Math.cos(o.de[0] * PI / 180) / 2 ** p.z / 256, forca = p.z < 8 ? 4 : p.z < 10 ? 2.4 : p.z < 12 ? 1.5 : p.z < 14 ? 1.1 : 0.55;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const e = h(x, y), i = (y * 256 + x) * 4, sx = (h(x + 1, y) - h(x - 1, y)) / (2 * mpp) * forca, sy = (h(x, y + 1) - h(x, y - 1)) / (2 * mpp) * forca; let l;
      if (e <= 0) { cor(MAR, -e, q); l = 1; } else { cor(TERRA, e, q); const n = 1 / Math.hypot(sx, sy, 1); l = 0.62 + 0.52 * preso((-sx * -0.55 - sy * -0.5 + 0.67) * n, 0, 1) / 0.72; l = preso(l, 0.64, 1.07); }
      const gr = 1 + (((x * 73856093) ^ (y * 19349663) ^ (p.x * 83492791)) & 15) / 15 * 0.022 - 0.011; D[i] = q[0] * l * gr; D[i + 1] = q[1] * (l < 1 ? 0.06 + 0.94 * l : l) * gr - (l < 1 ? (1 - l) * 14 : 0); D[i + 2] = q[2] * (0.1 + 0.9 * l) * gr; D[i + 3] = 255;
    }
    gp.putImageData(im, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(papel, 0, 0, LADO, LADO);
    const lado = K / 2 ** p.z, pos = [], uv = [], ix = [], W = N + 3; // moldura abaixada em volta: esconde a emenda entre níveis
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const u = preso((i - 1) / N, 0, 1), v = preso((j - 1) / N, 0, 1), fora = i === 0 || j === 0 || i === W - 1 || j === W - 1; pos.push(u * lado, Math.max(0, h(u * 256, v * 256)) * rel - (fora ? lado * 0.05 : 0), v * lado); uv.push(u, 1 - v); }
    for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    p.malha = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); p.malha.position.copy(mundo([p.x / 2 ** p.z, p.y / 2 ** p.z])); p.malha.visible = false; p.malha.renderOrder = -3; p.malha.matrixAutoUpdate = false; p.malha.updateMatrix(); G.add(p.malha); p.pronta = true; bons++;
    p.feitaEm = agora; p.falhasRua = 0; p.ruasEm = o.inventado ? Infinity : 0; p.poeRuas = (r, esri) => { if (!vivo || !p.malha) return; if (esri) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = 0.85; } g.drawImage(r.imagem, 0, 0, LADO, LADO); r.imagem.close && r.imagem.close(); p.nomes = r.nomes; p.ruasEm = Infinity; t.needsUpdate = true; ruas++; const f = esri ? 'Esri' : 'OpenFreeMap, © OpenMapTiles, © OpenStreetMap'; if (!fontes.has(f)) { fontes.add(f); creditos(); } };
    if (pronto) p.poeRuas(pronto);
    refazFita = true;
  }
  // ruas do pedaço que está na tela; se a rede falhar, tenta de novo com calma, e na terceira usa as da Esri
  let ruasIndo = 0, semVetor = 0; // muitas falhas seguidas: a fonte principal caiu, vai direto às da Esri
  function buscaRuas(p) {
    if (!p.pronta || agora < p.ruasEm || ruasIndo >= 10) return; p.ruasEm = Infinity; ruasIndo++;
    (p.z >= 4 && (semVetor > 5 ? p.falhasRua % 4 !== 3 : p.falhasRua % 3 === 2) ? lerPng(RUAS(p.z, p.x, p.y)).then((imagem) => p.poeRuas({ imagem, nomes: [] }, true)) : pedeRuas(p.z, p.x, p.y, LADO).then((r) => { semVetor = 0; return vez().then(() => p.poeRuas(r)); }, (e) => { semVetor++; throw e; })).catch(() => { p.falhasRua++; p.ruasEm = agora + (semVetor === 6 ? 0.2 : Math.min(20, 1.5 * 2 ** p.falhasRua)); }).finally(() => { ruasIndo--; });
  }
  function peca(z, x, y) { const n = 2 ** z; if (y < 0 || y >= n) return null; x = ((x % n) + n) % n; const k = `${z}/${x}/${y}`; let p = pecas.get(k); if (!p) { p = { k, z, x, y, lado: K / n, centro: mundo([(x + 0.5) / n, (y + 0.5) / n]), pronta: false, pedida: false, erros: 0, uso: 0 }; pecas.set(k, p); } p.uso = quadroN; return p; }
  function pede(p, prio) { if (p.pedida || p.pronta || agora < (p.volta || 0)) return; p.pedida = true; p.prio = prio; fila.push(p); }
  function puxa() { fila.sort((a, b) => a.prio - b.prio); while (baixando < 12 && fila.length) { const p = fila.shift(); baixando++; monta(p).catch(() => { p.pedida = false; p.erros++; ruins++; p.volta = agora + Math.min(20, 0.8 * 2 ** p.erros); if (!bons && agora > 14 && ruins >= 8 && vivo) { vivo = false; o.aoFalhar(); } }).finally(() => { baixando--; if (vivo) puxa(); }); } }
  const olho = V();
  const longeP = (p) => Math.hypot(Math.max(0, Math.abs(olho.x - p.centro.x) - p.lado / 2), olho.y, Math.max(0, Math.abs(olho.z - p.centro.z) - p.lado / 2));
  // o pedaço novo só entra com as ruas e a água dele (ou depois de 4 s): até lá fica o maior, já completo
  const completa = (p) => { if (o.inventado || p.nomes) return true; buscaRuas(p); return agora - p.feitaEm > 4; };
  function escolhe(p, lista) {
    const d = longeP(p); if (d > alcance) return true; if (p.z > zRaiz) { esfera.center.copy(p.centro); esfera.radius = p.lado * 0.75 + 1.5; if (!visao.intersectsSphere(esfera)) return true; } const divide = p.z < zFino && d < p.lado * (o.leve ? 1.9 : 2.5); if (!p.pronta) { if (!divide || (p.z - zRaiz) % 2 === 0) pede(p, (d + 0.4) / p.lado); if (!divide) return p.erros > 1; }
    if (divide) { const f = [0, 1, 2, 3].map((i) => peca(p.z + 1, p.x * 2 + (i & 1), p.y * 2 + (i >> 1))), sub = []; let ok = true; for (const c of f) ok = escolhe(c, sub) && ok; if (ok || !p.pronta) { lista.push(...sub); return ok; } }
    lista.push(p); return completa(p);
  }
  let alcance = 30, mostradas = [], zRaiz = zGrosso; // de longe, começa por pedaços maiores: poucos cobrem a tela toda
  const visao = new THREE.Frustum(), vp = new THREE.Matrix4(), esfera = new THREE.Sphere();
  function atualizaPecas() {
    cam.updateMatrixWorld(); vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(tmpM.makeScale(U, U, U)); visao.setFromProjectionMatrix(vp);
    zRaiz = preso(Math.floor(Math.log2(K / (alcance * 0.6))), 0, zGrosso); const z = zRaiz, n = 2 ** z, lado = K / n, i0 = Math.floor(((olho.x - alcance) / K + M0[0]) * n), i1 = Math.floor(((olho.x + alcance) / K + M0[0]) * n), j0 = Math.floor(((olho.z - alcance) / K + M0[1]) * n), j1 = Math.floor(((olho.z + alcance) / K + M0[1]) * n), L = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const p = peca(z, i, j); p && escolhe(p, L); }
    for (const p of mostradas) if (p.malha) p.malha.visible = false; for (const p of L) if (p.malha) p.malha.visible = true; mostradas = L.filter((p) => p.malha); { let n = 0; for (const p of fila) if (p.uso === quadroN) fila[n++] = p; else p.pedida = false; fila.length = n; } puxa(); for (const p of mostradas) buscaRuas(p); // o que saiu da vista sai da fila
    let feitas = 0; for (const p of pecas.values()) if (p.malha) feitas++; if (feitas > MAXIMO || pecas.size > 420) for (const [k, p] of pecas) if (quadroN - p.uso > 240 && (p.pronta || !p.pedida)) { if (p.malha) { G.remove(p.malha); p.malha.geometry.dispose(); p.malha.material.map.dispose(); p.malha.material.dispose(); } pecas.delete(k); }
  }
  /** Altura do chão desenhado num ponto (o pedaço mais fino que já chegou). */
  function chao(m) { for (let z = zFino; z >= zRaiz; z--) { const n = 2 ** z, X = m[0] * n, Y = m[1] * n, p = pecas.get(`${z}/${Math.floor(X)}/${Math.floor(Y)}`); if (p && p.h) return Math.max(0, p.h(X - Math.floor(X), Y - Math.floor(Y))) * rel; } return 0; }

  // papel liso por baixo de tudo: o chão existe antes do primeiro pedaço do mapa chegar
  const base = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.MeshBasicMaterial({ color: 0xe9e4cb, toneMapped: false })); base.rotation.x = -PI / 2; base.position.y = -0.09; base.renderOrder = -5; G.add(base);

  // ---- fita de cetim da rota
  const FN = 260, fitaG = new THREE.BufferGeometry(), fp = new Float32Array((FN + 1) * 6), fu = new Float32Array((FN + 1) * 4), pts = []; let total = 0, refazFita = true;
  function traca() { pts.length = 0; total = 0; for (let i = 0; i <= FN; i++) { const m = merc(...o.bez(i / FN)), p = mundo(m); if (i) total += p.distanceTo(pts[i - 1].p); pts.push({ m, p, s: total }); } refazFita = true; } traca();
  { const ix = []; for (let i = 0; i < FN; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } fitaG.setIndex(ix); } fitaG.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fitaG.setAttribute('uv', new THREE.BufferAttribute(fu, 2));
  const fitaU = { feito: { value: 0 }, corre: { value: 0 }, fogC: { value: NEVOA }, fogD: { value: new THREE.Vector2(9, 26) } };
  const fita = new THREE.Mesh(fitaG, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, uniforms: fitaU,
    vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv = uv; vec4 m = modelViewMatrix * vec4( position, 1. ); vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 vUv; varying float vD; uniform float feito, corre; uniform vec3 fogC; uniform vec2 fogD;
      float cora( vec2 p ) { p.x = abs( p.x ); p.y += .5; if ( p.x + p.y > 1. ) return length( p - vec2( .25, .75 ) ) - .3536; vec2 a = p - vec2( 0., 1. ), b = p - .5 * max( p.x + p.y, 0. ); return sqrt( min( dot( a, a ), dot( b, b ) ) ) * sign( p.x - p.y ); }
      void main() { float a = abs( vUv.y ), s = vUv.x + corre, ja = step( vUv.x, feito ); vec3 c = mix( vec3( .96, .62, .69 ), vec3( .88, .30, .44 ), ja );
        c *= 1.05 - .2 * a * a + .07 * sin( vUv.y * 5. + 1. ); float px = fwidth( vUv.y ) + .001, ponto = smoothstep( .07 + px, .07, abs( a - .74 ) ) * smoothstep( .32, .28, abs( fract( s * 5.5 ) - .5 ) );
        c = mix( c, mix( vec3( 1., .93, .9 ), vec3( .98, .82, .5 ), ja ), ponto * .95 ); vec2 q = vec2( vUv.y * 1.25, ( fract( s * .85 ) - .5 ) * 6.6 ); c = mix( c, vec3( 1., .95, .92 ), smoothstep( .04, -.04, cora( q * 1.35 ) ) * .85 );
        c = mix( c, fogC, smoothstep( fogD.x, fogD.y, vD ) ); gl_FragColor = vec4( c, 1. );
        #include <colorspace_fragment>
      }` })); fita.renderOrder = -2; fita.frustumCulled = false; G.add(fita);
  let larg = 0.17; const alto = new Float32Array(FN + 1); // altura da fita: segue o relevo sem tremer
  const naFita = (t) => { const i = preso(t, 0, 1) * FN, a = Math.floor(i), b = Math.min(FN, a + 1); return alto[a] + (alto[b] - alto[a]) * (i - a); };
  function pintaFita() { refazFita = false; const d = V(), cru = pts.map((q) => chao(q.m));
    // primeiro o ponto mais alto em volta, depois duas médias largas: passa por cima dos morros sem dobrar
    let linha = cru.map((_, i) => { let m = 0; for (let j = -4; j <= 4; j++) m = Math.max(m, cru[preso(i + j, 0, FN)]); return m; });
    for (let v = 0; v < 2; v++) linha = linha.map((_, i) => { let s = 0, w = 0; for (let j = -10; j <= 10; j++) { const k = 11 - Math.abs(j); s += linha[preso(i + j, 0, FN)] * k; w += k; } return s / w; });
    for (let i = 0; i <= FN; i++) alto[i] = linha[i] + 0.02; for (let i = 0; i <= FN; i++) { const a = pts[Math.max(0, i - 1)].p, b = pts[Math.min(FN, i + 1)].p, q = pts[i], y = alto[i]; d.set(b.x - a.x, 0, b.z - a.z).normalize(); fp.set([q.p.x - d.z * larg, y, q.p.z + d.x * larg, q.p.x + d.z * larg, y, q.p.z - d.x * larg], i * 6); fu.set([q.s, -1, q.s, 1], i * 4); } fitaG.attributes.position.needsUpdate = fitaG.attributes.uv.needsUpdate = true; for (const p of pinos) p.g.position.y = chao(p.m); }

  // ---- saída e chegada
  const pinos = [0, 1].map((i) => {
    const m = i ? B : A, g = new THREE.Group(), geo = new THREE.ExtrudeGeometry(formaCoracao(0.34), { depth: 0.09, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 5, curveSegments: 20 }); geo.center();
    const cora = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: i ? 0xe0446a : 0xf7cfd6, roughness: 0.38 })); cora.position.y = 0.52; g.add(cora);
    const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.36, 10), new THREE.MeshStandardMaterial({ color: 0xc79a4b, roughness: 0.35, metalness: 0.7 })); haste.position.y = 0.18; g.add(haste);
    const som = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), new THREE.MeshBasicMaterial({ map: softTex('soft'), color: 0x4a2a20, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false })); som.rotation.x = -PI / 2; som.position.y = 0.015; som.renderOrder = -1; g.add(som);
    g.position.copy(mundo(m)); G.add(g); const el = document.createElement('span'); el.className = 'pino-vivo'; el.textContent = o.rotulos[i]; o.cartao.appendChild(el); return { m, g, cora, el, meio: 40 };
  });
  // ---- nomes de cidades, bairros, ruas e lugares: sempre em pé e sem encostar uns nos outros
  const placas = new Map(), MAX_NOMES = o.leve ? 9 : 16; let topoPainel = 0;
  const naTela = (p, h, largura, altura) => { tmp3.set(p.x, h, p.z).multiplyScalar(U).project(cam); return tmp3.z < 1 ? [(tmp3.x + 1) / 2 * largura, (1 - tmp3.y) / 2 * altura] : null; };
  function escolheNomes(gk, animal, largura, altura) {
    const u = o.cartao.querySelector('.map-ui'); topoPainel = u ? Math.min(altura * 0.5, u.getBoundingClientRect().bottom - o.cartao.getBoundingClientRect().top) : 0;
    const max = fog.far / U * (gk > 0.5 ? 1.2 : 0.62), cands = [], caixas = [[0, altura - 122, 96, altura]]; // canto do botão de som
    const ocupa = (x, y, l, a) => caixas.push([x - l / 2, y - a / 2, x + l / 2, y + a / 2]), livre = (x, y, l, a) => caixas.every((c) => x + l / 2 < c[0] || x - l / 2 > c[2] || y + a / 2 < c[1] || y - a / 2 > c[3]);
    { const q = naTela(animal.p, animal.y + 0.35 * animal.cresce, largura, altura), e = animal.p.clone().setY(animal.y).distanceTo(olho); if (q) { const r = 0.95 * animal.cresce / (2 * Math.tan(cam.fov * PI / 360) * e) * altura; ocupa(q[0], q[1], r, r); } }
    for (const p of pinos) { const q = naTela(p.g.position, p.g.position.y + 0.55 * p.g.scale.x, largura, altura); if (q) ocupa(q[0], q[1] - 12, p.meio * 2 + 14, 84); if (p.placa) ocupa(p.placa[0], p.placa[1] - 14, p.meio * 2 + 14, 36); }
    for (const p of mostradas) if (p.nomes) for (const n of p.nomes) {
      if (!n.p) { n.p = p.malha.position.clone(); n.p.x += n.u * p.lado; n.p.z += n.v * p.lado; n.p.y = Math.max(0, p.h(n.u, n.v)) * rel; }
      const d = n.p.distanceTo(olho); if (d > max * (n.tipo === 'rua' && n.pr > 4 ? 0.6 : 1)) continue; const a = placas.get(n.texto); cands.push([n.pr + d / max * 2.2 - (a && !a.sai ? 0.9 : 0), n]);
    }
    cands.sort((a, b) => a[0] - b[0]); const fica = new Set();
    for (const [, n] of cands) { if (fica.size >= MAX_NOMES) break; if (fica.has(n.texto)) continue; const q = naTela(n.p, n.p.y, largura, altura); if (!q) continue; const l = n.texto.length * (n.tipo === 'cidade' || n.tipo === 'estado' || n.tipo === 'pais' ? 8.6 : 6.2) + 22; if (q[0] < l / 2 + 4 || q[0] > largura - l / 2 - 4 || q[1] < topoPainel + 16 || q[1] > altura - 34 || !livre(q[0], q[1], l, 26)) continue;
      ocupa(q[0], q[1], l, 26); fica.add(n.texto); let a = placas.get(n.texto);
      if (!a) { const el = document.createElement('span'); el.className = 'nome-vivo is-' + n.tipo; el.textContent = n.texto; el.setAttribute('aria-hidden', 'true'); o.cartao.appendChild(el); placas.set(n.texto, a = { el }); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-vista'))); }
      else if (a.sai) { a.sai = 0; a.el.classList.add('is-vista'); } a.p = n.p; }
    for (const [k, a] of placas) if (!fica.has(k)) { if (!a.sai) { a.sai = agora; a.el.classList.remove('is-vista'); } else if (agora - a.sai > 0.4) { a.el.remove(); placas.delete(k); } }
  }
  function moveNomes(largura, altura) { for (const a of placas.values()) { const q = naTela(a.p, a.p.y, largura, altura); if (q && q[1] > topoPainel + 8) a.el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-50%)`; else a.el.classList.remove('is-vista'); } }
  /** Onde termina o painel de cima (progresso e botões): nome de pino não fica atrás dele. */
  function medePainel(tempo, altura) {
    if (tempo - painelEm > 0.5 || !painel) { painelEm = tempo; const u = o.cartao.querySelector('.map-ui'); painel = u ? Math.max(0, u.getBoundingClientRect().bottom - o.cartao.getBoundingClientRect().top) : 0; if (painel > altura * 0.6) painel = altura * 0.6; for (const p of pinos) p.meio = p.el.offsetWidth / 2; }
  }
  /** Rota inteira: distância e deslocamento da câmera para a fita, o animal, os corações e os nomes caberem na área livre (fora do painel e dos créditos). */
  function enquadra(dt, tempo, largura, altura, bicho) {
    medePainel(tempo, altura);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    const cabe = (x, y, z, lado, cima) => { tmp.set(x, y, z).multiplyScalar(U).project(cam); const px = (tmp.x + 1) / 2 * largura, py = (1 - tmp.y) / 2 * altura; x0 = Math.min(x0, px - lado); x1 = Math.max(x1, px + lado); y0 = Math.min(y0, py - cima); y1 = Math.max(y1, py); };
    for (const p of pinos) { const q = p.g.position; cabe(q.x, q.y, q.z, 6, 0); cabe(q.x, q.y + 0.86 * p.g.scale.x, q.z, p.meio, 28); }
    for (let i = 0; i <= FN; i += Math.max(1, FN >> 4)) { const q = mundo(merc(...o.bez(i / FN))); cabe(q.x, q.y, q.z, 6, 6); }
    cabe(pos.x, pos.y, pos.z, 16, 0); cabe(pos.x, pos.y + bicho, pos.z, 16, 0);
    const topo = painel + 10, pe = 34, lado = 14, som = altura < 320 ? 50 : 0, livreY = Math.max(60, altura - topo - pe), k = o.reduzido ? 1 : 1 - Math.exp(-dt * 5);
    const falta = Math.max((x1 - x0) / (largura - 2 * lado - som), (y1 - y0) / livreY);
    longe = preso(longe * (1 + (preso(falta, 0.5, 2) - 1) * k * 0.8), 0.3, 4);
    desvio.x = preso(desvio.x + ((largura + som) / 2 - (x0 + x1) / 2) / largura * 2 * k, -1, 1); desvio.y = preso(desvio.y - (topo + livreY / 2 - (y0 + y1) / 2) / altura * 2 * k, -1, 1);
  }
  const cred = document.createElement('small'); cred.className = 'credito-vivo'; o.cartao.appendChild(cred);
  function creditos() { if (!o.inventado) cred.textContent = `Relevo: Terrain Tiles (Tilezen), SRTM, GMTED, ETOPO1${fontes.size ? ' · Ruas: ' + [...fontes].join('; ') : ''}`; } creditos();

  // ---- vida em volta: sombra do animal, nuvens para quem voa, tufos para quem anda
  const sombra = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: softTex('soft'), color: 0x3a2018, transparent: true, opacity: 0.4, depthWrite: false, depthTest: false })); sombra.rotation.x = -PI / 2; sombra.renderOrder = -1; G.add(sombra);
  const soltos = [], perto = new THREE.Group(); G.add(perto); const acaso = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  if (o.voa) for (let i = 0; i < 9; i++) { const g = new THREE.Group(); for (let j = 0; j < 6; j++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex('soft'), color: 0xffffff, transparent: true, opacity: 0.5, depthWrite: false })); s.position.set((j / 5 - 0.5) * 1.5, Math.sin(j * 1.9) * 0.1, (acaso() - 0.5) * 0.4); s.scale.setScalar(0.65 + acaso() * 0.5); g.add(s); } const lado = i % 2 ? 1 : -1; soltos.push({ g, x: lado * (1.7 + acaso() * 2.6), y: 0.25 + acaso() * 1.5, z: acaso() * 12 - 6, vel: 0.55, vao: 12, op: 0.5 }); perto.add(g); }
  else { const lam = new THREE.ConeGeometry(0.016, 0.16, 4), mt = new THREE.MeshLambertMaterial({ color: 0x9fb46a }), mf = new THREE.MeshLambertMaterial({ color: 0xf08aa0 }), bola = new THREE.SphereGeometry(0.026, 10, 8);
    for (let i = 0; i < (o.leve ? 22 : 40); i++) { const g = new THREE.Group(); for (let j = 0; j < 4; j++) { const l = new THREE.Mesh(lam, mt); l.position.set((acaso() - 0.5) * 0.09, 0.07, (acaso() - 0.5) * 0.09); l.rotation.set((acaso() - 0.5) * 0.7, 0, (acaso() - 0.5) * 0.7); g.add(l); } if (i % 4 === 0) { const b = new THREE.Mesh(bola, mf); b.position.y = 0.16; g.add(b); } const lado = i % 2 ? 1 : -1; soltos.push({ g, x: lado * (0.34 + acaso() ** 1.6 * 1.9), y: 0, z: acaso() * 7 - 3.5, vel: 1, vao: 7 }); perto.add(g); } }

  // ---- câmera
  const cam = new THREE.PerspectiveCamera(36, 1, 0.1 * U, 160 * U); let geral = 0, alvoGeral = 0, giro = 0, giroV = 0, arrasta = null, longe = 1, desvio = { x: 0, y: 0 }, painel = 0, painelEm = 0, rumo = null, altoAgora = null, mergulho = 0;
  const tmpM = new THREE.Matrix4(), pos = V(), alvoP = V(), tmp = V(), tmp2 = V(), tmp3 = V(), pan = V();
  const tl = o.tela; tl.style.pointerEvents = 'auto'; tl.style.touchAction = 'pan-y'; tl.style.cursor = 'grab';
  /** A internet voltou: tenta já tudo o que tinha falhado. */
  const volta = () => { for (const p of pecas.values()) { p.volta = 0; if (p.ruasEm < Infinity) p.ruasEm = 0; } }; addEventListener('online', volta);
  const off = []; const ouve = (e, n, f) => { e.addEventListener(n, f); off.push(() => e.removeEventListener(n, f)); };
  ouve(tl, 'pointerdown', (e) => { arrasta = e.clientX; giroV = 0; tl.setPointerCapture && tl.setPointerCapture(e.pointerId); tl.style.cursor = 'grabbing'; });
  ouve(tl, 'pointermove', (e) => { if (arrasta === null) return; const d = (e.clientX - arrasta) * 0.007; arrasta = e.clientX; giro -= d; giroV = -d * 30; });
  for (const n of ['pointerup', 'pointercancel']) ouve(tl, n, () => { arrasta = null; tl.style.cursor = 'grab'; });
  const meio = V(), tam = V(); function medeRota() { const bx = new THREE.Box3(); for (const q of pts) bx.expandByPoint(q.p); bx.getCenter(meio); bx.getSize(tam); } medeRota();

  return {
    grupo: G, camera: cam, km, fog, get total() { return total; },
    /** A rota mudou (caminho por terra pronto): redesenha a fita no novo traçado. */
    refaz() { traca(); medeRota(); rumo = null; altoAgora = null; },
    /** Ainda há mapa para chegar (ou alguém girando): depois da chegada, só para de desenhar quando isso acaba. */
    get ocupado() { if (baixando || fila.length || obras.length || ruasIndo || arrasta !== null || Math.abs(giroV) > 0.02) return true; for (const p of pecas.values()) if (p.uso === quadroN && (p.pronta ? p.ruasEm < Infinity && p.malha.visible : p.volta > agora)) return true; return false; },
    get geral() { return alvoGeral > 0.5; }, set geral(v) { alvoGeral = v ? 1 : 0; },
    /** 0..1: a câmera desce até o rosto do mensageiro, antes de trocar para o palco. */
    set mergulho(k) { mergulho = k; },
    ponto: (t) => { const p = mundo(merc(...o.bez(t))); return { x: p.x * 100, y: p.z * 100 }; },
    /** Coloca animal e câmera. `passo` = velocidade da passada (unidades por segundo) para o chão correr junto. */
    quadro(t, tempo, dt, { animal, passo = 0.6, largura, altura }) {
      t = preso(t, 0.5 / total, 1 - 0.85 / total); quadroN++; agora += Math.min(dt, 0.25); for (const r of obras.splice(0, 2)) r(); const m = merc(...o.bez(t)), d = 0.004, a = mundo(merc(...o.bez(Math.max(0, t - d)))), b = mundo(merc(...o.bez(Math.min(1, t + d)))), alvoRumo = Math.atan2(b.x - a.x, b.z - a.z);
      if (rumo === null) rumo = alvoRumo; rumo += Math.atan2(Math.sin(alvoRumo - rumo), Math.cos(alvoRumo - rumo)) * (1 - Math.exp(-dt * 2));
      geral += (alvoGeral - geral) * (o.reduzido ? 1 : 1 - Math.exp(-dt * 2.6)); if (Math.abs(alvoGeral - geral) < 0.002) geral = alvoGeral; const gk = suave(geral);
      const asp = largura / Math.max(1, altura), beira = Math.min(1, t / 0.06, (1 - t) / 0.06), voo = o.voa ? 0.16 + 0.72 * suave(preso(beira, 0, 1)) : 0;
      // rota inteira: a viagem cabe na tela e o animal cresce com a distância
      const fovY = cam.fov * PI / 180, dG = Math.max((tam.x / 2 * 1.16 + 1.6) / (Math.tan(fovY / 2) * asp), (tam.z / 2 * 1.3 + 2) / Math.tan(fovY / 2) * 1.12, 6) * longe, cresce = 1 + gk * preso(dG / 6.4 - 1, 0, 60);
      mundo(m).add(tmp.set(0, 0, 0)); pos.copy(mundo(m)); { const y = naFita(t); altoAgora = altoAgora === null ? y : altoAgora + (y - altoAgora) * (1 - Math.exp(-dt * 5)); pos.y = altoAgora; }
      animal.position.set(pos.x * U, (pos.y + voo * cresce + 0.01) * U, pos.z * U); animal.scale.setScalar(cresce);
      if (arrasta === null) { giro += giroV * dt; giroV *= Math.exp(-dt * 3); }
      // de trás e de lado, olhando para a frente: a estrada que falta ocupa o quadro. No fim a câmera dá a volta até o rosto.
      const az = rumo + PI * (0.86 - 0.58 * mergulho) + giro + (o.reduzido ? 0 : Math.sin(tempo * 0.09) * 0.1), r0 = (asp < 1.15 ? 5.0 : 4.3) * (1 - 0.48 * mergulho), el = (o.voa ? 0.56 : 0.46) - 0.24 * mergulho, frente = (o.voa ? 1.15 : 1.0) * (1 - mergulho);
      tmp.set(pos.x + Math.sin(az) * Math.cos(el) * r0, pos.y + voo + 0.25 + Math.sin(el) * r0, pos.z + Math.cos(az) * Math.cos(el) * r0); alvoP.set(pos.x + Math.sin(rumo) * frente, pos.y + voo * (0.55 + 0.45 * mergulho) + 0.34 * (0.6 + 0.4 * mergulho) + (asp < 1.15 ? 0.06 : 0.08), pos.z + Math.cos(rumo) * frente);
      if (gk > 0) { const inc = 0.5; const zc = meio.z - dG * (asp < 1.15 ? 0.09 : 0.045); tmp2.set(meio.x, Math.cos(inc) * dG, zc + Math.sin(inc) * dG); tmp.lerp(tmp2, gk); pan.set(meio.x, 0, zc); alvoP.lerp(pan, gk); }
      cam.position.copy(tmp).multiplyScalar(U); cam.aspect = asp; cam.near = (0.1 + gk * dG * 0.02) * U; cam.far = (160 + gk * dG * 3.2) * U; cam.lookAt(alvoP.x * U, alvoP.y * U, alvoP.z * U); cam.updateProjectionMatrix(); cam.projectionMatrix.elements[8] -= desvio.x * gk; cam.projectionMatrix.elements[9] -= desvio.y * gk; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); olho.copy(tmp); alcance = 27 + gk * (dG * 1.6); fog.near = (9 + gk * dG * 1.4) * U; fog.far = (25 + gk * dG * 2.4) * U; fitaU.fogD.value.set(fog.near, fog.far); // distância na cena já vem com a escala U
      const L = 0.17 * (1 + gk * Math.max(preso(dG / 16, 0, 2.4), dG * 0.042)); if (Math.abs(L - larg) > 0.01) { larg = L; refazFita = true; }
      if (quadroN % 6 === 1) atualizaPecas(); if (refazFita && quadroN % 4 === 0) pintaFita();
      const i = preso(t, 0, 1) * FN, i0 = Math.floor(i), i1 = Math.min(FN, i0 + 1); fitaU.feito.value = pts[i0].s + (pts[i1].s - pts[i0].s) * (i - i0); const v = o.reduzido ? 0 : passo * (1 - gk); fitaU.corre.value += v * dt;
      base.position.x = pos.x; base.position.z = pos.z; base.scale.setScalar(1 + gk * dG * 0.03); sombra.position.set(pos.x, pos.y + 0.02, pos.z); sombra.scale.setScalar((0.62 + voo * 0.35) * cresce); sombra.material.opacity = 0.42 - voo * 0.22;
      perto.position.set(pos.x, pos.y, pos.z); perto.rotation.y = alvoRumo; perto.visible = gk < 0.6;
      for (const s of soltos) { s.z -= v * s.vel * dt; if (s.z < -s.vao / 2) s.z += s.vao; const k = suave(preso((s.vao / 2 - Math.abs(s.z)) / 1.4, 0, 1)) * (1 - preso(gk * 2, 0, 1)); s.g.position.set(s.x, s.y, s.z); if (o.voa) for (const q of s.g.children) q.material.opacity = s.op * k; else { const c = Math.cos(alvoRumo), n = Math.sin(alvoRumo), h = chao([(pos.x + s.x * c + s.z * n) / K + M0[0], (pos.z - s.x * n + s.z * c) / K + M0[1]]); s.g.position.y = h - pos.y; s.g.scale.setScalar(h > 0.0015 ? Math.max(0.001, k) : 0.001); } }
      cam.updateMatrixWorld(); medePainel(tempo, altura); if (gk > 0) enquadra(dt, tempo, largura, altura, voo * cresce + 0.75 * cresce); else { longe = 1; desvio.x = desvio.y = 0; } pinos.forEach((p, n) => { p.cora.rotation.y = Math.atan2(olho.x - p.g.position.x, olho.z - p.g.position.z) + Math.sin(tempo * 0.8 + n) * 0.6; p.cora.position.y = 0.52 + Math.sin(tempo * 1.6 + n) * 0.02; p.g.scale.setScalar(1 + gk * preso(dG / 9 - 1, 0, 40)); const s = p.g.scale.x; const junto = gk * suave(preso(1.6 - Math.hypot(p.g.position.x - pos.x, p.g.position.z - pos.z) / cresce, 0, 1)); tmp.set(p.g.position.x, p.g.position.y + Math.max(0.86 * s, (voo + 1.05) * cresce * junto), p.g.position.z).multiplyScalar(U).project(cam); const vis = tmp.z < 1 && Math.abs(tmp.x) < 0.98 && Math.abs(tmp.y) < 0.98 && olho.distanceTo(p.g.position) < fog.far / U * 0.7; p.placa = vis ? [preso((tmp.x + 1) / 2 * largura, p.meio + 8, largura - p.meio - 8), (1 - tmp.y) / 2 * altura] : null; p.el.style.opacity = vis && (!p.placa || p.placa[1] > painel + 26) ? 1 : 0; if (vis) p.el.style.transform = `translate(${preso((tmp.x + 1) / 2 * largura, p.meio + 8, largura - p.meio - 8).toFixed(1)}px,${((1 - tmp.y) / 2 * altura).toFixed(1)}px) translate(-50%,-100%)`; });
      if (!o.inventado) { if (quadroN % 12 === 5) escolheNomes(gk, { p: pos, y: pos.y + voo * cresce, cresce }, largura, altura); moveNomes(largura, altura); }
      return { rumo: alvoRumo, cresce };
    },
    estado: () => ({ bons, ruins, ruas, pecas: pecas.size, na_tela: mostradas.length, baixando, zFino, compr, km }),
    dispose() { vivo = false; off.forEach((f) => f()); for (const p of pinos) p.el.remove(); for (const a of placas.values()) a.el.remove(); placas.clear(); removeEventListener('online', volta); cred.remove(); tl.style.pointerEvents = tl.style.touchAction = tl.style.cursor = ''; o.cena.remove(G); G.traverse((x) => { x.geometry && x.geometry.dispose(); const m = x.material; m && [m].flat().forEach((k) => { k.map && k.map !== softTex('soft') && k.map.dispose(); k.dispose(); }); }); pecas.clear(); alturas.clear(); },
  };
}
