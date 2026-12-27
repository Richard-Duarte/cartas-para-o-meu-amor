/**
 * Asas fechadas do cisne e cauda do pombo.
 *   cisne: penas em fileiras coladas ao dorso, com a ponta sobre a cauda (as antigas ficavam espetadas dos lados, com a
 *          asa de voo aparecendo por baixo). As formas gravadas em cada clipe também são postas em ordem.
 *   pombo: o leque de cima, que parecia uma segunda cauda, desce e se junta à cauda de verdade.
 *
 *   node modelagem/asas.mjs swan   <entrada.glb> <saida.glb>
 *   node modelagem/asas.mjs pigeon <entrada.glb> <saida.glb>
 */
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { reorder, quantize, prune, dedup } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
const [, , ID, ENTRADA, SAIDA] = process.argv; await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(ENTRADA), root = doc.getRoot(), B = root.listBuffers()[0], nos = Object.fromEntries(root.listNodes().map((n) => [n.getName(), n])), clipes = Object.fromEntries(root.listAnimations().map((a) => [a.getName(), a]));
const novo = (a, t, norm = false) => doc.createAccessor().setArray(a).setType(t).setNormalized(norm).setBuffer(B);
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const ap = (M, p, w = 1) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r] * w), nor = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qi = (q) => [-q[0], -q[1], -q[2], q[3]];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, G = Math.PI / 180;
const canal = (cl, nome, tipo) => cl.listChannels().find((c) => c.getTargetNode().getName() === nome && c.getTargetPath() === tipo);
/** Põe os ossos na pose do clipe no tempo t. */
function posar(cl, t) { for (const c of cl.listChannels()) { const p = c.getTargetPath(); if (p === 'weights') continue; const s = c.getSampler(), T = s.getInput().getArray(), n = c.getTargetNode(); let i = 0; while (i < T.length - 1 && T[i] < t) i++; const q = s.getOutput().getElement(i, []); if (p === 'rotation') n.setRotation(q); else if (p === 'translation') n.setTranslation(q); else n.setScale(q); } }
/** Troca uma trilha por outra: chaves [[tempo, valores], ...]. */
function trilha(cl, nome, tipo, chaves) { const c = canal(cl, nome, tipo), s = doc.createAnimationSampler().setInput(novo(Float32Array.from(chaves.map((k) => k[0])), 'SCALAR')).setOutput(novo(Float32Array.from(chaves.flatMap((k) => k[1])), tipo === 'rotation' ? 'VEC4' : tipo === 'weights' ? 'SCALAR' : 'VEC3')).setInterpolation('LINEAR'); cl.addSampler(s); c.setSampler(s); }
const tempos = (cl) => { const T = cl.listChannels().map((c) => c.getSampler().getInput().getArray()); return [Math.min(...T.map((t) => t[0])), Math.max(...T.map((t) => t[t.length - 1]))]; };

