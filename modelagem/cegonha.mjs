/**
 * Conserta a cegonha: tira as pintas da plumagem, redesenha os olhos, troca a asa fechada por penas em fileiras
 * e estica as pernas no voo (antes um pé atravessava a cauda). A parte pesada fica em cegonha.py.
 *
 *   node modelagem/cegonha.mjs tira <entrada.glb> <pasta>            tira malha, pose e texturas
 *   python modelagem/cegonha.py <pasta>                              texturas novas e asa fechada
 *   node modelagem/cegonha.mjs grava <entrada.glb> <pasta> <saida.glb>
 *   node modelagem/pelagem.mjs stork <saida.glb> public/models/stork.glb
 */
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
const [, , MODO, ENTRADA, PASTA, SAIDA] = process.argv; await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(ENTRADA), root = doc.getRoot(), nos = Object.fromEntries(root.listNodes().map((n) => [n.getName(), n])), clipes = Object.fromEntries(root.listAnimations().map((a) => [a.getName(), a]));
const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const ap = (M, p, w = 1) => [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r] * w), nor = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
const qm = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], qi = (q) => [-q[0], -q[1], -q[2], q[3]], qv = (q, v) => { const r = qm(qm(q, [...v, 0]), qi(q)); return r.slice(0, 3); };
const qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], slerp = (a, b, t) => { let d = qdot(a, b); if (d < 0) { b = b.map((x) => -x); d = -d; } if (d > 0.9995) return nor4(a.map((x, i) => x + (b[i] - x) * t)); const th = Math.acos(d), s = Math.sin(th); return a.map((x, i) => (Math.sin((1 - t) * th) * x + Math.sin(t * th) * b[i]) / s); }, nor4 = (q) => { const l = Math.hypot(...q); return q.map((x) => x / l); };
const entre = (a, b) => { a = nor(a); b = nor(b); const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], w = 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return nor4([...c, w]); };
let PESO = 0;
/** Põe os ossos na pose do clipe no tempo t. */
function posar(nome, t) { for (const c of clipes[nome].listChannels()) { const s = c.getSampler(), T = s.getInput().getArray(), v = s.getOutput(); let i = 0; while (i < T.length - 1 && T[i] < t) i++; const p = c.getTargetPath(), n = c.getTargetNode(); if (p === 'weights') { PESO = v.getArray()[i * (v.getArray().length / T.length)]; continue; } const q = v.getElement(i, []); if (p === 'rotation') n.setRotation(q); else if (p === 'translation') n.setTranslation(q); else n.setScale(q); } }
const giroMundo = (n) => n.getWorldRotation(), onde = (n) => n.getWorldTranslation();
function pele(no, pr) { const sk = no.getSkin(), J = sk.listJoints(), ib = sk.getInverseBindMatrices(), M = J.map((j, i) => mul(j.getWorldMatrix(), ib.getElement(i, []))), P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), a = pr.getAttribute('JOINTS_0'), w = pr.getAttribute('WEIGHTS_0'), alvo = pr.listTargets()[0]?.getAttribute('POSITION'), n = P.getCount(), op = new Float32Array(n * 3), on = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const p = P.getElement(i, []), nn = N.getElement(i, []), j = a.getElement(i, []), k = w.getElement(i, []); if (alvo && PESO) { const d = alvo.getElement(i, []); for (let q = 0; q < 3; q++) p[q] += d[q] * PESO; } const A = [0, 0, 0], B = [0, 0, 0]; for (let q = 0; q < 4; q++) if (k[q]) { const x = ap(M[j[q]], p), y = ap(M[j[q]], nn, 0); for (let r = 0; r < 3; r++) { A[r] += x[r] * k[q]; B[r] += y[r] * k[q]; } } op.set(A, i * 3); on.set(nor(B), i * 3); } return [op, on, M]; }
const corpo = nos.Stork, prim = corpo.getMesh().listPrimitives()[0], mat = prim.getMaterial();
const esc = (n, a) => fs.writeFileSync(`${PASTA}/${n}`, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
if (MODO === 'tira') {
  fs.mkdirSync(PASTA, { recursive: true }); const tudo = (at, k) => { const o = new Float32Array(at.getCount() * k), e = []; for (let i = 0; i < at.getCount(); i++) { at.getElement(i, e); for (let j = 0; j < k; j++) o[i * k + j] = e[j]; } return o; };
  esc('uv.f32', tudo(prim.getAttribute('TEXCOORD_0'), 2)); esc('base_pos.f32', tudo(prim.getAttribute('POSITION'), 3)); esc('ix.u32', Uint32Array.from(prim.getIndices().getArray()));
  posar('Idle_Wait', 0.5); const [p, n] = pele(corpo, prim); esc('parada_pos.f32', p); esc('parada_nor.f32', n); const fw = {}; for (const k of ['FoldWing_L', 'FoldWing_R']) { const no = nos[k], [q, , M] = pele(no, no.getMesh().listPrimitives()[0]); fw[k] = M[no.getSkin().listJoints().findIndex((j) => j.getName() === (k === 'FoldWing_L' ? 'FW' : 'FW_R'))]; esc(k + '.f32', q); }
  const pernas = {}; for (const [c, t] of [['Idle_Wait', 0.5], ['Travel', 0.4], ['Glide', 0.4]]) { posar(c, t); pernas[c] = Object.fromEntries(Object.keys(nos).filter((k) => /Limb|^bone_(12|22|16|25)$/.test(k)).map((k) => [k, onde(nos[k]).map((x) => +x.toFixed(3))])); }
  posar('Travel', 0.4); esc('voo_pos.f32', pele(corpo, prim)[0]);
  fs.writeFileSync(`${PASTA}/dados.json`, JSON.stringify({ fw, pernas })); for (const [k, t] of [['cor', mat.getBaseColorTexture()], ['normal', mat.getNormalTexture()], ['orm', mat.getMetallicRoughnessTexture()]]) await sharp(Buffer.from(t.getImage())).removeAlpha().png().toFile(`${PASTA}/${k}.png`);
  console.log(JSON.stringify(pernas, null, 0));
}
if (MODO === 'grava') {
  const ler = (n, C) => { const b = fs.readFileSync(`${PASTA}/${n}`); return new C(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); }, B = root.listBuffers()[0], novo = (a, t, n) => doc.createAccessor(n).setArray(a).setType(t).setBuffer(B);
  for (const [t, f, q] of [[mat.getBaseColorTexture(), 'cor_nova', 90], [mat.getMetallicRoughnessTexture(), 'orm_nova', 84], [mat.getNormalTexture(), 'normal_nova', 88]]) t.setImage(new Uint8Array(await sharp(`${PASTA}/${f}.png`).webp({ quality: q, effort: 6 }).toBuffer())).setMimeType('image/webp');
  for (const [k, osso] of [['FoldWing_L', 'FW'], ['FoldWing_R', 'FW_R']]) { const no = nos[k], ps = no.getMesh().listPrimitives(), j = no.getSkin().listJoints().findIndex((x) => x.getName() === osso), pr = ps[0]; for (const x of ps.slice(1)) { no.getMesh().removePrimitive(x); x.dispose(); }
    const P = ler(k + '_pos.f32', Float32Array), n = P.length / 3, J = new Uint8Array(n * 4), W = new Float32Array(n * 4); for (let i = 0; i < n; i++) { J[i * 4] = j; W[i * 4] = 1; }
    for (const s of pr.listSemantics()) pr.setAttribute(s, null); pr.setAttribute('POSITION', novo(P, 'VEC3', k)).setAttribute('NORMAL', novo(ler(k + '_nor.f32', Float32Array), 'VEC3')).setAttribute('JOINTS_0', novo(J, 'VEC4')).setAttribute('WEIGHTS_0', novo(W, 'VEC4')).setIndices(novo(Uint16Array.from(ler(k + '_ix.u32', Uint32Array)), 'SCALAR')); }
  // pernas no voo: quadril, joelho e tornozelo esticados para trás, iguais dos dois lados; a bacia não gira mais
  const LADOS = [['tripo::0_Right_Limb_0', 'tripo::0_Right_Limb_1', 'tripo::0_Right_Limb_2'], ['bone_22', 'tripo::0_Left_Limb_0', 'tripo::0_Left_Limb_1']], ANG = [58, 80, 138].map((g) => (g * Math.PI) / 180), rx = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
  posar('Idle_Wait', 0.5); const bacia = nos.bone_12.getRotation(), Wb = giroMundo(nos.bone_12), parado = {}, voo = {};
  LADOS.forEach((l, s) => { let pai = Wb; l.forEach((nm, i) => { parado[nm] = nos[nm].getRotation(); const w = qm(rx(ANG[i] + (s ? 0.05 : -0.05)), giroMundo(nos[nm])); voo[nm] = nor4(qm(qi(pai), w)); pai = w; }); });
  const graus = (a, b) => (2 * Math.acos(Math.min(1, Math.abs(qdot(a, b)))) * 180) / Math.PI;
  for (const nome of ['Travel', 'Glide', 'Arrive']) { const cl = clipes[nome], canal = (nm) => cl.listChannels().find((c) => c.getTargetNode().getName() === nm && c.getTargetPath() === 'rotation'), sb = canal('bone_12').getSampler(), T0 = sb.getInput().getArray(), R0 = sb.getOutput(), fim = T0[T0.length - 1], n = Math.round(fim * 30) + 1, T = Float32Array.from({ length: n }, (_, i) => (i / (n - 1)) * fim), ent = novo(T, 'SCALAR');
    const pesoEm = (t) => { let i = 0; while (i < T0.length - 1 && T0[i] < t) i++; return Math.min(1, graus(R0.getElement(i, []), bacia) / 60); };
    const poe = (nm, f) => { const v = new Float32Array(n * 4); let a = null; for (let i = 0; i < n; i++) { let q = f(T[i]); if (a && qdot(a, q) < 0) q = q.map((x) => -x); a = q; v.set(q, i * 4); } const s = doc.createAnimationSampler().setInput(ent).setOutput(novo(v, 'VEC4')).setInterpolation('LINEAR'); cl.addSampler(s); canal(nm).setSampler(s); };
    const pesos = [...T].map(pesoEm); LADOS.forEach((l, s) => l.forEach((nm, i) => poe(nm, (t) => { const w = pesos[Math.round((t / fim) * (n - 1))], bal = 0.05 * Math.sin((2 * Math.PI * t) / fim + s * 1.6 + i * 0.7) * w; return nor4(qm(slerp(parado[nm], voo[nm], w * w * (3 - 2 * w)), rx(bal))); }))); poe('bone_12', () => bacia); }
  for (const e of root.listExtensionsUsed()) if (/draco/.test(e.extensionName)) e.dispose(); // sai sem Draco: pelagem.mjs recomprime
  await io.write(SAIDA, doc); console.log('gravado', Math.round(fs.statSync(SAIDA).size / 1024), 'KB');
}
