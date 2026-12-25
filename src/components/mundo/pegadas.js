/* eslint-disable */
// @ts-nocheck
// Sombra de contato: um borrão curto e escuro sob cada pata e outro, largo e leve, sob o corpo.
// A pata que sobe clareia a própria sombra; é o que faz o animal pesar no chão.
import * as THREE from 'three';

const QUADRANTES = 4, POR = QUADRANTES + 1;
/** Osso mais baixo de cada canto do corpo (frente/trás, esquerda/direita), com o animal em pé. */
export function patas(raiz) {
  const v = new THREE.Vector3(), c = [null, null, null, null]; raiz.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  raiz.traverse((o) => { if (!o.isBone || /tail|head|spine|root|ear|tongue/i.test(o.name)) return; o.getWorldPosition(v).applyMatrix4(inv); if (Math.abs(v.x) < 0.03) return; const i = (v.z > 0 ? 2 : 0) + (v.x > 0 ? 1 : 0); if (!c[i] || v.y < c[i].y) c[i] = { osso: o, y: v.y }; });
  return c.filter(Boolean).map((q) => q.osso);
}
export function criarPegadas(maxBichos = 3) {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), n = maxBichos * POR, f = new Float32Array(n); geo.setAttribute('aF', new THREE.InstancedBufferAttribute(f, 1));
  const mat = new THREE.ShaderMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'attribute float aF; varying vec2 vUv; varying float vF; void main(){ vUv = uv * 2. - 1.; vF = aF; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1. ); }', fragmentShader: 'varying vec2 vUv; varying float vF; void main(){ float d = 1. - min( 1., length( vUv ) ); gl_FragColor = vec4( .10, .055, .06, vF * d * d * ( 3. - 2. * d ) ); }' });
  const malha = new THREE.InstancedMesh(geo, mat, n); malha.frustumCulled = false; malha.renderOrder = 1; // depois do chão (0) e antes dos animais (2 em diante): a sombra nunca pinta a pata
  const O = new THREE.Object3D(), v = new THREE.Vector3(), nor = new THREE.Vector3(), eixo = new THREE.Vector3(0, 1, 0), giro = new THREE.Quaternion(), q2 = new THREE.Quaternion(); let i = 0;
  const poe = (x, y, z, lx, lz, k, rumo, chao) => { if (i >= n) return; const e = 0.05; O.position.set(x, y + 0.012, z); nor.set(chao(x - e, z) - chao(x + e, z), 2 * e, chao(x, z - e) - chao(x, z + e)).normalize(); O.quaternion.setFromUnitVectors(eixo, nor).multiply(giro.setFromAxisAngle(eixo, rumo)); O.scale.set(lx, 1, lz); O.updateMatrix(); malha.setMatrixAt(i, O.matrix); f[i] = k; i++; };
  return { malha,
    comeca() { i = 0; },
    /** `chao(x,z)` = altura do piso; `t` = tamanho da pata; `corpo` = [largura, comprimento]. */
    poe(b, chao, { t = 0.12, corpo = [0.34, 0.62], forca = 0.8 } = {}) {
      b.ossosPata ??= patas(b.raiz); b.base ??= b.ossosPata.map(() => 1e9); b.grupo.updateMatrixWorld(true); const g = b.grupo.position, r = b.grupo.rotation.y; poe(g.x, chao(g.x, g.z), g.z, corpo[0], corpo[1], forca * 0.5, r, chao);
      b.ossosPata.forEach((o, k) => { o.getWorldPosition(v); const y = chao(v.x, v.z), h = v.y - y; b.base[k] = Math.min(b.base[k], h); const ar = Math.max(0, h - b.base[k]); poe(v.x + Math.sin(r) * t * 0.22, y, v.z + Math.cos(r) * t * 0.22, t * (1 + ar * 3), t * 1.35 * (1 + ar * 3), forca * Math.max(0.12, 1 - ar / 0.1), r, chao); });
    },
    termina() { malha.count = i; malha.instanceMatrix.needsUpdate = true; geo.attributes.aF.needsUpdate = true; },
    dispose() { geo.dispose(); mat.dispose(); } };
}
