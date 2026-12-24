/* eslint-disable */
// @ts-nocheck
// Céu e ar. Uma paleta (cores do céu, do sol, da sombra) alimenta a abóbada, a névoa dos objetos,
// as nuvens e as luzes, então tudo muda junto do amanhecer ao entardecer.
import * as THREE from 'three';

const C = (h) => new THREE.Color(h);
const P = (o) => ({ alto: C(o.alto), meio: C(o.meio), baixo: C(o.baixo), sol: C(o.sol), somb: C(o.somb), luz: C(o.luz), chao: C(o.chao), veu: C(o.veu || o.meio), forca: o.forca, amb: o.amb, halo: o.halo, estrelas: o.estrelas || 0 });
/** alto/meio/baixo: gradiente do céu · sol: halo · luz: luz direta · somb: sombra das nuvens · chao: luz que volta do chão */
export const PALETAS = {
  amanhecer: P({ alto: '#7ea6e6', meio: '#ffd2a8', veu: '#f6b7c2', baixo: '#ffe2cb', sol: '#ffb877', luz: '#ffd3a4', somb: '#9c86c9', chao: '#f3b7b4', forca: 3.3, amb: 1.0, halo: 1.0 }),
  dia: P({ alto: '#3f8adb', meio: '#d8edf6', veu: '#a9d4f4', baixo: '#f1f4ec', sol: '#fff0d0', luz: '#fff0d6', somb: '#b4c9e8', chao: '#cfd7ae', forca: 3.2, amb: 1.25, halo: 0.55 }),
  tarde: P({ alto: '#6ba8e2', meio: '#ffe6c4', veu: '#cfe0ea', baixo: '#fff0da', sol: '#ffd79a', luz: '#ffdca8', somb: '#c0b9d6', chao: '#dfd0a0', forca: 3.2, amb: 1.12, halo: 0.85 }),
  entardecer: P({ alto: '#6a7ac2', meio: '#ffb98a', veu: '#f59aa0', baixo: '#ffd3a6', sol: '#ff9d5c', luz: '#ffbd85', somb: '#9180ab', chao: '#d9a586', forca: 2.7, amb: 0.85, halo: 1.25 }),
  noite: P({ alto: '#141b45', meio: '#6a6396', veu: '#3b4180', baixo: '#8b7fa6', sol: '#c9cdf5', luz: '#b9c4f2', somb: '#3c4175', chao: '#4a4a70', forca: 1.35, amb: 0.7, halo: 0.45, estrelas: 1 }),
};
export const clonarPaleta = (p) => Object.fromEntries(Object.entries(p).map(([k, x]) => [k, x.isColor ? x.clone() : x]));
export function misturar(dst, a, b, k) { for (const n in a) if (a[n].isColor) dst[n].copy(a[n]).lerp(b[n], k); else dst[n] = a[n] + (b[n] - a[n]) * k; return dst; }

/** Mesma conta no céu e na névoa: o objeto distante some na cor exata do céu atrás dele. */
export const AR = /* glsl */ `
uniform vec3 uAlto, uMeio, uVeu, uBaixo, uSolCor, uSolDir; uniform float uHalo;
vec3 corDoCeu( vec3 d ) {
  float y = d.y; vec3 c = y > 0. ? mix( mix( uMeio, uVeu, smoothstep( -.01, .13, y ) ), uAlto, smoothstep( .04, .5, y ) ) : mix( uMeio, uBaixo, smoothstep( 0., -.22, y ) );
  float s = max( dot( d, uSolDir ), 0. ); c += uSolCor * ( pow( s, 5. ) * .2 + pow( s, 22. ) * .34 + pow( s, 160. ) * .55 ) * uHalo; return c;
}`;

