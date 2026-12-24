/* eslint-disable */
// @ts-nocheck
// Campo: relevo, relva, flores e caminho. O relevo é uma conta só, escrita em JS e em GLSL,
// então o animal, a câmera e cada fio de grama enxergam exatamente o mesmo chão.
import * as THREE from 'three';
import { comAr } from './ceu.js';
import { semente, suave, preso, lerp } from './util.js';

const sm = (a, b, x) => suave(preso((x - a) / (b - a)));
/** Eixo do caminho: x em função de z. */
export const caminhoX = (z) => 1.5 * Math.sin(z * 0.13) + 0.8 * Math.sin(z * 0.051 + 1);
export const LAGO = { x: -6.4, z: 7.5, rx: 7.6, rz: 6.4, nivel: -0.09 };
export const distLago = (x, z) => { const a = (x - LAGO.x) / LAGO.rx, b = (z - LAGO.z) / LAGO.rz, an = Math.atan2(b, a); return Math.hypot(a, b) * (1 + 0.07 * Math.sin(an * 3 + 0.6) + 0.045 * Math.sin(an * 5 + 2)); };
export function altura(x, z) {
  const d = Math.abs(x - caminhoX(z)); let h = 0.15 * Math.sin(x * 0.42 + 1.3) * Math.cos(z * 0.31) + 0.06 * Math.sin(x * 1.1 + z * 0.8) + 0.05;
  h += sm(8, 48, d) * (5.4 + 3.4 * Math.sin(x * 0.055 + z * 0.03 + 0.7) + 2.3 * Math.sin(z * 0.08 - x * 0.02)); h *= sm(0.3, 1.8, d);
  const l = distLago(x, z); return l < 1.35 ? lerp(-0.62, h, sm(0.62, 1.16, l)) : h;
}
/** Direção do caminho em z (animal andando para -z). */
export const rumoCaminho = (z) => { const e = 0.05; return Math.atan2(caminhoX(z - e) - caminhoX(z + e), -2 * e); };

export const GLSL_CHAO = /* glsl */ `
float cR2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float cN2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( cR2( i ), cR2( i + vec2( 1., 0. ) ), f.x ), mix( cR2( i + vec2( 0., 1. ) ), cR2( i + 1. ), f.x ), f.y ); }
float camX( float z ) { return 1.5 * sin( z * .13 ) + .8 * sin( z * .051 + 1. ); }
float dLago( vec2 p ) { vec2 q = ( p - vec2( ${LAGO.x.toFixed(2)}, ${LAGO.z.toFixed(2)} ) ) / vec2( ${LAGO.rx.toFixed(2)}, ${LAGO.rz.toFixed(2)} ); float an = atan( q.y, q.x ); return length( q ) * ( 1. + .07 * sin( an * 3. + .6 ) + .045 * sin( an * 5. + 2. ) ); }
float alturaChao( vec2 p ) { float d = abs( p.x - camX( p.y ) ), h = .15 * sin( p.x * .42 + 1.3 ) * cos( p.y * .31 ) + .06 * sin( p.x * 1.1 + p.y * .8 ) + .05;
  h += smoothstep( 8., 48., d ) * ( 5.4 + 3.4 * sin( p.x * .055 + p.y * .03 + .7 ) + 2.3 * sin( p.y * .08 - p.x * .02 ) ); h *= smoothstep( .3, 1.8, d ); float l = dLago( p ); return l < 1.35 ? mix( -.62, h, smoothstep( .62, 1.16, l ) ) : h; }
float mascCaminho( vec2 p ) { float n = cN2( p * 2.6 ) * .6 + cN2( p * 7.1 ) * .4; return ( 1. - smoothstep( .3, .52, abs( p.x - camX( p.y ) ) + ( n - .5 ) * .34 ) ) * smoothstep( -38.4, -37.8, p.y ); }
float mascMargem( vec2 p ) { return 1. - smoothstep( 1., 1.1, dLago( p ) + ( cN2( p * 3.1 ) - .5 ) * .07 ); }
vec3 corRelva( vec2 p ) { float a = cN2( p * .21 + 3. ), b = cN2( p * .83 + 11. ), c = cN2( p * 3.3 ); vec3 k = mix( uRelA, uRelB, smoothstep( .25, .8, a * .6 + b * .4 ) ); k = mix( k, uRelC, smoothstep( .45, .95, b * .7 + c * .3 ) * .55 ); return k; }
`;
const cor = (h) => new THREE.Color(h);
export const CORES_RELVA = { dia: ['#86b85a', '#5f9c56', '#c3d274'], tarde: ['#9dba55', '#71994c', '#dccb68'], entardecer: ['#94a05c', '#66794f', '#d6b36a'] };

