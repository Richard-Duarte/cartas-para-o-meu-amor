/* eslint-disable */
// @ts-nocheck
// Pelagem em camadas ("shell fur"). O corpo é redesenhado N vezes, cada vez um pouco mais afastado da pele,
// e em cada camada só sobra a seção de cada fio. Uma única chamada de desenho: as camadas são instâncias.
//  - comprimento, penteado e mechas vêm gravados no GLB (modelagem/pelagem.mjs), vértice a vértice;
//  - os fios nascem numa grade 3D do próprio corpo, então não há emenda de textura;
//  - a luz usa o modelo de cabelo (Kajiya-Kay): brilho que corre ao longo do fio e luz que atravessa a ponta.
import * as THREE from 'three';

// comp: fio mais comprido (fração da altura do animal) · dens: fios por altura · mecha: quanto as pontas se juntam
// pele: quanto a pele escurece sob o pelo (pena branca quase nada, senão o vão entre os fios vira chiado)
// raiz: sombra no pé do fio · ponta: cor e força do clareado · brilho: intensidade do reflexo
export const PELO = {
  cat:    { comp: 0.034, dens: 300, mecha: 0.55, junta: 0.55, raiz: 0.5, ponta: ['#8a7a72', 0.12], brilho: 1.05, cam: 22, pele: 0.74 },
  dog:    { comp: 0.098, dens: 205, mecha: 0.95, junta: 0.95, raiz: 0.42, ponta: ['#ffe2b0', 0.46], brilho: 0.5, cam: 30, pele: 0.55 },
  horse:  { comp: 0.03, dens: 330, mecha: 0.3, junta: 0.45, raiz: 0.62, ponta: ['#ffd9a0', 0.16], brilho: 0.8, cam: 16, pele: 0.52 },
  donkey: { comp: 0.034, dens: 290, mecha: 0.55, junta: 0.6, raiz: 0.55, ponta: ['#fff3e2', 0.2], brilho: 0.45, cam: 18, pele: 0.52 },
  pigeon: { comp: 0.034, dens: 170, mecha: 0.75, junta: 0.8, raiz: 0.6, ponta: ['#fff7f2', 0.22], brilho: 0.4, cam: 20, pele: 0.72 },
  stork:  { comp: 0.0145, dens: 330, mecha: 0.6, junta: 0.65, raiz: 0.7, ponta: ['#ffffff', 0.2], brilho: 0.18, cam: 21, pele: 0.84 },
  swan:   { comp: 0.026, dens: 260, mecha: 0.6, junta: 0.7, raiz: 0.82, ponta: ['#ffffff', 0.3], brilho: 0.25, cam: 21, pele: 0.93 },
};
const MAX = 36;

const VERT_PARS = /* glsl */ `
attribute float aCamada; attribute vec4 _pelo; attribute vec4 _pente;
uniform float uN, uComp, uEsc, uTempo; uniform vec3 uVento;
varying float vK; varying vec3 vRest; varying vec4 vPelo; varying vec3 vFio;
`;
const VERT = /* glsl */ `
vec3 transformed = vec3( position );
{
  float k = 1. - aCamada / uN; vK = k; vPelo = _pelo; vRest = position * uEsc;
  float comp = uComp * _pelo.x, deita = _pelo.y; vec3 n = normalize( normal );
  vec3 brisa = uVento + vec3( sin( uTempo * 1.3 + vRest.y * 9. + vRest.z * 6. ), .25 * sin( uTempo * 1.9 + vRest.x * 11. ), cos( uTempo * 1.05 + vRest.y * 8. ) ) * .055;
  vec3 curva = _pente.xyz * deita * 1.05 + brisa;
  transformed += comp * ( n * k * ( 1. - .6 * deita * k ) + curva * k * k );
  vec3 T = n * ( 1. - 1.2 * deita * k ) + curva * 2. * k;
  #ifdef USE_SKINNING
    T = vec4( skinMatrix * vec4( T, 0. ) ).xyz;
  #endif
  vFio = normalMatrix * T;
}`;

