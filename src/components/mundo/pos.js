/* eslint-disable */
// @ts-nocheck
// Acabamento de cinema, em cima do quadro 3D. Um só passe final junta tudo:
//   foco (fundo e frente desfocados), brilho das luzes, raios de sol, cor, vinheta e grão,
//   e a abertura em coração usada nas transições de cena.
// O quadro é desenhado em HDR com MSAA (o pelo depende disso) e o tom é o mesmo do modo leve.
import * as THREE from 'three';

const TRI = new THREE.BufferGeometry();
TRI.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
TRI.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }';
const passe = (fs, u, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const v = (x) => ({ value: x });

/** Curva de tom neutra (Khronos PBR Neutral) com pé macio: segura as altas-luzes sem lavar o rosa da marca. */
export const TOM = /* glsl */ `
vec3 tomNeutro( vec3 c ) {
  const float ini = .8 - .04, sat = .15; float x = min( c.r, min( c.g, c.b ) ), off = x < .08 ? x - 6.25 * x * x : .04; c -= off;
  float p = max( c.r, max( c.g, c.b ) ); if ( p < ini ) return c; float d = 1. - ini, n = 1. - d * d / ( p + d - ini ); c *= n / p;
  float g = 1. - 1. / ( sat * ( p - n ) + 1. ); return mix( c, vec3( n ), g );
}`;
/** Coração em coordenadas centradas; < 0 dentro. */
export const CORACAO = /* glsl */ `
float coracao( vec2 p ) { p.x = abs( p.x ); p.y += .56;
  if ( p.y + p.x > 1. ) return sqrt( dot( p - vec2( .25, .75 ), p - vec2( .25, .75 ) ) ) - sqrt( 2. ) / 4.;
  vec2 a = p - vec2( 0., 1. ), b = p - .5 * max( p.x + p.y, 0. ); return sqrt( min( dot( a, a ), dot( b, b ) ) ) * sign( p.x - p.y ); }`;

/**
 * @param {THREE.WebGLRenderer} R
 * @param {{msaa?: number, foco?: boolean, raios?: boolean, niveis?: number}} o
 */
export function criarPos(R, o = {}) {
  const alvo = (extra) => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...extra }); t.texture.generateMipmaps = false; return t; };
  const cena = alvo({ depthBuffer: true, samples: o.msaa ?? 4 });
  if (o.foco) { cena.depthTexture = new THREE.DepthTexture(4, 4); cena.depthTexture.type = THREE.UnsignedIntType; }
  const N = o.niveis || 5, desce = [], sobe = []; for (let i = 0; i < N; i++) { desce.push(alvo()); if (i < N - 1) sobe.push(alvo()); }
  const f1 = o.foco && alvo(), f2 = o.foco && alvo(), r1 = o.raios && alvo();
  const quad = new THREE.Mesh(TRI, null); quad.frustumCulled = false; const Q = new THREE.Scene(); Q.add(quad); const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = { // controles expostos à cena
    exposicao: v(1), brilho: v(0.32), limiar: v(1.05), raios: v(0), sol: v(new THREE.Vector2(0.5, 0.8)), corRaio: v(new THREE.Color('#ffd9b0')),
    foco: v(3), abertura: v(0), faixa: v(0.35), vinheta: v(0.22), grao: v(0.018), sombra: v(new THREE.Vector3(0.012, 0.0, 0.01)), ganho: v(new THREE.Vector3(1.02, 1, 0.985)), sat: v(1.06), contraste: v(1.03),
    lavar: v(0), corLavar: v(new THREE.Color('#fff6ee')), iris: v(-1), irisEm: v(new THREE.Vector2(0.5, 0.5)), irisCor: v(new THREE.Color('#ff9db3')), tempo: v(0), opaco: v(1),
  };
  const px = v(new THREE.Vector2());
  const mDesce = passe(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float corte, limiar;
    vec3 s( vec2 d ) { vec3 c = min( texture2D( t, vUv + d * px ).rgb, vec3( 24. ) ); if ( corte > .5 ) { float l = max( c.r, max( c.g, c.b ) ); c *= smoothstep( limiar, limiar + .9, l ) * ( l - limiar * .85 ) / max( l, 1e-3 ); } return max( c, 0. ); }
    void main() { vec3 a = s( vec2( -1., -1. ) ) + s( vec2( 1., -1. ) ) + s( vec2( -1., 1. ) ) + s( vec2( 1., 1. ) ), b = s( vec2( -2., 0. ) ) + s( vec2( 2., 0. ) ) + s( vec2( 0., -2. ) ) + s( vec2( 0., 2. ) ), c = s( vec2( 0. ) );
      gl_FragColor = vec4( a * .15 + b * .06 + c * .16, 1. ); }`, { t: v(null), px, corte: v(0), limiar: U.limiar });
  const mSobe = passe(`varying vec2 vUv; uniform sampler2D t, t2; uniform vec2 px;
    void main() { vec3 c = texture2D( t, vUv ).rgb * 4.; for ( int i = 0; i < 4; i++ ) { float a = float( i ) * 1.5708; c += texture2D( t, vUv + vec2( cos( a ), sin( a ) ) * px ).rgb * 2.; c += texture2D( t, vUv + vec2( cos( a + .7854 ), sin( a + .7854 ) ) * px * 1.414 ).rgb; }
      gl_FragColor = vec4( texture2D( t2, vUv ).rgb + c / 16. * .92, 1. ); }`, { t: v(null), t2: v(null), px });
  const COC = `uniform sampler2D tz; uniform float pto, lge, foco, abertura, faixa;
    float zv( vec2 u ) { float z = texture2D( tz, u ).r; return pto * lge / ( lge - z * ( lge - pto ) ); }
    float coc( vec2 u ) { float z = zv( u ), d = ( z - foco ) / z; float c = sign( d ) * max( 0., abs( d ) - faixa * .12 ); return clamp( c * abertura, -1., 1. ); }`;
  const uz = o.foco ? { tz: v(cena.depthTexture), pto: v(0.1), lge: v(100), foco: U.foco, abertura: U.abertura, faixa: U.faixa } : {};
  const mFoco1 = o.foco && passe(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; ${COC}
    void main() { vec4 s = vec4( 0. ); float cm = 0.; for ( int i = 0; i < 4; i++ ) { vec2 u = vUv + ( vec2( float( i & 1 ), float( i >> 1 ) ) - .5 ) * px * 2.; float c = coc( u ); vec3 k = min( texture2D( t, u ).rgb, vec3( 9. ) ); float w = ( .02 + abs( c ) ) / ( 1. + .25 * max( k.r, max( k.g, k.b ) ) ); s += vec4( k, 1. ) * w; if ( abs( c ) > abs( cm ) ) cm = c; }
      gl_FragColor = vec4( s.rgb / s.a, cm * .5 + .5 ); }`, { t: v(null), px, ...uz });
  // disco de 24 amostras em espiral: só entra quem está desfocado o bastante para alcançar este ponto
  const mFoco2 = o.foco && passe(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float raio;
    void main() { vec4 c0 = texture2D( t, vUv ); float k0 = c0.a * 2. - 1.; vec3 s = c0.rgb; float W = 1., per = max( 0., -k0 );
      float g = fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) ) * 6.28;
      for ( int i = 1; i < 24; i++ ) { float r = sqrt( float( i ) / 24. ), a = float( i ) * 2.39996 + g; vec4 c = texture2D( t, vUv + vec2( cos( a ), sin( a ) ) * r * raio * px ); float k = c.a * 2. - 1.; float al = k < 0. ? -k : min( abs( k ), max( abs( k0 ), .02 ) + .06 ); float w = smoothstep( r - .16, r + .1, al ); s += c.rgb * w; W += w; per = max( per, k < 0. ? -k * w : 0. ); }
      gl_FragColor = vec4( s / W, per ); }`, { t: v(null), px, raio: v(13) });
  const mRaio = o.raios && passe(`varying vec2 vUv; uniform sampler2D t; uniform vec2 sol; void main() { vec2 d = ( sol - vUv ) / 30. * .92; vec2 u = vUv + d * fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) ); vec3 s = vec3( 0. ); float p = 1.; for ( int i = 0; i < 30; i++ ) { vec3 c = max( texture2D( t, clamp( u, .002, .998 ) ).rgb - .9, 0. ); c = c / ( 1. + .12 * max( c.r, max( c.g, c.b ) ) ); s += c * p; p *= .955; u += d; } gl_FragColor = vec4( s / 14., 1. ); }`, { t: v(null), sol: U.sol });
  // borda cheia fica nítida; fio de pelo solto (poucos vizinhos em foco) acompanha o fundo, senão recorta pedaços nítidos dele
  const mFim = passe(`varying vec2 vUv; uniform sampler2D t, tb, tf, tr; uniform vec2 px, sol, irisEm; uniform vec3 corRaio, sombra, ganho, corLavar, irisCor;
    uniform float exposicao, brilho, raios, vinheta, grao, sat, contraste, lavar, iris, tempo, opaco, asp, temFoco, temRaio; ${TOM} ${CORACAO}
    ${o.foco ? COC : ''}
    float h( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
    void main() {
      vec4 q = texture2D( t, vUv ); vec3 c = q.rgb;
      ${o.foco ? 'if ( abertura > 0. ) { vec4 f = texture2D( tf, vUv ); float k = coc( vUv ), m = abs( k ), g = m, n = 1. - smoothstep( .05, .12, m ); for ( int i = 0; i < 8; i++ ) { float a = float( i ) * .7854, v = abs( coc( vUv + vec2( cos( a ), sin( a ) ) * px * 1.25 ) ); m = min( m, v ); g = max( g, v ); n += 1. - smoothstep( .05, .12, v ); } k = mix( g, m, smoothstep( 2.5, 6., n ) ); c = mix( c, f.rgb, smoothstep( .06, .3, max( abs( k ), f.a * .95 ) ) ); }' : ''}
      c += texture2D( tb, vUv ).rgb * brilho;
      ${o.raios ? 'c += texture2D( tr, vUv ).rgb * corRaio * raios;' : ''}
      c = mix( c, corLavar * 1.05, lavar ); c *= exposicao * ganho; c = tomNeutro( c );
      float l = dot( c, vec3( .2126, .7152, .0722 ) ); c = mix( vec3( l ), c, sat ); c = ( c - .42 ) * contraste + .42; c += sombra * ( 1. - l ) * ( 1. - l );
      vec2 e = ( vUv - .5 ) * vec2( mix( 1., asp, .5 ), 1. ); c *= 1. - vinheta * smoothstep( .18, .95, dot( e, e ) * 2.2 ) * ( 1. - lavar );
      c = clamp( c, 0., 1. ); c = mix( c * 12.92, 1.055 * pow( c, vec3( 1. / 2.4 ) ) - .055, step( .0031308, c ) );
      c += ( h( gl_FragCoord.xy + fract( tempo ) * 61. ) - .5 ) * grao;
      float a = opaco > .5 ? 1. : q.a;
      if ( iris >= 0. ) { vec2 p = ( vUv - irisEm ) * vec2( asp, 1. ); float R = max( iris * iris * 3.4, 1e-3 ), d = coracao( p / R ) * R, w = .004 + .02 * iris; a *= smoothstep( w, -w, d ); float b = exp( -abs( d + w ) * ( 70. - 40. * iris ) ) * ( 1. - smoothstep( .75, 1., iris ) ); c += irisCor * b * .8; }
      gl_FragColor = vec4( c * a, a ); }`,
    { t: v(cena.texture), tb: v(null), tf: v(null), tr: v(null), px, asp: v(1), temFoco: v(0), temRaio: v(0), ...U, ...uz }, { blending: THREE.NoBlending });
  const roda = (m, dst) => { quad.material = m; R.setRenderTarget(dst); R.render(Q, cam); };
  let W = 0, H = 0;
  return {
    U, cena,
    tamanho(w, h) { // em pixels do buffer
      w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (w === W && h === H) return; W = w; H = h; cena.setSize(w, h);
      let a = w, b = h; for (let i = 0; i < N; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); desce[i].setSize(a, b); if (i < N - 1) sobe[i].setSize(a, b); }
      if (f1) { f1.setSize(w >> 1, h >> 1); f2.setSize(w >> 1, h >> 1); } if (r1) r1.setSize(w >> 2, h >> 2);
    },
    /** Desenha a cena e entrega o quadro final na tela (ou em `destino`). */
    render(scene, camera, destino = null) {
      const auto = R.autoClear, tm = R.toneMapping; R.toneMapping = THREE.NoToneMapping; R.autoClear = true; R.setRenderTarget(cena); R.render(scene, camera); R.autoClear = false; mFim.uniforms.asp.value = W / H;
      mDesce.uniforms.corte.value = 1; let src = cena; for (let i = 0; i < N; i++) { mDesce.uniforms.t.value = src.texture; px.value.set(1 / src.width, 1 / src.height); roda(mDesce, desce[i]); src = desce[i]; mDesce.uniforms.corte.value = 0; }
      if (r1 && U.raios.value > 0.001) { mRaio.uniforms.t.value = desce[1].texture; roda(mRaio, r1); mFim.uniforms.tr.value = r1.texture; }
      for (let i = N - 2; i >= 0; i--) { mSobe.uniforms.t.value = src.texture; mSobe.uniforms.t2.value = desce[i].texture; px.value.set(1.4 / src.width, 1.4 / src.height); roda(mSobe, sobe[i]); src = sobe[i]; }
      mFim.uniforms.tb.value = src.texture;
      if (f1 && U.abertura.value > 0) {
        uz.pto.value = camera.near; uz.lge.value = camera.far; px.value.set(1 / W, 1 / H); mFoco1.uniforms.t.value = cena.texture; roda(mFoco1, f1);
        px.value.set(2 / W, 2 / H); mFoco2.uniforms.t.value = f1.texture; mFoco2.uniforms.raio.value = H / 78; roda(mFoco2, f2); mFim.uniforms.tf.value = f2.texture;
      }
      px.value.set(1 / W, 1 / H); roda(mFim, destino); R.autoClear = auto; R.toneMapping = tm; R.setRenderTarget(null);
    },
    dispose() { for (const t of [cena, ...desce, ...sobe, f1, f2, r1]) t && t.dispose(); cena.depthTexture?.dispose(); for (const m of [mDesce, mSobe, mFoco1, mFoco2, mRaio, mFim]) m && m.dispose(); },
  };
}
