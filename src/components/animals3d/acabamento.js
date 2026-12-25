/* eslint-disable */
// @ts-nocheck
// Acabamento comum dos nove mensageiros. Mesma ideia do carro do Electro Car Ads: a forma aparece pela luz.
//  - luz de contorno que a cena colore conforme o céu;
//  - olhos com verniz; pele, casco, couro e bico com veludo discreto;
//  - pelo ou penugem em camadas (pelagem.js), quando o GLB traz a pelagem gravada;
//  - avião de feltro com metais dourados; tartaruga com casco acetinado.
import * as THREE from 'three';
import { criarPelagem, PELO } from './pelagem.js';

const VELUDO = {
  pigeon: ['#ffe3ea', 0.45], stork: ['#ffffff', 0.35], swan: ['#fff4f6', 0.4], horse: ['#ffc58a', 0.35],
  donkey: ['#f3e4d6', 0.35], turtle: ['#e9f3c0', 0.35], cat: ['#cfc2c4', 0.15], dog: ['#ffe2b4', 0.3], plane: null,
};

const RIM_PARS = 'uniform vec3 uContorno; uniform float uForca; uniform vec3 uDeOnde;\n';
const RIM = `
  { vec3 vv = normalize( vViewPosition ), ld = normalize( ( viewMatrix * vec4( uDeOnde, 0. ) ).xyz );
    float f = pow( 1. - clamp( dot( normal, vv ), 0., 1. ), 3.2 ), l = smoothstep( -.35, .8, dot( normal, ld ) );
    outgoingLight += uContorno * f * l * uForca * ( .3 + diffuseColor.rgb ); }
#include <opaque_fragment>`;

