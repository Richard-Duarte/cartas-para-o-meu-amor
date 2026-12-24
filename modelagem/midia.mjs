// Gera as mídias dos mensageiros a partir dos próprios modelos 3D:
//   public/messengers/cutout/<id>.webp   foto sem fundo
//   public/messengers/previews/<id>.jpg  capa e  <id>.mp4  prévia em laço (6 s)
//   public/stickers/msg-<id>.png         adesivo recortado, com borda branca
//   public/messengers/<id>.webp e <id>-arrive.webp   miniaturas animadas redondas (painel de administração)
// Uso: npx vite --config modelagem/vite.config.mjs   (em outro terminal)
//      node modelagem/midia.mjs cat,dog [fotos|videos|miniaturas|tudo]
import { abrir as navegador } from './ferramentas/navegador.mjs';
import sharp from 'sharp';
import { spawn } from 'node:child_process';
import path from 'node:path';
const raiz = path.resolve(import.meta.dirname, '..'), pub = (...p) => path.join(raiz, 'public', ...p);
const ids = (process.argv[2] || 'plane,pigeon,stork,swan,horse,dog,cat,donkey,turtle').split(','), modo = process.argv[3] || 'tudo';
const DUR = 6, FPS = 24, N = DUR * FPS;
// foto: [clipe, tempo, azimute, elevação, distância, alvo Y] · roteiro: trechos de clipe · cam: [azimute, balanço, elevação, distância, alvo Y, altura do voo]
const R = {
  pigeon: { foto: ['Travel', 0.12, 0.62, 0.1, 2.25, 0.33], roteiro: [['Travel', 0, 2.6], ['Glide', 2.6, 4.1], ['Travel', 4.1, 6]], cam: [0.6, 0.34, 0.1, 2.35, 0.36, 0.05] },
  plane: { foto: ['Travel', 0.2, 0.6, 0.14, 1.95, 0.25], roteiro: [['Travel', 0, 6]], cam: [0.6, 0.4, 0.13, 2.05, 0.29, 0.04] },
  stork: { foto: ['Idle_Wait', 0.6, 0.62, 0.08, 2.15, 0.41], roteiro: [['Idle_Wait', 0, 1.4], ['Travel', 1.4, 4.6], ['Idle_Wait', 4.6, 6]], cam: [0.62, 0.3, 0.08, 2.75, 0.42, 0] },
  swan: { foto: ['Idle_Wait', 0.6, 0.6, 0.1, 1.85, 0.31], roteiro: [['Idle_Wait', 0, 1.4], ['Travel', 1.4, 4.6], ['Idle_Wait', 4.6, 6]], cam: [0.6, 0.3, 0.1, 2.6, 0.36, 0] },
  horse: { foto: ['Idle_Wait', 0.4, 0.62, 0.1, 1.72, 0.315], roteiro: [['Idle_Wait', 0, 1.1], ['Travel', 1.1, 3.9], ['Idle_Wait', 3.9, 6]], cam: [0.62, 0.36, 0.1, 1.95, 0.32, 0] },
  donkey: { foto: ['Idle_Wait', 0.4, 0.62, 0.1, 1.72, 0.32], roteiro: [['Idle_Wait', 0, 1.1], ['Travel', 1.1, 3.9], ['Idle_Wait', 3.9, 6]], cam: [0.62, 0.36, 0.1, 1.95, 0.32, 0] },
  dog: { foto: ['Idle_Wait', 0.5, 0.52, 0.08, 1.68, 0.315], roteiro: [['Travel', 0, 2], ['Idle_Wait', 2, 3.2], ['Fidget_1', 3.2, 5.2], ['Idle_Wait', 5.2, 6]], cam: [0.5, 0.32, 0.09, 1.95, 0.325, 0] },
  cat: { foto: ['Idle_Wait', 0.5, 0.52, 0.08, 1.7, 0.325], roteiro: [['Travel', 0, 2], ['Idle_Wait', 2, 2.9], ['Fidget_1', 2.9, 5.3], ['Idle_Wait', 5.3, 6]], cam: [0.52, 0.32, 0.09, 1.95, 0.33, 0] },
  turtle: { foto: ['Idle_Wait', 0.5, 0.62, 0.14, 1.32, 0.17], roteiro: [['Idle_Wait', 0, 1], ['Travel', 1, 4.4], ['Idle_Wait', 4.4, 6]], cam: [0.62, 0.34, 0.14, 1.5, 0.18, 0] },
};
const nav = await navegador();
async function abrir(id, lado, dpr, alfa) {
  const p = await nav.newPage({ viewport: { width: lado, height: lado }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => console.log(id, e.message));
  await p.goto(`http://localhost:5199/visor.html?m=/models/${id}.glb&dpr=${dpr}${alfa ? '&alpha=1' : ''}`); await p.waitForFunction('window.PRONTO', null, { timeout: 30000 }); return p;
}
const quadro = (p, tipo, q) => p.evaluate(([t, k]) => document.getElementById('c').toDataURL(t, k), [tipo, q]).then((u) => Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'));
async function fotos(id) {
  const p = await abrir(id, 900, 2, true); await p.evaluate((f) => { V.cena.traverse((o) => { if (o.material?.isShadowMaterial) o.visible = false; }); V.pose(...f); }, R[id].foto);
  const png = await quadro(p, 'image/png'); await p.close();
  const corte = await sharp(png).trim({ threshold: 8 }).toBuffer(), m = await sharp(corte).metadata(), lado = Math.max(m.width, m.height);
  const quad = (folga) => { const L = Math.round(lado * folga); return sharp({ create: { width: L, height: L, channels: 4, background: '#0000' } }).composite([{ input: corte, left: Math.round((L - m.width) / 2), top: Math.round((L - m.height) / 2) }]).png().toBuffer(); };
  await sharp(await quad(1.06)).resize(800, 800).webp({ quality: 86, alphaQuality: 92, smartSubsample: true }).toFile(pub('messengers', 'cutout', id + '.webp'));
  // adesivo: alfa dilatado vira a borda branca; um fio de sombra separa do papel claro
  const L = 384, bicho = await sharp(await quad(1.17)).resize(L, L).toBuffer(), a = await sharp(bicho).extractChannel(3).raw().toBuffer(), r = 11, borda = Buffer.alloc(L * L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) if (a[y * L + x] > 110) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (i * i + j * j <= r * r && X >= 0 && Y >= 0 && X < L && Y < L) borda[Y * L + X] = 255; }
  const suave = (b, k) => sharp(b, { raw: { width: L, height: L, channels: 1 } }).blur(k).extractChannel(0).raw().toBuffer(), mac = await suave(borda, 1.1), som = await suave(mac, 3.2), base = Buffer.alloc(L * L * 4);
  for (let i = 0; i < L * L; i++) { const w = mac[i] / 255, s = (som[Math.max(0, i - 3 * L)] / 255) * 0.3 * (1 - w), A = w + s; base[i * 4] = (255 * w + 70 * s) / (A || 1); base[i * 4 + 1] = (253 * w + 40 * s) / (A || 1); base[i * 4 + 2] = (250 * w + 40 * s) / (A || 1); base[i * 4 + 3] = 255 * A; }
  await sharp(base, { raw: { width: L, height: L, channels: 4 } }).composite([{ input: bicho }]).png({ palette: true, quality: 92, effort: 8 }).toFile(pub('stickers', `msg-${id}.png`));
}
async function video(id) {
  const p = await abrir(id, 720, 1, false), { roteiro, cam } = R[id];
  await p.evaluate(([r, d]) => { V.estudio(); window.Q = V.roteiro(r, d); }, [roteiro, DUR]);
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', pub('messengers', 'previews', id + '.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < N; i++) {
    const t = i / FPS, f = (2 * Math.PI * t) / DUR, [az, bal, el, d, ty, alto] = cam;
    await p.evaluate(([t, ...c]) => Q(t, ...c), [t, az + bal * Math.sin(f), el, d, ty + alto * 0.5, alto ? alto * (1.6 + Math.sin(f * 2)) : 0]);
    const jpg = await quadro(p, 'image/jpeg', 0.95); if (!i) await sharp(jpg).jpeg({ quality: 86, mozjpeg: true }).toFile(pub('messengers', 'previews', id + '.jpg'));
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise((r) => ff.on('close', r)); await p.close();
}
async function miniaturas(id) {
  const L = 220, p = await abrir(id, 440, 1, false), { cam } = R[id], disco = Buffer.from(`<svg width="${L}" height="${L}"><defs><radialGradient id="g"><stop offset=".8" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle cx="${L / 2}" cy="${L / 2}" r="${L / 2}" fill="url(#g)"/></svg>`);
  for (const [arq, clipe, dur] of [[id, 'Travel', 2], [id + '-arrive', 'Celebrate', 0]]) {
    const n = await p.evaluate(([c, d]) => { V.estudio(); const D = d || V.nomes.find((x) => x[0] === c)[1]; window.Q = V.roteiro([[c, 0, D]], D); return Math.round(D * 15); }, [clipe, dur]), partes = [];
    for (let i = 0; i < n; i++) { const [az, , el, d, ty, alto] = cam; await p.evaluate((a) => Q(...a), [i / 15, az, el, d * 1.08, ty, alto]); partes.push(await sharp(await quadro(p, 'image/png')).resize(L, L).ensureAlpha().composite([{ input: disco, blend: 'dest-in' }]).raw().toBuffer()); }
    await sharp(Buffer.concat(partes), { raw: { width: L, height: L * n, channels: 4, pageHeight: L } }).webp({ quality: 72, loop: 0, delay: Array(n).fill(67), effort: 5 }).toFile(pub('messengers', arq + '.webp'));
  }
  await p.close();
}
for (let i = 0; i < ids.length; i += 3) await Promise.all(ids.slice(i, i + 3).flatMap((id) => [['tudo', 'fotos'].includes(modo) && fotos(id), ['tudo', 'videos'].includes(modo) && video(id), ['tudo', 'miniaturas'].includes(modo) && miniaturas(id)]).filter(Boolean));
await nav.close();
