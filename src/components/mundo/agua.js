/* eslint-disable */
// @ts-nocheck
// Lago: reflexo real do céu, das árvores e do cisne, com ondulação e anéis onde ele encosta.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { AR } from './ceu.js';
import { GLSL_CHAO, LAGO } from './terreno.js';

/** Objetos na camada 1 (relva, flores) não entram no reflexo. */
export const SO_TELA = 1;
export function criarAgua(ceuU, { lado = 768, baixo = false } = {}) {
  const g = new THREE.CircleGeometry(1, 72); g.scale(LAGO.rx * 1.22, LAGO.rz * 1.22, 1);
  const U = { ...ceuU, uAgua: { value: new THREE.Color('#5fb3b4') }, uFundo: { value: new THREE.Color('#2f7f8c') }, uOnda: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uEsp: { value: 1 }, uTerra: { value: new THREE.Color('#e6cda0') }, uRelA: { value: new THREE.Color() }, uRelB: { value: new THREE.Color() }, uRelC: { value: new THREE.Color() } };
  const shader = { name: 'Agua', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: 'uniform mat4 textureMatrix; varying vec4 vT; varying vec3 vW; void main(){ vT = textureMatrix * vec4( position, 1. ); vW = ( modelMatrix * vec4( position, 1. ) ).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vT; varying vec3 vW; uniform vec3 uAgua, uFundo, uLuz, uNevoa, uRelA, uRelB, uRelC; uniform float uTempo, uForca, uEsp, uAmb; uniform vec4 uOnda[ 6 ];\n${AR}\n${GLSL_CHAO}
      vec2 gr( vec2 p ) { float e = .08; float a = cN2( p ), b = cN2( p + vec2( e, 0. ) ), c = cN2( p + vec2( 0., e ) ); return vec2( b - a, c - a ) / e; }
      void main() { vec2 p = vW.xz; float l = dLago( p ), t = uTempo; vec3 dv = vW - cameraPosition; float di = length( dv ); dv /= di;
        vec2 n = gr( p * 1.5 + vec2( t * .16, t * .11 ) ) * .045 + gr( p * 4.1 - vec2( t * .22, t * .3 ) ) * .03; n *= 1. / ( 1. + di * .05 );
        for ( int i = 0; i < 6; i++ ) { vec4 o = uOnda[ i ]; if ( o.w <= 0. ) continue; vec2 d = p - o.xy; float r = length( d ), q = ( r - o.z ) / ( .06 + o.z * .1 ); n += d / max( r, .01 ) * exp( -q * q ) * sin( q * 4.4 ) * o.w * .26; }
        vec3 N = normalize( vec3( -n.x, 1., -n.y ) ); float fr = .16 + .84 * pow( 1. - max( dot( -dv, N ), 0. ), 3.4 );
        vec4 tc = vT; tc.xy += n * vec2( 1., .7 ) * tc.w * .55; vec3 refl = mix( corDoCeu( normalize( reflect( dv, N ) + vec3( 0., .06, 0. ) ) ), texture2DProj( tDiffuse, tc ).rgb, uEsp );
        float ra = smoothstep( 1.13, .7, l ); vec3 fundo = mix( uAgua, uFundo, ra ) * ( .3 * uAmb + uLuz * uForca * .2 ); vec3 c = mix( fundo, refl, fr );
        vec3 h = normalize( uSolDir - dv ); vec2 cx = p * 9. + n * 30.; float cin = pow( max( dot( N, h ), 0. ), 240. ) * 5. + smoothstep( .8, .98, cN2( cx * 2.6 + t * .9 ) * cN2( cx * 4.3 - t * 1.1 ) * 1.35 ) * ( 1. - smoothstep( 9., 22., di ) ) * pow( max( dot( reflect( dv, vec3( 0., 1., 0. ) ), uSolDir ), 0. ), 6. ) * 1.6; c += uLuz * cin;
        float ondinha = sin( ( l - 1.02 ) * 95. + t * 1.3 + cN2( p * 2. ) * 4. ), esp = smoothstep( .99, 1.075, l + ( cN2( p * 6. + t * .25 ) - .5 ) * .04 ) * ( .35 + .4 * smoothstep( .4, 1., ondinha ) ); c = mix( c, vec3( 1. ) * ( .5 + .3 * uForca * uLuz ), esp * .55 );
        float k = 1. - exp( -pow( max( 0., di - uNevoa.x ) / uNevoa.y, 1.25 ) * 1.6 ); c = mix( c, corDoCeu( dv ), k ); gl_FragColor = vec4( c, smoothstep( 1.155, 1.05, l ) * mix( .72, 1., ra ) );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` };
  const a = new Reflector(g, { textureWidth: lado, textureHeight: lado, clipBias: 0.002, shader, multisample: baixo ? 0 : 4 }); a.material.transparent = true; Object.assign(a.material.uniforms, U); a.rotation.x = -Math.PI / 2; a.position.set(LAGO.x, LAGO.nivel, LAGO.z); a.name = 'Agua'; a.renderOrder = 1; a.layers.set(0);
  a.getRenderTarget().texture.type = THREE.HalfFloatType; const espelhar = a.onBeforeRender; a.onBeforeRender = (...x) => { if (U.uEsp.value > 0.01 && S.espelha) espelhar.apply(a, x); };
  let k = 0; const ondas = U.uOnda.value;
  const S = { espelha: true, malha: a, U, lado: (w, h) => a.getRenderTarget().setSize(w, h),
    /** Anéis como função do tempo desde o toque: [x, z, idade(s), força]. */
    aneis(l) { for (let i = 0; i < 6; i++) { const o = l[i]; if (!o || o[2] <= 0) { ondas[i].w = 0; continue; } ondas[i].set(o[0], o[1], 0.12 + o[2] * 0.62, o[3] * Math.exp(-o[2] * 0.9)); } },
    dispose() { a.dispose(); g.dispose(); } };
  return S;
}
