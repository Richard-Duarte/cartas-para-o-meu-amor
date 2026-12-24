/**
 * Prepara a pelagem (ou penugem) de um mensageiro e grava dentro do próprio GLB, vértice a vértice:
 *   _PELO  (u8 x4)  comprimento · quanto o fio deita · altura dentro da mecha · tom da mecha
 *   _PENTE (i8 x4)  para onde o fio é penteado (espaço do modelo)
 * Quem desenha os fios é src/components/animals3d/pelagem.js.
 *
 * uso: node modelagem/pelagem.mjs <id> <entrada.glb> <saida.glb>
 * Precisa de: @gltf-transform/{core,extensions,functions}, draco3dgltf, meshoptimizer, sharp.
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { reorder, quantize, prune, dedup } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const [, , ID, ENTRADA, SAIDA] = process.argv;
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(ENTRADA), root = doc.getRoot();

const mul = (a, b) => { const o = Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s], nor = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, tang = (v, n) => add(v, n, -dot(v, n)), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
let sem = 7; const B = root.listBuffers()[0]; const rnd = () => ((sem = (sem * 16807) % 2147483647) - 1) / 2147483646;

// ------------------------------------------------------------------ corpo
const ALVOS = []; let nodo, prim; for (const n of root.listNodes()) for (const pr of n.getMesh()?.listPrimitives() ?? []) if (pr.getMaterial()?.getBaseColorTexture() && (!prim || pr.getAttribute('POSITION').getCount() > prim.getAttribute('POSITION').getCount())) { nodo = n; prim = pr; }
if (!prim) throw new Error('corpo não encontrado');
ALVOS.push([nodo, prim]); for (const n of root.listNodes()) if (/^FoldWing/.test(n.getName())) for (const pr of n.getMesh()?.listPrimitives() ?? []) ALVOS.push([n, pr]);
let centrosTotal = 0, comPelo = 0;
for (const [nodo, prim] of ALVOS) {
const dobrada = /^FoldWing/.test(nodo.getName()), corBase = prim.getMaterial().getBaseColorFactor().slice(0, 3).map((x) => Math.pow(x, 1 / 2.2) * 255);
const A = (n) => prim.getAttribute(n), N = A('POSITION').getCount(), skin = nodo.getSkin(), juntas = skin.listJoints(), ibm = skin.getInverseBindMatrices();
const mats = juntas.map((j, i) => mul(j.getWorldMatrix(), ibm.getElement(i, [])));
const tx = dobrada ? null : await sharp(Buffer.from(prim.getMaterial().getBaseColorTexture().getImage())).raw().toBuffer({ resolveWithObject: true });
const orm = dobrada ? null : await sharp(Buffer.from(prim.getMaterial().getMetallicRoughnessTexture().getImage())).raw().toBuffer({ resolveWithObject: true });
const V = []; for (let i = 0; i < N; i++) {
  const p = A('POSITION').getElement(i, []), nn = A('NORMAL').getElement(i, []), a = A('JOINTS_0').getElement(i, []), w = A('WEIGHTS_0').getElement(i, []), j = a[w.indexOf(Math.max(...w))], M = mats[j], uv = A('TEXCOORD_0')?.getElement(i, []);
  const texel = (t) => { const x = clamp(Math.floor((((uv[0] % 1) + 1) % 1) * t.info.width), 0, t.info.width - 1), y = clamp(Math.floor((((uv[1] % 1) + 1) % 1) * t.info.height), 0, t.info.height - 1), k = (y * t.info.width + x) * t.info.channels; return [t.data[k], t.data[k + 1], t.data[k + 2]]; };
  const c = dobrada ? corBase : texel(tx), mx = Math.max(...c), mn = Math.min(...c), d = mx - mn; let h = 0; if (d) h = mx === c[0] ? ((c[1] - c[2]) / d) * 60 : mx === c[1] ? 120 + ((c[2] - c[0]) / d) * 60 : 240 + ((c[0] - c[1]) / d) * 60;
  V.push({ p: [0, 1, 2].map((r) => M[r] * p[0] + M[4 + r] * p[1] + M[8 + r] * p[2] + M[12 + r]), n: nor([0, 1, 2].map((r) => M[r] * nn[0] + M[4 + r] * nn[1] + M[8 + r] * nn[2])), osso: juntas[j].getName(), h: (h + 360) % 360, s: mx ? d / mx : 0, v: mx / 255, r: dobrada ? 1 : texel(orm)[0] / 255 });
}
const ossoPos = Object.fromEntries(juntas.map((j) => [j.getName(), [...j.getWorldTranslation()]]));
const lo = [0, 1, 2].map((k) => Math.min(...V.map((q) => q.p[k]))), hi = [0, 1, 2].map((k) => Math.max(...V.map((q) => q.p[k]))), ALT = hi[1] - lo[1];

// vizinhança espacial
const G = 0.02, grade = new Map(), chave = (p) => p.map((x) => Math.floor(x / G)).join(); V.forEach((q, i) => { const k = chave(q.p); (grade.get(k) ?? grade.set(k, []).get(k)).push(i); });
const perto = (p, r) => { const o = [], m = Math.ceil(r / G), c = p.map((x) => Math.floor(x / G)); for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) for (let e = -m; e <= m; e++) for (const i of grade.get([c[0] + a, c[1] + b, c[2] + e].join()) ?? []) if (dist(V[i].p, p) < r) o.push(i); return o; };

// direção das mechas esculpidas (crina): para onde a normal menos muda
function mechaEsculpida(q, guia) {
  const viz = perto(q.p, 0.02).filter((i) => dot(V[i].n, q.n) > 0.1); const u = nor(tang(Math.abs(q.n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], q.n)), w = [q.n[1] * u[2] - q.n[2] * u[1], q.n[2] * u[0] - q.n[0] * u[2], q.n[0] * u[1] - q.n[1] * u[0]];
  let a = 0, b = 0, c = 0; for (const i of viz) { const d = add(V[i].n, q.n, -1), x = dot(d, u), y = dot(d, w), e = add(V[i].p, q.p, -1), ex = dot(e, u), ey = dot(e, w), l = Math.hypot(ex, ey) + 1e-4, k = (x * x + y * y) / l; a += (k * ex * ex) / l / l; b += (k * ex * ey) / l / l; c += (k * ey * ey) / l / l; }
  const ang = 0.5 * Math.atan2(2 * b, a - c) + Math.PI / 2; let d = add(u.map((x) => x * Math.cos(ang)), w, Math.sin(ang)); const g = tang(guia, q.n); if (dot(d, g) < 0) d = d.map((x) => -x); return nor(d);
}

// ------------------------------------------------------------------ regras: devolve [comprimento 0..1, deita 0..1, direção]
let olhos = []; try { const fs = await import('node:fs'); olhos = JSON.parse(fs.readFileSync(new URL(`../public/models/${ID}_eyes.json`, import.meta.url))).eyes.map((e) => ({ c: e.c, r: Math.max(e.rw, e.rh) })); } catch {}
const noOlho = (q) => Math.min(1, ...olhos.map((o) => sm(1.12, 1.5, dist(q.p, o.c) / o.r)));
const REGRAS = {
  cat(q) {
    const [x, y, z] = q.p, cab = /^Head_1/.test(q.osso), orelha = /^Ear/.test(q.osso), rabo = /^Tail_(\d)/.exec(q.osso); let c = 0.62, d = 0.72, v = [0, -0.5, -0.9];
    if (y < 0.17) { c = mix(0.24, 0.5, sm(0.06, 0.17, y)); v = [0, -1, -0.12]; d = 0.7; }
    if (cab || orelha) { const f = [0, 0.43, 0.27]; v = add(nor(add(q.p, f, -1)), [0, -0.1, -0.35]); c = mix(0.2, 0.52, sm(0.2, 0.05, z)); if (y < 0.44) c = Math.max(c, mix(0.2, 0.8, sm(0.06, 0.13, Math.abs(x)) * sm(0.2, 0.1, z))); d = 0.75; }
    if (orelha && y > 0.57) { v = [Math.sign(x) * 0.3, 1, 0]; c = mix(0.2, 0.07, sm(0.6, 0.65, y)); d = 0.75; }
    if (rabo) { v = [0, 0.9, -0.35]; c = 0.7; d = 0.62; }
    return [c * q.r, d, v];
  },
  dog(q) {
    const [x, y, z] = q.p, cab = /^Head_1/.test(q.osso), orelha = /^Ear/.test(q.osso), rabo = /^Tail/.test(q.osso); let c = 0.66, d = 0.6, v = [Math.sign(x) * 0.12, -0.6, -0.75];
    if (y < 0.2) c = mix(0.34, 0.6, sm(0.09, 0.2, y)); // barriga e coxas
    if (y < 0.1) { c = mix(0.14, 0.34, sm(0.03, 0.1, y)); v = [0, -1, 0.05]; d = 0.6; }
    const r = Math.hypot(x, (z - 0.055) * 1.05); if (!rabo && !cab && !orelha && y > 0.2 && z > -0.1) { const g = sm(0.2, 0.27, y) * sm(-0.1, -0.02, z); c = mix(c, 1, g); v = add([x * 5, -0.75, (z - 0.05) * 4.5], [0, 0, 0]); d = mix(d, 0.66, g); } // juba: abre em leque e cai
    if (cab) { const f = [0, 0.425, 0.27]; v = add(nor(add(q.p, f, -1)), [0, 0.12, -0.3]); c = mix(0.1, 0.36, sm(0.2, 0.06, z)); d = 0.66; const b = sm(0.075, 0.12, Math.abs(x)) * sm(0.17, 0.09, z) * sm(0.51, 0.44, y); c = mix(c, 0.92, b); if (b > 0.05) v = add(v, [Math.sign(x) * 0.9 * b, -0.5 * b, -0.3 * b]); if (z < 0.03) { c = mix(c, 0.85, sm(0.03, -0.02, z) * sm(0.56, 0.46, y)); } }
    if (orelha) { v = [Math.sign(x) * 0.35, 1, -0.1]; c = 0.26; d = 0.55; }
    if (rabo) { const o = add(q.p, [0, 0.41, -0.18], -1); v = nor([x * 5, o[1], o[2]]); c = 1; d = 0.35; }
    return [c * q.r, d, v];
  },
  horse(q) {
    const [x, y, z] = q.p, crina = q.h > 29 && q.s > 0.42 && q.v > 0.62 && !(z > 0.2 && y < 0.45) && !(y < 0.36 && y > 0.12 && z > -0.13), casco = y < 0.055, couro = !crina && (q.s < 0.4 && q.v > 0.62) && y < 0.33, foc = z > 0.225 && y < 0.4;
    if (casco) return [0, 0, [0, -1, 0]];
    if (crina) { const rabo = z < -0.16; const v = mechaEsculpida(q, rabo ? [0, -0.6, -0.9] : z > 0.12 ? [x * 4, -0.6, 0.5] : [x * 1.5, -1, -0.15]); return [0.95, 0.94, v]; }
    if (couro) return [0, 0, [0, -1, 0]];
    let c = 0.4, d = 0.84, v = [0, -0.45, -0.9]; if (y < 0.18) { v = [0, -1, 0]; c = mix(0.42, 0.34, sm(0.1, 0.18, y)); }
    if (y > 0.33) { v = add(nor(add(q.p, [0, 0.36, 0.33], -1)), [0, 0, -0.3]); c = 0.34; } if (foc) { c = 0.15; d = 0.7; }
    if (y > 0.5 && Math.abs(x) > 0.05) { v = [Math.sign(x) * 0.2, 1, 0]; c = 0.26; }
    return [c * noOlho(q), d, v];
  },
  donkey(q) {
    const [x, y, z] = q.p, couro = (q.h < 27 || q.h > 340) && q.s > 0.42 && y < 0.36, papel = q.v > 0.84 && y < 0.36 && x > 0.05, casco = y < 0.05, crina = q.v < 0.56 && !casco && !couro && (y > 0.3 || z < -0.15), foc = z > 0.24 && y < 0.4;
    if (casco || couro || papel) return [0, 0, [0, -1, 0]];
    if (crina) return [0.85, 0.86, mechaEsculpida(q, z < -0.15 ? [0, -0.8, -0.8] : z > 0.12 ? [x * 3, 0.2, 0.9] : [x * 2, -0.9, -0.5])];
    let c = 0.62, d = 0.76, v = [0, -0.5, -0.85]; if (y < 0.17) { v = [0, -1, 0]; c = 0.52; }
    if (y > 0.33) { v = add(nor(add(q.p, [0, 0.36, 0.36], -1)), [0, 0, -0.3]); c = 0.46; } if (foc) { c = 0.16; d = 0.7; }
    if (y > 0.47 && Math.abs(x) > 0.055) { v = [Math.sign(x) * 0.6, 0.9, 0]; c = 0.5; d = 0.7; }
    return [c * noOlho(q), d, v];
  },
};
// aves: penugem no corpo e na cabeça; asa e cauda ficam lisas, com estrias de pena (4º valor)
const ave = (o) => (q) => { const [x, y, z] = q.p, osso = q.osso.replace('tripo::', '');
  if (dobrada) return q.v < 0.5 ? [0, 0.9, mechaEsculpida(q, [x * 0.4, -0.6, -1]), 1] : [mix(0.75, 0.3, sm(-0.02, -0.2, z)), 0.86, [x * 0.5, -0.45, -1], 0.6];
  if (o.asa.test(osso) && !o.nu(q)) return [0, 0.9, mechaEsculpida(q, o.cauda.test(osso) ? [0, -0.2, -1] : [Math.sign(x), 0.1, -0.5]), 1];
  if (o.nu(q)) return [0, 0, [0, -1, 0]]; const cab = y > o.cab; const v = cab ? add(nor(add(q.p, o.bico, -1)), [0, -0.3, -0.4]) : [x * 1.2, -0.62, -0.75]; return [(cab ? o.cc : o.cb) * noOlho(q) * (o.parcial ? o.parcial(q) : 1), 0.8, v]; };
const perna = /Limb/;
REGRAS.pigeon = ave({ cab: 0.32, bico: [0, 0.34, 0.27], cc: 0.5, cb: 0.95, asa: /^(bone_[78]|Spine_[45]|bone_2[679]|bone_3[0-2])$/, cauda: /^bone_(2[679]|3)/, nu: (q) => (q.h > 14 && q.h < 60 && q.s > 0.42) || q.p[1] < 0.045 || perna.test(q.osso) });
REGRAS.stork = ave({ cab: 0.6, bico: [0, 0.66, 0.2], cc: 0.42, cb: 0.9, asa: /^(bone_(6|7|8|10|11|37|38)|bone_9)$/, cauda: /^bone_3/, nu: (q) => q.s > 0.3 || q.p[1] < 0.24 || perna.test(q.osso), parcial: (q) => sm(0.5, 0.62, q.v) * (q.p[1] > 0.55 ? 1 - sm(0.07, 0.16, q.s) : 1) });
REGRAS.swan = ave({ cab: 0.42, bico: [0, 0.5, 0.17], cc: 0.42, cb: 0.85, asa: /^bone_([789]|1[123])$/, cauda: /^bone_2/, nu: (q) => q.s > 0.24 || q.p[1] < 0.045 });

const regra = REGRAS[ID]; if (!regra) throw new Error('sem regra para ' + ID);
let F = V.map((q) => { const [c, d, v, e = 0] = regra(q); let t = tang(v, q.n); t = Math.hypot(...t) < 0.05 ? tang([0, -1, -0.2], q.n) : t; return { c, d, t: nor(t), duro: c <= 0.001, e }; });

// suaviza (sem deixar o pelo entrar no que é liso)
const viz = V.map((q) => perto(q.p, 0.0125).filter((i) => dot(V[i].n, q.n) > 0.2));
for (let k = 0; k < 4; k++) F = F.map((f, i) => { let c = 0, d = 0, t = [0, 0, 0], w = 0, m = 9; for (const j of viz[i]) { const g = F[j]; c += g.c; d += g.d; t = add(t, g.t); w++; if (g.duro) m = 0; } if (!w) return f; const s = tang(t, V[i].n); return { ...f, c: f.duro ? 0 : k < 2 && m === 0 ? Math.min(f.c, (c / w) * 0.8) : c / w, d: d / w, t: Math.hypot(...s) > 1e-3 ? nor(s) : f.t }; });

// mechas: centros espalhados, mais largos onde o pelo é mais comprido
const LARG = { cat: 0.011, dog: 0.027, horse: 0.009, donkey: 0.013, pigeon: 0.018, stork: 0.016, swan: 0.016 }[ID];
const ordem = V.map((_, i) => i); for (let i = ordem.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ordem[i], ordem[j]] = [ordem[j], ordem[i]]; }
const centros = [], gc = new Map(); for (const i of ordem) { if (F[i].c < 0.02) continue; const r = LARG * mix(0.5, 1.1, F[i].c) * mix(0.8, 1.2, rnd()), k = V[i].p.map((x) => Math.floor(x / 0.03)); let ok = true; for (let a = -1; a <= 1 && ok; a++) for (let b = -1; b <= 1 && ok; b++) for (let e = -1; e <= 1 && ok; e++) for (const c of gc.get([k[0] + a, k[1] + b, k[2] + e].join()) ?? []) if (dist(c.p, V[i].p) < (c.r + r) * 0.72) { ok = false; break; } if (ok) { const c = { p: V[i].p, r, tom: rnd() }; centros.push(c); const kk = k.join(); (gc.get(kk) ?? gc.set(kk, []).get(kk)).push(c); } }
const pelo = new Uint8Array(N * 4), pente = new Int8Array(N * 4);
V.forEach((q, i) => {
  const f = F[i], k = q.p.map((x) => Math.floor(x / 0.03)); let m = null, md = 9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let e = -1; e <= 1; e++) for (const c of gc.get([k[0] + a, k[1] + b, k[2] + e].join()) ?? []) { const d = dist(c.p, q.p) / c.r; if (d < md) { md = d; m = c; } }
  let t = f.t, alt = 0.5, tom = 0.5; if (m) { alt = clamp(1 - md / 1.25); tom = m.tom; if (f.c > 0.02) t = add(t, tang(add(m.p, q.p, -1), q.n), 0.55 / m.r); const l = Math.hypot(...t); if (l > 1) t = t.map((x) => x / l); }
  if (f.c <= 0.02) alt = f.e; pelo.set([f.c, f.d, alt, tom].map((x) => Math.round(clamp(x) * 255)), i * 4); pente.set([...t, 0].map((x) => Math.round(clamp(x, -1, 1) * 127)), i * 4);
});
// o penteado está no espaço do modelo em repouso; a geometria usa o mesmo espaço (só escala uniforme), então vale igual
prim.setAttribute('_PELO', doc.createAccessor('_PELO').setArray(pelo).setType('VEC4').setNormalized(true).setBuffer(B)); prim.setAttribute('_PENTE', doc.createAccessor('_PENTE').setArray(pente).setType('VEC4').setNormalized(true).setBuffer(B));

centrosTotal += centros.length; comPelo += F.filter((f) => f.c > 0.02).length;
}
for (const e of root.listExtensionsUsed()) if (/draco|meshopt/.test(e.extensionName)) e.dispose();
await doc.transform(dedup(), prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|TEXCOORD|JOINTS|WEIGHTS|COLOR)(_\d+)?$/, quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(SAIDA, doc);
const fs = await import('node:fs'); console.log(ID, 'pronto:', Math.round(fs.statSync(SAIDA).size / 1024), 'KB ·', centrosTotal, 'mechas ·', comPelo, 'vértices com pelo');
