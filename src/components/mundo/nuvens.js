/* eslint-disable */
// @ts-nocheck
// Nuvens: sprites tirados de volumes simulados (modelagem/nuvens.py) com luz gravada em seis direções.
// Aqui o sol da cena escolhe quanto pesa cada direção, então a mesma nuvem serve do amanhecer à noite.
import * as THREE from 'three';
import { AR } from './ceu.js';

let texs = null;
/** Carrega os dois atlas uma única vez por página. */
export function atlasNuvens() {
  if (texs) return texs; const L = new THREE.TextureLoader(); const espera = [], abre = (u) => { let ok; espera.push(new Promise((k) => (ok = k))); const t = L.load(u, ok, undefined, ok); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 2; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
  texs = { a: abre('/env/nuvens_a.webp?v=1'), b: abre('/env/nuvens_b.webp?v=1') }; texs.pronto = Promise.all(espera); return texs;
}
/** Resolve quando os atlas chegaram (ou falharam). */
export const nuvensProntas = () => atlasNuvens().pronto;
/**
 * @param {Array<{x:number,y:number,z:number,s:number,t?:number,f?:number,e?:number}>} lista  posição, largura, tipo (0-7), espelho, estica
 * @param {object} U uniformes do céu (criarCeu().U)
 */
export function criarNuvens(lista, U, { perto = [2, 9], opacidade = 1, tufo = false } = {}) {
  const n = lista.length, g = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.instanceCount = n;
  const pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), par = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); const gir = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); gir.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aGira', gir); pos.setUsage(THREE.DynamicDrawUsage); par.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aPos', pos); g.setAttribute('aPar', par);
  const T = atlasNuvens(), u = { ...U, ta: { value: T.a }, tb: { value: T.b }, uPerto: { value: new THREE.Vector2(...perto) }, uOp: { value: opacidade }, uDesliza: { value: new THREE.Vector3() }, uTinta: { value: new THREE.Vector4(1, 1, 1, 0) } };
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `attribute vec4 aPos, aPar; attribute float aGira; uniform vec3 uDesliza, uSolDir; uniform vec2 uPerto; varying vec2 vUv, vCel; varying vec3 vL, vM; varying float vA, vSem, vBase;
      void main() { vBase = step( .5, abs( aPar.w ) ); vec3 c = aPos.xyz + uDesliza; vec4 cv = viewMatrix * vec4( c, 1. ); float s = aPos.w; vec3 dir = mat3( viewMatrix ) * uSolDir;
        // o sprite gira só um pouco com a câmera, para a base continuar deitada
        vec2 k = vec2( position.x * aPar.y, position.y ) * s * vec2( 1., aPar.z ); float cg = cos( aGira ), sg = sin( aGira ); cv.xy += vec2( k.x * cg - k.y * sg, k.x * sg + k.y * cg ); dir.xy = vec2( dir.x * cg + dir.y * sg, dir.y * cg - dir.x * sg ); vUv = uv; vCel = vec2( mod( aPar.x, 4. ), 1. - floor( aPar.x / 4. ) ); vSem = fract( aPar.x * 7.31 + aPos.x * .37 );
        vL = vec3( dir.x * aPar.y, dir.y, dir.z ); vM = ( inverse( viewMatrix ) * cv ).xyz; float d = -cv.z; vA = smoothstep( uPerto.x, uPerto.y, d ); gl_Position = projectionMatrix * cv; }`,
    fragmentShader: AR + /* glsl */ `uniform sampler2D ta, tb; uniform vec3 uLuz, uSomb, uChao, uNevoa; uniform float uForca, uAmb, uOp, uTempo; uniform vec4 uTinta; varying vec2 vUv, vCel; varying vec3 vL, vM; varying float vA, vSem, vBase;
      float h2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1., 0. ) ), f.x ), mix( h2( i + vec2( 0., 1. ) ), h2( i + 1. ), f.x ), f.y ); }
      void main() { if ( vA < .004 ) discard;
        // borda viva: o contorno ferve devagar
        vec2 w = vec2( n2( vUv * 7. + vSem * 31. + uTempo * .05 ), n2( vUv * 7. + 9. - uTempo * .04 ) ) - .5; w += ( vec2( n2( vUv * 19. + 3. ), n2( vUv * 19. + 17. ) ) - .5 ) * .45; vec2 e = clamp( vUv + w * .016, .004, .996 );
        vec2 u = ( e + vCel ) / vec2( 4., 2. ); vec4 A = texture2D( ta, u ); float a = A.a; if ( a < .004 ) discard; vec3 B = texture2D( tb, u ).rgb;
        vec3 L = normalize( vL ), p = max( L, 0. ), q = max( -L, 0. ); p *= p; q *= q; float sol = A.r * p.x + A.g * p.y + A.b * p.z + B.r * q.x + B.g * q.y + B.b * q.z;
        float fresta = pow( q.z, .5 ) * smoothstep( .75, .1, a ) * ( .45 + 1.1 * n2( vUv * 5. + vSem * 17. ) );   // contraluz: borda acesa, irregular
        float s2 = sol * sol * ( 1.6 - .6 * sol );
        vec3 c = uLuz * uForca * ( s2 * .46 + fresta * sol * .2 );
        c += mix( uSomb, uVeu, .22 ) * uAmb * ( .3 + .62 * A.g ) + uChao * uAmb * B.g * .16;
        c = mix( c, uTinta.rgb * ( .74 + .5 * sol + .16 * A.g ), uTinta.a );
        vec3 dv = vM - cameraPosition; float da = length( dv ), k = 1. - exp( -pow( max( 0., da - uNevoa.x * 2. ) / ( uNevoa.y * 2.4 ), 1.2 ) * 1.5 ); c = mix( c, corDoCeu( normalize( dv ) ), k );
        a = smoothstep( 0., 1., a * 1.15 ) * vA * uOp * mix( 1., smoothstep( .27, .47, vUv.y + w.x * .1 ), vBase ); gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4( gl_FragColor.rgb * a, a ); }` });
  // tufo de algodão: bola fofa desenhada no próprio material, sem base reta. Serve para rastro, poeira e fumaça.
  if (tufo) m.fragmentShader = AR + /* glsl */ `uniform vec3 uLuz, uSomb, uNevoa; uniform float uForca, uAmb, uOp, uTempo; uniform vec4 uTinta; varying vec2 vUv, vCel; varying vec3 vL, vM; varying float vA, vSem, vBase;
      float h2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1., 0. ) ), f.x ), mix( h2( i + vec2( 0., 1. ) ), h2( i + 1. ), f.x ), f.y ); }
      float alt( vec2 p ) { vec2 q = p + vSem * 23.; float n = n2( q * 1.7 + uTempo * .05 ) * .56 + n2( q * 3.7 + 4. ) * .29 + n2( q * 8.3 + 9. ) * .15; return 1. - dot( p, p ) * 1.5 + ( n - .5 ) * 1.05; }
      void main() { if ( vA < .004 ) discard; vec2 p = vUv * 2. - 1.; float h = alt( p ), a = smoothstep( 0., .5, h ) * smoothstep( 1., .8, length( p ) ); if ( a < .006 ) discard;
        vec3 N = normalize( vec3( ( h - alt( p + vec2( .07, 0. ) ) ) / .07 * .5, ( h - alt( p + vec2( 0., .07 ) ) ) / .07 * .5, .75 ) ), L = normalize( vL );
        float volta = smoothstep( -.95, .95, dot( N, L ) ), fino = 1. - smoothstep( .05, .95, h ), atras = max( 0., - L.z );
        vec3 c = uTinta.rgb * ( mix( uSomb * .9 + .22, vec3( 1. ), volta ) * ( .62 + .24 * uAmb ) + uLuz * ( volta * .16 + fino * atras * .5 ) );
        vec3 dv = vM - cameraPosition; float da = length( dv ), k = 1. - exp( -pow( max( 0., da - uNevoa.x * 2. ) / ( uNevoa.y * 2.4 ), 1.2 ) * 1.5 ); c = mix( c, corDoCeu( normalize( dv ) ), k ); a *= vA * uOp * uTinta.a;
        gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor = vec4( gl_FragColor.rgb * a, a ); }`;
  const malha = new THREE.Mesh(g, m); malha.frustumCulled = false; malha.renderOrder = 20; malha.name = 'Nuvens';
  const itens = lista.map((c, i) => ({ ...c, t: c.t ?? i % 8, f: c.f ?? (i * 7919) % 2 ? -1 : 1, e: c.e ?? 1, v: c.mar ? 1 : 0, d: 0 })), dir = new THREE.Vector3();
  let ox = 1e9, oy = 0, oz = 0;
  return { malha, itens, U: u,
    /** Reordena de trás para a frente quando a câmera anda. */
    ordenar(cam, forcar) { const p = cam.position; cam.getWorldDirection(dir); if (!forcar && (p.x - ox) ** 2 + (p.y - oy) ** 2 + (p.z - oz) ** 2 < 0.04) return; ox = p.x; oy = p.y; oz = p.z;
      for (const c of itens) c.d = (c.x - p.x) * dir.x + (c.y - p.y) * dir.y + (c.z - p.z) * dir.z; itens.sort((a, b) => b.d - a.d); let k = 0; for (const c of itens) { if (c.d < -c.s) continue; pos.setXYZW(k, c.x, c.y, c.z, c.s); par.setXYZW(k, c.t, c.f, c.e, c.v); gir.setX(k, c.g || 0); k++; } g.instanceCount = k; pos.needsUpdate = par.needsUpdate = gir.needsUpdate = true; },
    dispose() { g.dispose(); m.dispose(); } };
}