export function criarTerreno(ceuU, { baixo = false, leve = false, R: raioPerto = 5.2 } = {}) {
  const G = new THREE.Group(), U = { uRelA: { value: cor(CORES_RELVA.dia[0]) }, uRelB: { value: cor(CORES_RELVA.dia[1]) }, uRelC: { value: cor(CORES_RELVA.dia[2]) }, uTerra: { value: cor('#e6cda0') }, uTempo: ceuU.uTempo, uFoco: { value: new THREE.Vector2() }, uSolDir: ceuU.uSolDir, uLuz: ceuU.uLuz, uForca: ceuU.uForca, uPes: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uVento: { value: 1 } };
  // chão: malha densa perto do caminho e larga ao longe
  const N = leve ? 110 : baixo ? 150 : 220, g = new THREE.PlaneGeometry(1, 1, N, N), P = g.attributes.position, esp = (u, a, b) => Math.sign(u) * (a * Math.abs(u) + b * Math.abs(u) ** 3.2);
  for (let i = 0; i < P.count; i++) { const x = esp(P.getX(i) * 2, 24, 116), z = esp(P.getY(i) * 2, 42, 98) - 20; P.setXYZ(i, x, altura(x, z), z); } { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a; } } g.computeVertexNormals();
  const mc = new THREE.MeshLambertMaterial({ color: '#fff' });
  mc.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = 'varying vec3 vCh;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCh = position;');
    s.fragmentShader = 'varying vec3 vCh; uniform vec3 uRelA, uRelB, uRelC, uTerra;\n' + GLSL_CHAO + s.fragmentShader.replace('#include <map_fragment>', `
      vec2 q = vCh.xz; float pc = mascCaminho( q ), mg = mascMargem( q ), fibra = cN2( q * 46. ) * .5 + cN2( q * vec2( 90., 31. ) ) * .5, perto = 1. - smoothstep( 6., 26., length( vCh - cameraPosition ) );
      vec3 rl = corRelva( q ) * mix( 1., .62 + .5 * fibra, perto ), tr = uTerra * ( .86 + .2 * cN2( q * 5. ) + .1 * ( fibra - .5 ) * perto );
      { vec2 gp = q * 17.; vec2 ip = floor( gp ), fp = fract( gp ) - .5; float hp = cR2( ip + 3. ); vec2 op = ( vec2( cR2( ip + 7. ), cR2( ip + 13. ) ) - .5 ) * .5; float rp = .1 + .16 * hp, dp = length( ( fp - op ) * vec2( 1., 1.25 ) ); float pd = ( 1. - smoothstep( rp - .05, rp + .03, dp ) ) * step( .62, hp ) * perto; tr = mix( tr * ( 1. - .22 * ( 1. - smoothstep( rp, rp + .16, dp ) ) * step( .62, hp ) * perto ), uTerra * mix( vec3( .8, .78, .78 ), vec3( 1.02, 1., .98 ), cR2( ip ) ), pd * .8 ); } diffuseColor.rgb = mix( rl, tr, max( pc, mg ) ); diffuseColor.rgb = mix( diffuseColor.rgb, uTerra * vec3( .55, .62, .58 ), smoothstep( -.02, -.3, vCh.y ) );`); };
  mc.customProgramCacheKey = () => 'chao'; comAr(mc, ceuU); const chao = new THREE.Mesh(g, mc); chao.receiveShadow = true; chao.name = 'Chao'; G.add(chao);
  // relva: touceiras que acompanham a câmera (o campo é infinito para quem olha)
  const touceira = (fios, seg, semear) => { const r = semente(semear), p = [], h = [], ix = [], bs = []; for (let f = 0; f < fios; f++) { const a = r() * 6.283, d = Math.sqrt(r()) * 0.075, x = Math.cos(a) * d, z = Math.sin(a) * d, an = r() * 6.283, alt = 0.62 + r() * 0.55, curva = 0.25 + r() * 0.6, base = p.length / 3;
      for (let j = 0; j <= seg; j++) { const k = j / seg, w = (j === seg ? 0 : 1 - k * k * 0.72) * 0.5; for (const s of j === seg ? [0] : [-1, 1]) { p.push(Math.cos(an) * w * s, k, Math.sin(an) * w * s); h.push(k, alt, curva, an); bs.push(x, z); } }
      for (let j = 0; j < seg; j++) { const b = base + j * 2; if (j === seg - 1) ix.push(b, b + 1, b + 2); else ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('aFio', new THREE.Float32BufferAttribute(h, 4)); q.setAttribute('aBase', new THREE.Float32BufferAttribute(bs, 2)); q.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(p.length / 3).fill([0, 1, 0]).flat(), 3)); q.setIndex(ix); return q; };
  const camada = (nome, lado, n, fios, seg, larg, alt, corte) => { const q = touceira(fios, seg, nome === 'perto' ? 3 : 8), r = semente(nome === 'perto' ? 31 : 77), a = new Float32Array(n * 4), M = Math.ceil(Math.sqrt(n)); for (let i = 0; i < n; i++) { a[i * 4] = ((i % M) + r()) / M * lado; a[i * 4 + 1] = (Math.floor(i / M) + r()) / M * lado; a[i * 4 + 2] = r(); a[i * 4 + 3] = r() * 6.283; } q.setAttribute('aLugar', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = n;
    const m = new THREE.MeshLambertMaterial({ color: '#fff', side: THREE.DoubleSide }), u = { ...U, uLado: { value: lado }, uFio: { value: new THREE.Vector4(larg, alt, corte[0], corte[1]) }, uFura: { value: nome === 'perto' ? 0 : lado } };
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = `attribute vec4 aFio, aLugar; attribute vec2 aBase; uniform vec2 uFoco; uniform float uLado, uTempo, uVento; uniform vec4 uFio, uPes[ 3 ]; uniform vec3 uRelA, uRelB, uRelC; varying vec3 vCor; varying float vK;\n` + GLSL_CHAO + s.vertexShader.replace('#include <begin_vertex>', `
        vec2 b0 = aLugar.xy; b0 += uLado * floor( ( uFoco - b0 ) / uLado + .5 ); float cg = cos( aLugar.w ), sg = sin( aLugar.w ); mat2 gi = mat2( cg, sg, -sg, cg ); vec2 raizF = b0 + gi * aBase * ( uFio.y / .13 );
        // touceira fora da tela: sai antes das contas de relevo e vento (são três em cada quatro)
        vec4 tl = projectionMatrix * viewMatrix * vec4( b0.x, 0., b0.y, 1. ); if ( tl.w < -.8 || abs( tl.x ) > max( tl.w, 0. ) + .5 * projectionMatrix[ 0 ][ 0 ] + abs( projectionMatrix[ 2 ][ 0 ] ) * .5 || distance( b0, uFoco ) > uFio.w + .3 ) { gl_Position = vec4( 2., 2., 2., 1. ); return; }
        float df = distance( raizF, uFoco ), some = ( 1. - smoothstep( uFio.w * .72, uFio.w, df ) ) * smoothstep( uFio.z, uFio.z * 1.35 + .001, df ), k = aFio.x, md = mascCaminho( raizF ), ml = mascMargem( raizF );
        float viv = .72 + .56 * cN2( raizF * .7 + 5. ), al = uFio.y * aFio.y * viv * some * ( 1. - smoothstep( .05, .6, max( md, ml ) ) ) * ( .8 + .4 * aLugar.z );
        vec2 lado = gi * position.xz, cd = gi * vec2( cos( aFio.w + 1.57 ), sin( aFio.w + 1.57 ) ); float on = sin( uTempo * 1.7 - raizF.x * 1.1 - raizF.y * .7 ) * .5 + .5, rj = cN2( raizF * .45 - vec2( uTempo * .55, uTempo * .3 ) );
        vec2 v = vec2( .8, .45 ) * ( rj * .75 + on * .18 ) * uVento + cd * aFio.z; float fr = 0.; for ( int i = 0; i < 3; i++ ) { vec2 e = raizF - uPes[ i ].xy; float q = ( 1. - smoothstep( uPes[ i ].z * .35, uPes[ i ].z, length( e ) ) ) * uPes[ i ].w; v += normalize( e + 1e-4 ) * q * 2.2; fr = max( fr, q ); }
        al *= 1. - fr * .62; vec3 transformed = vec3( raizF.x, alturaChao( raizF ) - .006, raizF.y ); transformed.xz += lado * uFio.x * step( 1e-3, al ) * mix( 1., 1.9, smoothstep( 3., 14., df ) ) + v * al * k * k * .62; transformed.y += al * k * ( 1. - .22 * dot( v, v ) * k * .5 );
        vCor = corRelva( raizF ) * mix( .6, 1.22, k ) * ( .9 + .2 * aLugar.z ); vK = k;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize( vec3( cos( aLugar.w + aFio.w ) * .32, 1., sin( aLugar.w + aFio.w ) * .32 ) );');
      s.fragmentShader = 'varying vec3 vCor; varying float vK; uniform vec3 uLuz; uniform float uForca;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = vCor;').replace('#include <opaque_fragment>', ` { vec3 dv = normalize( vMundoAr - cameraPosition ); float tr = pow( max( dot( dv, uSolDir ), 0. ), 3. ) * vK; outgoingLight += vCor * uLuz * uForca * tr * .34; }\n#include <opaque_fragment>`).replace('vec3 normal = normalize( vNormal );', 'vec3 normal = normalize( vNormal );'); };
    m.customProgramCacheKey = () => 'relva'; comAr(m, ceuU); const k = new THREE.Mesh(q, m); k.frustumCulled = false; k.receiveShadow = true; k.name = 'Relva_' + nome; k.userData.max = n; G.add(k); return k; };
  const perto = camada('perto', raioPerto * 2, leve ? 3000 : baixo ? 5200 : 13000, baixo ? 5 : 7, 3, 0.0125, 0.125, [0, raioPerto]), longe = camada('longe', 34, leve ? 4200 : baixo ? 7000 : 18000, leve ? 4 : 5, 2, leve ? 0.034 : 0.026, 0.15, [raioPerto * 0.68, 17]);
  return { grupo: G, U, chao, perto, longe,
    foco(x, z) { U.uFoco.value.set(x, z); },
    /** Animais que abrem a relva ao passar: [x, z, raio, força]. */
    pes(i, x, z, raio = 0.34, f = 1) { U.uPes.value[i].set(x, z, raio, f); },
    cores(a, b, k) { const A = CORES_RELVA[a], B = CORES_RELVA[b]; ['uRelA', 'uRelB', 'uRelC'].forEach((n, i) => U[n].value.set(A[i]).lerp(cor(B[i]), k)); },
    detalhe(k) { perto.geometry.instanceCount = Math.round(perto.userData.max * k); longe.geometry.instanceCount = Math.round(longe.userData.max * k); },
    dispose() { G.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); } };
}