function comContorno(m, U, chave, extra) {
  const antes = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    antes && antes.call(m, sh, r); Object.assign(sh.uniforms, U);
    sh.fragmentShader = RIM_PARS + sh.fragmentShader.replace('#include <opaque_fragment>', RIM);
    if (extra) sh.fragmentShader = extra(sh);
  };
  m.customProgramCacheKey = () => 'contorno-' + chave;
  return m;
}
// olho desenhado no material: borda da íris, raios, pupila e brilhos sempre nítidos
const OLHO = { cat: ['#cfd05a', '#7f8a22', 0.6, 0.93, 1], dog: ['#7a431f', '#1c0d07', 0.74, 0.95, 0.5] };
function olho(m, id) {
  const [claro, escuro, pup, lim, forca] = OLHO[id]; const u = { uIrA: { value: new THREE.Color(claro) }, uIrB: { value: new THREE.Color(escuro) }, uIr: { value: new THREE.Vector3(pup, lim, forca) } };
  m.vertexColors = false; m.color.set('#ffffff'); m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform vec3 uIrA, uIrB, uIr; float brOlho;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 e = vUv * 2. - 1.; float rr = length( e ), an = atan( e.y, e.x ), w = fwidth( rr ) + .004;
      float raio = .5 + .5 * sin( an * 34. + 3. * sin( an * 9. ) ) * sin( an * 57. + 1.3 );
      vec3 ir = mix( uIrB, uIrA, smoothstep( .75, -.55, e.y ) * ( .72 + .4 * raio * smoothstep( uIr.x, uIr.y, rr ) ) ); ir *= mix( .55, 1., smoothstep( uIr.x, uIr.x + .16, rr ) );
      float iris = smoothstep( uIr.y + w, uIr.y - w - .035, rr ), pp = smoothstep( uIr.x + w, uIr.x - w, length( e * vec2( 1.02, .94 ) ) );
      diffuseColor.rgb = mix( vec3( .008, .006, .005 ), ir * uIr.z + ir * .15, iris * ( 1. - pp ) );
      float b1 = smoothstep( .245 + w, .245 - w, length( ( e - vec2( -.3, .4 ) ) * vec2( 1.08, .9 ) ) ), b2 = smoothstep( .1 + w, .1 - w, length( e - vec2( .33, -.36 ) ) ), b3 = smoothstep( .9, .2, length( ( e - vec2( .05, -.62 ) ) * vec2( .8, 1.9 ) ) );
      diffuseColor.rgb += uIrA * b3 * .16 * uIr.z; brOlho = max( b1, b2 * .85 );`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n diffuseColor.rgb *= 1. - brOlho; totalEmissiveRadiance += vec3( .96, .95, .92 ) * brOlho;'); };
  return m;
}
/** Feltro: fibras miúdas que quebram a cor lisa, presas ao modelo (sem mapa). */
function feltro(m, freq = 60, forca = 0.5) {
  m.onBeforeCompile = (sh) => { sh.vertexShader = 'varying vec3 vFel;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vFel = position;');
    sh.fragmentShader = `varying vec3 vFel; float hF( vec3 p ) { return fract( sin( dot( p, vec3( 127.1, 311.7, 74.7 ) ) ) * 43758.5453 ); }
      float nF( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( hF( i ), hF( i + vec3( 1., 0., 0. ) ), f.x ), mix( hF( i + vec3( 0., 1., 0. ) ), hF( i + vec3( 1., 1., 0. ) ), f.x ), f.y ), mix( mix( hF( i + vec3( 0., 0., 1. ) ), hF( i + vec3( 1., 0., 1. ) ), f.x ), mix( hF( i + vec3( 0., 1., 1. ) ), hF( i + 1. ), f.x ), f.y ), f.z ); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 q = vFel * ${freq.toFixed(1)}; float some = 1. - smoothstep( .5, 1.6, length( fwidth( q ) ) ); diffuseColor.rgb *= 1. + ( nF( q + nF( q * .5 ) * 3. ) * .6 + nF( q * vec3( 3., .9, 2.2 ) ) * .4 - .5 ) * ${forca.toFixed(2)} * some; }`); };
}
const ESC = (m) => { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox; return 1 / Math.max(b.max.y - b.min.y, 1e-6); };
const fisico = (a) => { const b = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(b, a); b.defines = { STANDARD: '', PHYSICAL: '' }; return b; };

/**
 * Dá o acabamento a uma cópia do modelo.
 * @param {THREE.Object3D} raiz  cópia (skeletonClone) do GLB
 * @param {string} id            mensageiro
 * @param {{baixo?: boolean, camadas?: number, msaa?: boolean, anisotropia?: number, ajuste?: object}} o
 */
export function acabar(raiz, id, o = {}) {
  const U = { uContorno: { value: new THREE.Color('#ffd9c4') }, uForca: { value: 0.55 }, uDeOnde: { value: new THREE.Vector3(-0.45, 0.75, -0.5).normalize() } };
  const v = VELUDO[id], mats = new Map(); let corpo = null;
  raiz.traverse((m) => { if (m.isSkinnedMesh && m.material.map && (!corpo || m.geometry.attributes.position.count > corpo.geometry.attributes.position.count)) corpo = m; });
  const temPelo = !!corpo?.geometry.attributes._pelo && o.camadas !== 0;
  raiz.traverse((m) => {
    if (!m.isMesh) return;
    const troca = (a) => {
      if (a.userData.palpebra) return a;
      if (mats.has(a)) return mats.get(a);
      let b = a; const ehOlho = /^(Eye|Olhos|Glint)/.test(a.name), textura = !!a.map, casco = id === 'turtle' && textura;
      if (a.isMeshStandardMaterial) {
        if (o.baixo) { b = a.clone(); if (id === 'plane' && /Navy|Pink|Blush|Heart/.test(a.name)) { b.roughness = 0.92; b.metalness = 0; feltro(b); } if (casco) b.roughness = Math.max(b.roughness, 0.75); }
        else if (ehOlho) { b = fisico(a); b.clearcoat = 1; b.clearcoatRoughness = 0.02; }
        else if (casco) { b = fisico(a); b.roughness = 1; feltro(b, 70 * ESC(m), 0.26); b.sheen = 0.3; b.sheenRoughness = 0.7; b.sheenColor = new THREE.Color('#e9f3c0'); }
        else if (id === 'plane') { b = fisico(a); if (/Navy|Pink|Blush|Heart/.test(a.name)) { b.roughness = 0.92; b.metalness = 0; b.sheen = 0.9; b.sheenRoughness = 0.5; b.sheenColor = new THREE.Color(/Navy/.test(a.name) ? '#8fa3d8' : '#ffe3ea'); feltro(b); } if (/Gold/.test(a.name)) { b.metalness = 1; b.roughness = 0.36; } }
        else if (v && (textura || /Clay|Feather|Wing/i.test(a.name))) { b = fisico(a); b.sheen = v[1]; b.sheenRoughness = 0.55; b.sheenColor = new THREE.Color(v[0]); }
        else b = a.clone();
        if (OLHO[id] && a.name === 'Olhos') olho(b, id);
        for (const k of ['map', 'normalMap', 'roughnessMap']) if (b[k]) b[k].anisotropy = o.anisotropia || 4;
        const pele = temPelo && (a === corpo.material || !!(m.isSkinnedMesh && m.geometry.attributes._pelo));
        // sob o pelo a pele escurece um pouco: é a sombra entre os fios
        comContorno(b, U, pele ? 'pele' : a.name === 'Olhos' ? 'olho' : id === 'plane' ? 'aviao-' + a.name : 'liso', pele && ((sh) => {
          sh.uniforms.uEsc2 = { value: ESC(m) }; sh.uniforms.uPele = { value: PELO[id]?.pele ?? 0.5 };
          sh.vertexShader = 'attribute vec4 _pelo, _pente; uniform float uEsc2; varying float vPl, vPena; varying vec2 vEst;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            vPl = _pelo.x; vPena = _pelo.x < .02 ? _pelo.z : 0.; vEst = vec2( dot( position, normalize( cross( normal, _pente.xyz + 1e-4 ) ) ), dot( position, _pente.xyz ) ) * uEsc2;`);
          return `uniform float uPele; varying float vPl, vPena; varying vec2 vEst;
            float h11( float p ) { return fract( sin( p * 127.1 ) * 43758.5453 ); }
            float estria( float s, float u ) { float i = floor( s ), f = fract( s ); f = f * f * ( 3. - 2. * f ); return mix( h11( i + floor( u ) * 7. ), h11( i + 1. + floor( u ) * 7. ), f ); }
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
            diffuseColor.rgb *= mix( .97, mix( uPele, max( uPele, .86 ), smoothstep( .3, .78, dot( diffuseColor.rgb, vec3( .3333 ) ) ) ), smoothstep( .02, .3, vPl ) );
            { float s = vEst.x * 260., some = 1. - smoothstep( .5, 1.4, fwidth( s ) ); diffuseColor.rgb *= 1. + ( estria( s, 0. ) * .65 + estria( s * 2.7, 1. ) * .35 - .5 ) * .3 * vPena * some; }`).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 1., smoothstep( .02, .2, vPl ) );');
        }));
        if (pele) b.sheen = 0;
      }
      mats.set(a, b); return b;
    };
    m.material = Array.isArray(m.material) ? m.material.map(troca) : troca(m.material);
  });
  const pelos = [];
  if (temPelo) {
    const alvos = []; raiz.traverse((m) => { if (m.isSkinnedMesh && m.geometry.attributes._pelo) alvos.push(m); });
    for (const m of alvos) { // asas dobradas usam a escala do corpo, para o fio ter o mesmo tamanho
      const h = (q) => { q.geometry.computeBoundingBox(); return q.geometry.boundingBox.max.y - q.geometry.boundingBox.min.y; }, esc = (q) => new THREE.Vector3().setFromMatrixScale(q.skeleton.boneInverses[0]).y;
      const p = criarPelagem(m, id, { camadas: o.camadas || (o.baixo ? 8 : 0), msaa: o.msaa !== false, ajuste: o.ajuste, alt: m === corpo ? 0 : (h(corpo) * esc(corpo)) / esc(m) });
      if (p) { p.dono = m; comContorno(p.material, U, 'pelo'); pelos.push(p); }
    }
  }
  const pelo = pelos[0] || null;
  const ant = new THREE.Vector3(), q = new THREE.Quaternion(), vel = new THREE.Vector3(); let pronto = false;
  return {
    corpo, U, pelo,
    contorno(cor, forca) { U.uContorno.value.set(cor); if (forca !== undefined) U.uForca.value = forca; },
    /** Brisa e inércia: o pelo fica para trás quando o animal acelera. `dt` em segundos. */
    tick(t, dt = 0) {
      if (!pelo) return; for (const p of pelos) { p.U.uTempo.value = t; if (p.dono !== corpo) p.malha.visible = p.dono.visible && p.ligado !== false; } if (!dt) return;
      corpo.skeleton.bones[0].getWorldPosition(vel); if (!pronto) { ant.copy(vel); pronto = true; }
      const d = vel.clone().sub(ant).divideScalar(Math.max(dt, 1 / 120)); ant.copy(vel); d.applyQuaternion(raiz.getWorldQuaternion(q).invert()).multiplyScalar(-0.32).clampLength(0, 0.75); for (const p of pelos) p.U.uVento.value.lerp(d, 1 - Math.exp(-dt * 7));
    },
    /** Camadas de pelo conforme a distância; 0 desliga. */
    detalhe(n) { for (const p of pelos) { p.camadas(n); p.ligado = n > 0; if (p.dono !== corpo && !p.dono.visible) p.malha.visible = false; } },
    dispose() { for (const b of mats.values()) b.dispose(); for (const p of pelos) p.dispose(); },
  };
}