const FRAG_PARS = /* glsl */ `
uniform float uDens, uMecha, uJunta, uRaiz, uPontaF, uBrilho, uCorte; uniform vec3 uPonta;
varying float vK; varying vec3 vRest; varying vec4 vPelo; varying vec3 vFio;
float peloTom; vec3 peloFio;
const mat3 ROT = mat3( .7071, .5, .5, -.5, .8536, -.1464, -.5, -.1464, .8536 );
vec3 h33( vec3 p ) { p = fract( p * vec3( .1031, .1030, .0973 ) ); p += dot( p, p.yxz + 33.33 ); return fract( ( p.xxy + p.yxx ) * p.zyx ); }
`;
const FRAG_MAP = /* glsl */ `
if ( vPelo.x < .025 ) discard;
{
  // de longe um pixel cobre vários fios: a variação entre eles vira média, senão o pelo chia
  float aa = clamp( length( fwidth( vRest * uDens ) ) * .55, .03, 12. ), longe = smoothstep( .55, 1.35, aa ), muito = smoothstep( 2.2, 6., aa );
  // a grade é girada e ondulada para os fios não ficarem em fila
  vec3 rst = ROT * vRest + .0065 * sin( vRest.yzx * 61. + 1.7 * sin( vRest.zxy * 37. ) );
  // submecha: poucos fios vizinhos que se encontram na ponta
  float fm = uDens * .15; vec3 cm = floor( rst * fm ), hc = mix( h33( cm + 17. ), vec3( .5 ), muito ), centro = ( cm + .5 + ( hc - .5 ) * .7 ) / fm;
  vec3 g = ( rst + ( rst - centro ) * vK * vK * uMecha ) * uDens, c = floor( g ), r = mix( h33( c ), vec3( .5 ), longe );
  float topo = mix( 1., .3 + .7 * smoothstep( 0., .75, vPelo.z ), uJunta ) * ( .55 + .45 * r.x ) * ( .78 + .22 * hc.x );
  float d = length( fract( g ) - .5 - ( r - .5 ) * .5 ), raio = .74 * sqrt( max( 0., 1. - vK / topo ) );
  float cob = min( 1., 4.19 * raio * raio * raio );
  float a = mix( smoothstep( raio + aa * .5, raio - aa * .5, d ), cob, smoothstep( .75, 1.6, aa ) );
  if ( a < uCorte ) discard;
  diffuseColor.a = a;
  peloTom = ( .84 + .32 * r.y ) * ( .9 + .2 * vPelo.w ); peloFio = r - .5;
}
#include <map_fragment>
{
  // pelo claro deixa a luz atravessar: a sombra na raiz é mais leve, senão o branco vira cimento
  float pe = clamp( vK / mix( 1., .55, vPelo.y ), 0., 1. ), claro = smoothstep( .3, .78, dot( diffuseColor.rgb, vec3( .3333 ) ) );
  diffuseColor.rgb *= mix( mix( uRaiz, max( uRaiz, .74 ), claro ), 1.06, pow( pe, .7 ) ) * mix( peloTom, 1. + ( peloTom - 1. ) * .55, claro );
  diffuseColor.rgb = mix( diffuseColor.rgb, uPonta * dot( diffuseColor.rgb, vec3( .5 ) ) + diffuseColor.rgb * .5, vK * vK * uPontaF * ( .4 + .9 * peloFio.z + .5 ) );
}`;
// nota: a luz direta troca a difusa dura por uma volta macia + dois lóbulos ao longo do fio
const LUZ = /* glsl */ `
#include <lights_physical_pars_fragment>
void RE_Direct_Pelo( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
  float nl = dot( geometryNormal, directLight.direction ), volta = smoothstep( -.42, 1., nl );
  vec3 T = normalize( normalize( vFio ) + peloFio * .55 ), H = normalize( directLight.direction + geometryViewDir );
  float th = dot( T, H ), th2 = dot( normalize( T + geometryNormal * .18 ), H );
  float s1 = pow( sqrt( max( 0., 1. - th * th ) ), 90. ), s2 = pow( sqrt( max( 0., 1. - th2 * th2 ) ), 18. );
  float atras = pow( max( 0., dot( - geometryViewDir, directLight.direction ) ), 3. ) * vK;
  vec3 luz = directLight.color * volta;
  reflectedLight.directDiffuse += luz * BRDF_Lambert( material.diffuseContribution ) + directLight.color * material.diffuseContribution * atras * .22;
  reflectedLight.directSpecular += luz * uBrilho * vK * ( s1 * .07 + s2 * .12 * material.diffuseContribution );
}
#undef RE_Direct
#define RE_Direct RE_Direct_Pelo
`;