const FAZ = {
  swan() {
    const corpo = root.listNodes().find((n) => /^tripo_mesh/.test(n.getName())), pr = corpo.getMesh().listPrimitives()[0], sk = corpo.getSkin(), J = sk.listJoints(), alvo = pr.listTargets().at(-1).getAttribute('POSITION'); // RootTuck: a asa de voo some dentro do corpo
    posar(clipes.Idle_Wait, 1.6); const ib = sk.getInverseBindMatrices(), M = J.map((j, i) => mul(j.getWorldMatrix(), ib.getElement(i, []))), PA = pr.getAttribute('POSITION'), ja = pr.getAttribute('JOINTS_0'), wa = pr.getAttribute('WEIGHTS_0'), P = [];
    for (let i = 0; i < PA.getCount(); i++) { const p = PA.getElement(i, []), d = alvo.getElement(i, []), j = ja.getElement(i, []), w = wa.getElement(i, []), o = [0, 0, 0]; for (let q = 0; q < 3; q++) p[q] += d[q]; for (let q = 0; q < 4; q++) if (w[q]) ap(M[j[q]], p).forEach((x, r) => (o[r] += x * w[q])); P.push(o); }
    const ix = pr.getIndices().getArray();
    // raio do corpo em volta do eixo do dorso: r(z, ângulo), com 0 = em cima e 90 = de lado
    const NZ = 210, NT = 200, Z0 = -0.40, Z1 = 0.12, T0 = -40 * G, T1 = 160 * G, eixo = (z) => 0.13 + 0.062 * sm(-0.2, -0.35, z);
    const superficie = (lado) => {
      let R = new Float32Array(NZ * NT).fill(-1); const em = P.map(([x, y, z]) => { const dy = y - eixo(z); return [((z - Z0) / (Z1 - Z0)) * (NZ - 1), ((Math.atan2(x * lado, dy) - T0) / (T1 - T0)) * (NT - 1), Math.hypot(x, dy)]; });
      for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [em[ix[i]], em[ix[i + 1]], em[ix[i + 2]]]; if (Math.max(a[1], b[1], c[1]) - Math.min(a[1], b[1], c[1]) > 60) continue; const den = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]); if (Math.abs(den) < 1e-9) continue;
        for (let u = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))); u <= Math.min(NZ - 1, Math.ceil(Math.max(a[0], b[0], c[0]))); u++) for (let v = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))); v <= Math.min(NT - 1, Math.ceil(Math.max(a[1], b[1], c[1]))); v++) { const s = ((u - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (v - a[1])) / den, t = ((b[0] - a[0]) * (v - a[1]) - (u - a[0]) * (b[1] - a[1])) / den; if (s < -0.02 || t < -0.02 || s + t > 1.02) continue; const r = a[2] * (1 - s - t) + b[2] * s + c[2] * t, k = u * NT + v; if (r > R[k]) R[k] = Math.min(r, 0.215); } }
      for (let v = 0; v < NT; v++) { let u0 = 0; while (u0 < NZ && R[u0 * NT + v] < 0) u0++; for (let u = 0; u < u0; u++) R[u * NT + v] = Math.max(0.012, (R[u0 * NT + v] ?? 0.02) * (1 - (u0 - u) * 0.02)); let ult = 0.1; for (let u = 0; u < NZ; u++) { if (R[u * NT + v] < 0) R[u * NT + v] = ult; ult = R[u * NT + v]; } }
      for (let k = 0; k < 14; k++) { const S = R.slice(); for (let u = 1; u < NZ - 1; u++) for (let v = 1; v < NT - 1; v++) { const i = u * NT + v; S[i] = R[i] * 0.4 + (R[i - 1] + R[i + 1] + R[i - NT] + R[i + NT]) * 0.15; } R = S; }
      const raio = (z, t) => { const u = clamp(((z - Z0) / (Z1 - Z0)) * (NZ - 1), 0, NZ - 1.001), v = clamp(((t - T0) / (T1 - T0)) * (NT - 1), 0, NT - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (R[i * NT + j] * (1 - b) + R[i * NT + j + 1] * b) * (1 - a) + (R[(i + 1) * NT + j] * (1 - b) + R[(i + 1) * NT + j + 1] * b) * a; };
      const pt = (z, t) => { const r = raio(z, t); return [Math.sin(t) * r, eixo(z) + Math.cos(t) * r, z]; };
      return { raio, pt, nn: (z, t) => { const e = 0.008, a = pt(z + e, t), b = pt(z - e, t), c = pt(z, t + 0.05), d = pt(z, t - 0.05), u = a.map((x, i) => x - b[i]), v = c.map((x, i) => x - d[i]); return nor([u[2] * v[1] - u[1] * v[2], u[0] * v[2] - u[2] * v[0], u[1] * v[0] - u[0] * v[1]].map((x) => -x)); } };
    };
    // linhas de fluxo da asa: do ombro (s = 0) à ponta da pena mais longa (s = 1), t vai da borda de baixo à de cima
    const BASE = [[0.012, 80], [-0.012, 71], [-0.048, 60], [-0.09, 49], [-0.125, 37], [-0.15, 24]], PONTA = [[-0.098, 92], [-0.168, 90], [-0.236, 78], [-0.29, 58], [-0.328, 38], [-0.349, 19]];
    const curva = (L, t) => { const x = clamp(t) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i, p = (k) => L[clamp(k, 0, L.length - 1)]; return [0, 1].map((q) => { const [a, b, c, d] = [p(i - 1)[q], p(i)[q], p(i + 1)[q], p(i + 2)[q]]; return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3); }); };
    const fluxo = (t, s) => { const a = curva(BASE, t), b = curva(PONTA, t); return [mix(a[0], b[0], s), (mix(a[1], b[1], s) + 5 * Math.sin(Math.PI * clamp(s))) * G]; };
    // fileiras: [quantas, ponta em s, comprimento em s, largura, altura sobre o corpo, até onde a fileira de cima cobre]
    const FILAS = [[9, 1, 0.6, 0.052, 0.010, 0.70], [9, 0.74, 0.5, 0.047, 0.0165, 0.48], [8, 0.52, 0.42, 0.042, 0.0225, 0.28], [7, 0.32, 0.34, 0.038, 0.028, 0.14]]; let sem = 5; const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647) - 0.5;
    const total = [];
    for (const [nome, osso, lado] of [['FoldWing_L', 'FW', 1], ['FoldWing_R', 'FW_R', -1]]) {
      const S = superficie(lado), pos = [], cor = [], pelo = [], pente = [], idx = []; const no = nos[nome]; sem = 5;
      const malha = (nu, nv, f) => { const o = pos.length, tri = []; let fora = 0; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const r = f(i / (nu - 1), (j / (nv - 1)) * 2 - 1); pos.push(r.p); cor.push(r.c); pelo.push(r.pelo); pente.push(r.pente); if (i < nu - 1 && j < nv - 1) { const a = o + i * nv + j; tri.push([a, a + 1, a + nv], [a + 1, a + nv + 1, a + nv]); } }
        for (const [a, b, c] of tri) { const n = face(a, b, c), p = pos[a]; fora += n[0] * p[0] + n[1] * (p[1] - eixo(p[2])); } idx.push(...(fora < 0 ? tri.map(([a, b, c]) => [a, c, b]) : tri)); }; // cada peça confere sozinha que está virada para fora
      const face = (a, b, c) => { const u = pos[b].map((x, q) => x - pos[a][q]), v = pos[c].map((x, q) => x - pos[a][q]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
      const sobre = (z, t, h) => { const p = S.pt(z, t), n = S.nn(z, t); return p.map((x, q) => x + n[q] * h); };
      FILAS.forEach(([n, ponta, comp, larg, alt, coberto], fila) => { for (let k = 0; k < n; k++) {
        const t = (k + (fila % 2 ? 0.5 : 0.15)) / (n - 0.2) , jt = rnd() * 0.02, L = comp * (1 + rnd() * 0.08), w = larg * (1 + rnd() * 0.06) * mix(0.92, 1.05, Math.sin(Math.PI * clamp(t))), giro = rnd() * 0.05, sobe = alt + (k % 2) * 0.0012;
        malha(9, 7, (u, v) => { const s = ponta - L * (1 - u), [z, th] = fluxo(clamp(t + jt * u), s), [za, ta] = fluxo(clamp(t + jt * u), s + 0.02), r = S.raio(z, th); let dz = za - z, db = (ta - th) * r; const l = Math.hypot(dz, db) || 1; dz /= l; db /= l;
          const m = w * 0.5 * (u < 0.62 ? 0.62 + 0.38 * Math.sin((u / 0.62) * Math.PI * 0.5) : Math.sqrt(Math.max(0.0009, 1 - ((u - 0.62) / 0.384) ** 2.4))), a = v * m, zz = z - db * a + giro * a * u, tt = th + (dz * a) / r;
          // lombada no meio, borda que desce e ponta que se solta um pouquinho do dorso
          const h = sobe * (0.55 + 0.45 * u) + 0.0052 * Math.sqrt(Math.max(0, 1 - v * v)) * Math.sin(Math.PI * clamp(u * 0.86 + 0.12)) + 0.0012 * Math.exp(-((v / 0.16) ** 2)) + (fila ? 0.003 : 0.011 * sm(0.35, 1, t)) * u * u - 0.0035 * v * v;
          const ao = sm(coberto - 0.03, coberto + 0.17, s), c = (0.74 + 0.26 * ao) * (1 - 0.1 * v ** 4 * (1 - u * 0.5)), farpa = [dz * 0.76 - db * 0.65 * Math.sign(v), db * 0.76 + dz * 0.65 * Math.sign(v)];
          const q0 = S.pt(zz, tt), q1 = S.pt(zz + farpa[0] * 0.01, tt + (farpa[1] * 0.01) / r);
          return { p: sobre(zz, tt, h), c: [c, c * mix(0.925, 0.972, ao), c * mix(0.82, 0.915, ao)], pelo: [0, 0.9, 1, 0.5 + rnd() * 0.5], pente: nor(q1.map((x, q) => x - q0[q])) }; }); } });
      // ombro: penugem em meia-lua por cima da raiz das penas; na frente chega à cor do corpo (0,83 0,76 0,64) e se funde com o peito
      malha(12, 15, (u, v) => { const beira = 1 - v * v, frente = mix(0.02, -0.6, Math.sqrt(beira)), tras = 0.18 + 0.15 * Math.sqrt(beira) + 0.012 * Math.cos(v * 17), s = mix(frente, tras, u), t = 0.5 + 0.53 * v, [z, th] = fluxo(t, s), k = clamp(t, 0, 1), th2 = th + (k - t) * -24 * G;
        const h = mix(-0.005, 0.0355, Math.sin(clamp(u * 1.18) * Math.PI * 0.5) ** 1.05) * mix(1, 0.72, v ** 4) - 0.004 * sm(0.9, 1, u), [za, ta] = fluxo(t, s + 0.03), q0 = S.pt(z, th2), q1 = S.pt(mix(z, za, 0.4), mix(th2, ta + (k - t) * -24 * G, 0.4)), creme = Math.max(sm(0.95, 0.22, u), Math.abs(v) ** 5);
        return { p: sobre(z, th2, h), c: [mix(0.985, 0.875, creme), mix(0.955, 0.805, creme), mix(0.895, 0.7, creme)], pelo: [mix(0.66, 0.3, sm(0.3, 1, u)), 0.9, 0.25 + 1.4 * Math.abs(rnd()), 0.5 + rnd()], pente: nor(q1.map((x, q) => x - q0[q])) }; });
      // normais pela malha, depois tudo do espaço da pose parada para o do osso
      const N = pos.map(() => [0, 0, 0]); for (const [a, b, c] of idx) { const n = face(a, b, c); for (const i of [a, b, c]) n.forEach((x, q) => (N[i][q] += x)); }
      const js = no.getSkin().listJoints(), j = js.findIndex((x) => x.getName() === osso), Mo = mul(js[j].getWorldMatrix(), no.getSkin().getInverseBindMatrices().getElement(j, [])), e2 = Mo[0] ** 2 + Mo[1] ** 2 + Mo[2] ** 2, volta = (v, w) => { const q = [0, 1, 2].map((r) => v[r] - (w ? Mo[12 + r] : 0)); return [0, 1, 2].map((c) => (Mo[c * 4] * q[0] + Mo[c * 4 + 1] * q[1] + Mo[c * 4 + 2] * q[2]) / e2); }, n = pos.length, esp = (v) => [v[0] * lado, v[1], v[2]];
      const oP = new Float32Array(n * 3), oN = new Float32Array(n * 3), oC = new Uint8Array(n * 4), oJ = new Uint8Array(n * 4), oW = new Float32Array(n * 4), oL = new Uint8Array(n * 4), oT = new Int8Array(n * 4);
      for (let i = 0; i < n; i++) { oP.set(volta(esp(pos[i]), 1), i * 3); oN.set(nor(volta(esp(N[i]), 0)), i * 3); oC.set([...cor[i], 1].map((x) => Math.round(clamp(x) * 255)), i * 4); oJ[i * 4] = j; oW[i * 4] = 1; oL.set(pelo[i].map((x) => Math.round(clamp(x) * 255)), i * 4); oT.set([...nor(volta(esp(pente[i]), 0)), 0].map((x) => Math.round(x * 127)), i * 4); }
      const I = Uint16Array.from(idx.flatMap(([a, b, c]) => (lado < 0 ? [a, c, b] : [a, b, c]))), q = no.getMesh().listPrimitives()[0]; for (const s of q.listSemantics()) q.setAttribute(s, null);
      q.setAttribute('POSITION', novo(oP, 'VEC3')).setAttribute('NORMAL', novo(oN, 'VEC3')).setAttribute('COLOR_0', novo(oC, 'VEC4', true)).setAttribute('JOINTS_0', novo(oJ, 'VEC4')).setAttribute('WEIGHTS_0', novo(oW, 'VEC4')).setAttribute('_PELO', novo(oL, 'VEC4', true)).setAttribute('_PENTE', novo(oT, 'VEC4', true)).setIndices(novo(I, 'SCALAR')); total.push(n + 'v ' + idx.length + 't');
    }
    // formas: só `RootTuck` fica. As outras dez tentavam corrigir a raiz da asa e criavam um retângulo de papel no voo e no pouso;
    // além disso cada clipe repetia, no começo, as formas do bater de asas.
    for (const t of pr.listTargets().slice(0, -1)) pr.removeTarget(t); corpo.getMesh().setWeights([0]).setExtras({ ...corpo.getMesh().getExtras(), targetNames: ['RootTuck'] });
    const FECHA = [[2.46, 0, 0], [2.52, 0.34, 0], [2.58, 0.7, 0.3], [2.64, 0.93, 0.75], [2.7, 1.03, 1], [2.78, 1.015, 1], [2.88, 1, 1]]; // [tempo, asa dobrada, asa de voo recolhida]
    for (const cl of Object.values(clipes)) { const nm = cl.getName(), [a, b] = tempos(cl), voa = nm === 'Travel' || nm === 'Glide'; trilha(cl, corpo.getName(), 'weights', nm === 'Arrive' ? [[a, [0]], ...FECHA.map(([t, , r]) => [t, [r]]), [b, [1]]] : [[a, [voa ? 0 : 1]], [b, [voa ? 0 : 1]]]); }
    // na chegada a asa dobrada nasce no ombro e corre para trás, em vez de brotar do meio do corpo
    for (const [osso, lado] of [['FW', 1], ['FW_R', -1]]) { const S = superficie(lado), [z, th] = fluxo(0.5, -0.3), om = S.pt(z, th), pai = J.find((j) => j.listChildren().includes(nos[osso])), W = pai.getWorldMatrix(), e2 = W[0] ** 2 + W[1] ** 2 + W[2] ** 2, d = [om[0] * lado - W[12], om[1] - W[13], om[2] - W[14]], loc = [0, 1, 2].map((c) => (W[c * 4] * d[0] + W[c * 4 + 1] * d[1] + W[c * 4 + 2] * d[2]) / e2), C = canal(clipes.Arrive, osso, 'translation').getSampler().getOutput().getElement(0, []), [a, b] = tempos(clipes.Arrive);
      const em = (k) => C.map((x, q) => x + (1 - k) * (loc[q] - x)); trilha(clipes.Arrive, osso, 'scale', [[a, [0, 0, 0]], ...FECHA.map(([t, k]) => [t, [k, k, k]]), [b, [1, 1, 1]]]); trilha(clipes.Arrive, osso, 'translation', [[a, em(0)], ...FECHA.map(([t, k]) => [t, em(k)]), [b, C]]); }
    console.log('asas', total.join(' · '));
  },
  pigeon() {
    // o leque sai do meio das costas; girado para baixo no osso da raiz, ele cobre o uropígio e some na cauda
    const osso = nos.bone_29, [PARADO, VOO] = (process.env.GRAUS || '65,60').split(',').map(Number); posar(clipes.Idle_Wait, 1.5); const pai = root.listNodes().find((n) => n.listChildren().includes(osso)), Wp = pai.getWorldRotation();
    const eixo = (() => { const v = qm(qm(qi(Wp), [1, 0, 0, 0]), Wp); return nor(v.slice(0, 3)); })();
    for (const cl of Object.values(clipes)) { const g = (/^(Travel|Glide)$/.test(cl.getName()) ? VOO : PARADO) * -G, q = [...eixo.map((x) => x * Math.sin(g / 2)), Math.cos(g / 2)], c = canal(cl, 'bone_29', 'rotation'), S = c.getSampler(), T = S.getInput().getArray(); trilha(cl, 'bone_29', 'rotation', [...T].map((t, i) => [t, qm(q, S.getOutput().getElement(i, []))])); }
    console.log('leque', PARADO, VOO);
  },
};
FAZ[ID]();
for (const e of root.listExtensionsUsed()) if (/draco|meshopt/.test(e.extensionName)) e.dispose();
await doc.transform(dedup(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD|JOINTS|WEIGHTS|COLOR)(_\d+)?$/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(SAIDA, doc); console.log(ID, 'gravado', fs.statSync(SAIDA).size, 'bytes (antes', fs.statSync(ENTRADA).size + ')');