export function criarCeu({ paleta = PALETAS.dia, sol = new THREE.Vector3(0.45, 0.32, -0.83) } = {}) {
  const pal = clonarPaleta(paleta), dir = sol.clone().normalize();
  const U = { uAlto: { value: pal.alto }, uMeio: { value: pal.meio }, uVeu: { value: pal.veu }, uBaixo: { value: pal.baixo }, uSolCor: { value: pal.sol }, uSolDir: { value: dir }, uHalo: { value: pal.halo }, uSomb: { value: pal.somb }, uLuz: { value: pal.luz }, uChao: { value: pal.chao }, uForca: { value: pal.forca }, uAmb: { value: pal.amb }, uTempo: { value: 0 }, uEstrelas: { value: 0 }, uNevoa: { value: new THREE.Vector3(18, 90, 0) }, uAltura: { value: new THREE.Vector2(-1000, 1) } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4( mat3( modelViewMatrix ) ) * vec4( position, 1. ); gl_Position = p.xyww; }',
    fragmentShader: AR + /* glsl */ `varying vec3 vD; uniform float uTempo, uEstrelas; uniform vec3 uLuz;
      float h2( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float n2( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( h2( i ), h2( i + vec2( 1., 0. ) ), f.x ), mix( h2( i + vec2( 0., 1. ) ), h2( i + 1. ), f.x ), f.y ); }
      void main() { vec3 d = normalize( vD ), c = corDoCeu( d );
        if ( d.y > .02 ) { // véu de cirros penteado pelo vento
          vec2 q = d.xz / ( d.y + .16 ); q = mat2( .86, .5, -.5, .86 ) * q; float n = 0., a = .5; vec2 r = q * vec2( .55, 2.6 ) + uTempo * .004; for ( int i = 0; i < 5; i++ ) { n += a * n2( r ); r = r * 2.03 + 7.1; a *= .52; }
          float ci = smoothstep( .5, .86, n ) * smoothstep( .02, .3, d.y ); float s = max( dot( d, uSolDir ), 0. ); c = mix( c, mix( vec3( 1. ), uLuz, .45 ) * ( .92 + .7 * pow( s, 6. ) ), ci * .42 ); }
        float s = dot( d, uSolDir ); c += uLuz * smoothstep( .99935, .9997, s ) * 9. * step( uEstrelas, .5 );
        if ( uEstrelas > 0. ) { vec3 g = floor( d * 190. ); float k = fract( sin( dot( g, vec3( 12.98, 78.23, 37.71 ) ) ) * 43758.54 ); vec3 f = fract( d * 190. ) - .5; float b = smoothstep( .32, 0., length( f ) ) * step( .9955, k ); c += b * uEstrelas * ( .6 + .4 * sin( uTempo * ( 1. + k * 3. ) + k * 90. ) ) * smoothstep( 0., .3, d.y ) * 1.6; float lua = smoothstep( .9984, .9988, s ); c = mix( c, vec3( 1.5, 1.45, 1.3 ), lua * uEstrelas ); }
        gl_FragColor = vec4( c, 1. );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const malha = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), m); malha.scale.setScalar(50); malha.frustumCulled = false; malha.renderOrder = -100; malha.name = 'Ceu';
  const luz = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); luz.position.copy(dir);
  let escalaLuz = 1; const aplicar = () => { luz.color.copy(pal.luz); luz.intensity = pal.forca * escalaLuz; hemi.color.copy(pal.meio).lerp(pal.alto, 0.35); hemi.groundColor.copy(pal.chao); hemi.intensity = pal.amb; U.uHalo.value = pal.halo; U.uForca.value = pal.forca; U.uAmb.value = pal.amb; U.uEstrelas.value = pal.estrelas; };
  aplicar();
  return {
    malha, luz, hemi, pal, U, dir,
    /** Mistura duas paletas (k de 0 a 1). */
    paleta(a, b = a, k = 0) { misturar(pal, a, b, k); aplicar(); },
    /** Quanto da luz do sol chega aos objetos (as nuvens têm a sua). */
    set solido(k) { escalaLuz = k; }, get solido() { return escalaLuz; },
    sol(x, y, z) { dir.set(x, y, z).normalize(); luz.position.copy(dir); },
    tick(t) { U.uTempo.value = t; },
    /** Ambiente de reflexo gerado do próprio céu. */
    ambiente(R, chao) { const s = new THREE.Scene(), d = malha.clone(); s.add(d); if (chao) { const g = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({ color: chao, toneMapped: false })); g.rotation.x = -Math.PI / 2; g.position.y = -3; s.add(g); } const pm = new THREE.PMREMGenerator(R), tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; const t = pm.fromScene(s, 0.03, 0.1, 100); R.toneMapping = tm; pm.dispose(); return t.texture; },
    dispose() { malha.geometry.dispose(); m.dispose(); },
  };
}

/** Faz um material sumir na distância com a cor do céu (névoa com sol). x: começo, y: fim da névoa. */
export function comAr(m, U, chave = '') {
  const antes = m.onBeforeCompile, k0 = m.customProgramCacheKey?.call(m) || ''; m.fog = false;
  m.onBeforeCompile = (sh, r) => { antes && antes.call(m, sh, r); Object.assign(sh.uniforms, { uAlto: U.uAlto, uMeio: U.uMeio, uVeu: U.uVeu, uBaixo: U.uBaixo, uSolCor: U.uSolCor, uSolDir: U.uSolDir, uHalo: U.uHalo, uNevoa: U.uNevoa });
    if (!/varying vec3 vMundoAr/.test(sh.vertexShader)) { sh.vertexShader = 'varying vec3 vMundoAr;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 wa = vec4( transformed, 1. );\n #ifdef USE_INSTANCING\n wa = instanceMatrix * wa;\n #endif\n vMundoAr = ( modelMatrix * wa ).xyz; }'); sh.fragmentShader = 'varying vec3 vMundoAr; uniform vec3 uNevoa;\n' + AR + '\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n { vec3 dv = vMundoAr - cameraPosition; float da = length( dv ), k = 1. - exp( -pow( max( 0., da - uNevoa.x ) / uNevoa.y, 1.25 ) * 1.6 ); gl_FragColor.rgb = mix( gl_FragColor.rgb, corDoCeu( normalize( dv + vec3( 0., da * .02, 0. ) ) ), clamp( k, 0., 1. ) ); }'); }
  };
  m.customProgramCacheKey = () => k0 + '|ar' + chave; return m;
}