// ---------- flores ----------
function flor(tipo) {
  const p = [], n = [], c = [], h = [], ix = []; const V = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3();
  const tri = (a, b, d, cor_, alt) => { A.subVectors(b, a); B.subVectors(d, a); V.crossVectors(A, B).normalize(); if (V.y < 0) V.negate(); for (const q of [a, b, d]) { p.push(q.x, q.y, q.z); n.push(V.x * 0.5, V.y * 0.5 + 0.7, V.z * 0.5); c.push(cor_); h.push(alt ?? 1); } };
  const v = (x, y, z) => new THREE.Vector3(x, y, z); // cor: 0 caule · 1 pétala · 2 miolo · 3 pétala clara
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 6.283, b = ((i + 1) / 3) * 6.283, r = 0.018; const P0 = v(Math.cos(a) * r, 0, Math.sin(a) * r), P1 = v(Math.cos(b) * r, 0, Math.sin(b) * r), P2 = v(Math.cos(a) * r * 0.7, 1, Math.sin(a) * r * 0.7), P3 = v(Math.cos(b) * r * 0.7, 1, Math.sin(b) * r * 0.7); for (const [x, y, z] of [[P0, P1, P2], [P1, P3, P2]]) for (const q of [x, y, z]) { p.push(q.x, q.y, q.z); n.push(q.x * 20, 0.6, q.z * 20); c.push(0); h.push(q.y); } }
  for (const s of [1, -1]) tri(v(0, 0.3, 0), v(s * 0.16, 0.52, 0.05), v(s * 0.13, 0.42, -0.06), 0, 0.4);
  const petala = (an, comp, larg, sobe, y0, cr) => { const u = v(Math.cos(an), 0, Math.sin(an)), w = v(-u.z, 0, u.x), q = (k, s) => v(u.x * comp * k + w.x * larg * s, y0 + sobe * k * k, u.z * comp * k + w.z * larg * s), O = q(0.08, 0), a = q(0.55, 0.42), b = q(0.55, -0.42), e = q(0.86, 0.36), f = q(0.86, -0.36), g = q(1, 0), m = q(0.6, 0); m.y -= 0.02; tri(O, a, m, cr); tri(O, m, b, cr); tri(m, a, e, cr); tri(m, f, b, cr); tri(m, e, g, 3); tri(m, g, f, 3); };
  const miolo = (r, y, alt, cr) => { const k = 6; for (let i = 0; i < k; i++) { const a = (i / k) * 6.283, b = ((i + 1) / k) * 6.283, q = (t, s, yy) => v(Math.cos(t) * r * s, y + yy, Math.sin(t) * r * s); tri(q(a, 1, 0), q(b, 1, 0), q(a, 0.7, alt * 0.75), cr); tri(q(b, 1, 0), q(b, 0.7, alt * 0.75), q(a, 0.7, alt * 0.75), cr); tri(q(a, 0.7, alt * 0.75), q(b, 0.7, alt * 0.75), v(0, y + alt, 0), cr); } };
  if (tipo === 0) { for (let i = 0; i < 8; i++) petala((i / 8) * 6.283, 0.27, 0.2, 0.05, 1, 1); miolo(0.09, 1.0, 0.07, 2); }
  else if (tipo === 1) { for (let i = 0; i < 6; i++) petala((i / 6) * 6.283, 0.17, 0.32, 0.3, 0.98, 1); for (let i = 0; i < 3; i++) petala((i / 3) * 6.283 + 0.5, 0.11, 0.28, 0.32, 0.99, 3); }
  else for (let j = 0; j < 17; j++) { const k = j / 16, a = j * 2.39996, r = 0.062 * (1 - k * 0.72), R = 0.075 * (1 - k * 0.55), c0 = v(Math.cos(a) * r, 0.5 + k * 0.62, Math.sin(a) * r), fx = c0.clone().setY(0).normalize(); // cada flósculo é um octaedro arredondado pela normal
      const q = [v(1, 0, 0), v(0, 0, 1), v(-1, 0, 0), v(0, 0, -1)], poe = (d) => { p.push(c0.x + d.x * R * 0.8, c0.y + d.y * R, c0.z + d.z * R * 0.8); const m = d.clone().multiplyScalar(0.7).add(fx).add(v(0, 0.5, 0)).normalize(); n.push(m.x, m.y, m.z); c.push(d.y > 0.5 ? 3 : 1); h.push(1); }; for (let i = 0; i < 4; i++) for (const e of [1, -1]) { poe(v(0, e, 0)); poe(q[i]); poe(q[(i + 1) % 4]); } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); const cc = new Float32Array(c.length * 2); c.forEach((q, i) => { cc[i * 2] = q; cc[i * 2 + 1] = h[i]; }); g.setAttribute('aParte', new THREE.BufferAttribute(cc, 2)); return g;
}
/** lista: [x, z, altura, corPétala, giro, y?] · tipo 0 margarida, 1 tulipa, 2 lavanda */
export function criarFlores(tipo, lista, ceuU, terU) {
  const g = flor(tipo), n = lista.length, a = new Float32Array(n * 4), b = new Float32Array(n * 4), K = new THREE.Color(); lista.forEach(([x, z, alt, k, gi, y], i) => { a.set([x, y ?? altura(x, z), z, alt], i * 4); K.set(k); b.set([K.r, K.g, K.b, gi], i * 4); });
  g.setAttribute('aOnde', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aCor', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = n;
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uTempo: ceuU.uTempo, uPes: terU.uPes, uSolDir: ceuU.uSolDir, uLuz: ceuU.uLuz, uForca: ceuU.uForca });
    s.vertexShader = 'attribute vec4 aOnde, aCor; attribute vec2 aParte; uniform float uTempo; uniform vec4 uPes[ 3 ]; varying vec3 vCor;\n' + s.vertexShader.replace('#include <begin_vertex>', `float cg = cos( aCor.w ), sg = sin( aCor.w ), S = aOnde.w; vec3 q = position; float cb = step( .9, q.y ) ; q.xz *= mix( 1., .62 + .5 * fract( aCor.w * 3.7 ), cb ); q.xz = mat2( cg, sg, -sg, cg ) * q.xz; float cai = .16 + .12 * sin( aCor.w * 5. ); q.y -= max( 0., q.y - .95 ) * 0.; q.yz = q.y > .9 ? vec2( 1. + ( q.y - 1. ) * cos( cai * 2. ) - q.z * sin( cai * 2. ), q.z * cos( cai * 2. ) + ( q.y - 1. ) * sin( cai * 2. ) ) : q.yz;
        vec2 v = vec2( .8, .45 ) * ( .1 + .13 * sin( uTempo * 1.9 - aOnde.x * 1.1 - aOnde.z * .7 + aCor.w ) ); for ( int i = 0; i < 3; i++ ) { vec2 e = aOnde.xz - uPes[ i ].xy; v += normalize( e + 1e-4 ) * ( 1. - smoothstep( uPes[ i ].z * .4, uPes[ i ].z, length( e ) ) ) * uPes[ i ].w; }
        vec3 transformed = aOnde.xyz + q * S; float k2 = aParte.y * aParte.y; transformed.xz += v * S * k2; transformed.y -= dot( v, v ) * S * k2 * .4; vec3 pet = aCor.rgb; vCor = aParte.x < .5 ? vec3( .22, .42, .13 ) * ( .6 + .6 * aParte.y ) : aParte.x < 1.5 ? pet * .86 : aParte.x < 2.5 ? vec3( .95, .62, .12 ) : mix( pet, vec3( 1. ), .3 );`);
    s.fragmentShader = 'varying vec3 vCor; uniform vec3 uLuz; uniform float uForca;\n' + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = vCor;').replace('#include <opaque_fragment>', '{ vec3 dv = normalize( vMundoAr - cameraPosition ); outgoingLight += vCor * uLuz * uForca * pow( max( dot( dv, uSolDir ), 0. ), 2. ) * .22; }\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'flor'; comAr(m, ceuU); const k = new THREE.Mesh(g, m); k.frustumCulled = false; k.receiveShadow = true; k.name = 'Flores_' + tipo; return k;
}