/** Cria a malha de pelo do corpo. Devolve controles de detalhe, brisa e limpeza. */
export function criarPelagem(corpo, id, { camadas, msaa = true, ajuste, alt: alt0 } = {}) {
  const P = { ...PELO[id], ...ajuste }, g0 = corpo.geometry; if (!P.comp || !g0.attributes._pelo) return null;
  g0.computeBoundingBox(); const alt = alt0 || g0.boundingBox.max.y - g0.boundingBox.min.y, base = corpo.material;
  const n0 = Math.min(MAX, camadas || P.cam);
  const g = new THREE.InstancedBufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight', '_pelo', '_pente']) if (g0.attributes[k]) g.setAttribute(k, g0.attributes[k]);
  // só os triângulos que têm pelo
  const ix = g0.index, pl = g0.attributes._pelo, uso = []; for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (pl.getX(a) + pl.getX(b) + pl.getX(c) > 0.06) uso.push(a, b, c); }
  g.setIndex(uso);
  g.setAttribute('aCamada', new THREE.InstancedBufferAttribute(Float32Array.from({ length: MAX }, (_, i) => i), 1)); g.instanceCount = n0;
  const U = {
    uN: { value: n0 }, uComp: { value: P.comp * alt }, uEsc: { value: 1 / alt }, uTempo: { value: 0 }, uVento: { value: new THREE.Vector3() },
    uDens: { value: P.dens }, uMecha: { value: P.mecha }, uJunta: { value: P.junta }, uRaiz: { value: P.raiz }, uPonta: { value: new THREE.Color(P.ponta[0]) }, uPontaF: { value: P.ponta[1] }, uBrilho: { value: P.brilho }, uCorte: { value: msaa ? 0.06 : 0.5 },
  };
  const m = new THREE.MeshStandardMaterial({ map: base.map, color: base.color, vertexColors: !!g0.attributes.color, roughness: 0.92, metalness: 0, envMapIntensity: base.envMapIntensity }); m.name = 'Pelagem'; m.alphaToCoverage = msaa;
  // o alfa só serve para a cobertura das bordas: a imagem final continua opaca, mesmo em canvas transparente
  Object.assign(m, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = VERT_PARS + sh.vertexShader.replace('#include <begin_vertex>', VERT);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <map_fragment>', FRAG_MAP).replace('#include <lights_physical_pars_fragment>', LUZ)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( normal + normalize( vFio ) * .45 * vK + peloFio * .22 * vK );');
  };
  m.customProgramCacheKey = () => 'pelagem';
  const s = new THREE.SkinnedMesh(g, m); s.name = 'Pelagem'; s.frustumCulled = false; s.castShadow = false; s.receiveShadow = true; s.raycast = () => {}; s.renderOrder = 1;
  s.position.copy(corpo.position); s.quaternion.copy(corpo.quaternion); s.scale.copy(corpo.scale); s.bind(corpo.skeleton, corpo.bindMatrix); corpo.parent.add(s);
  return {
    malha: s, material: m, U, P,
    /** @param {number} n 0 esconde; senão, número de camadas (pode ser quebrado: o pelo adensa sem saltos) */
    camadas(n) { n = Math.min(MAX, n); s.visible = n > 0; if (n > 0) { g.instanceCount = Math.ceil(n); U.uN.value = n; } },
    dispose() { g.dispose(); m.dispose(); },
  };
}
