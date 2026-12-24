// node miniaturas.mjs  -> refaz public/envelopes/*.webp e public/selos/*.webp a partir do próprio 3D (visor ligado)
import fs from 'node:fs'; import { abrir } from './navegador.mjs'; import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const ids = (n) => [...fs.readFileSync('src/lib/envelopes.ts', 'utf8').split(`export const ${n}`)[1].split('];')[0].matchAll(/id: "(\w+)"/g)].map((m) => m[1]);
const b = await abrir(), p = await (await b.newContext({ viewport: { width: 480, height: 360 } })).newPage(); await p.goto('http://localhost:5199/envelopes.html'); await p.waitForFunction('window.PRONTO', null, { timeout: 60000 });
const grava = async (o) => sharp(await p.screenshot()).webp({ quality: 82, effort: 6 }).toFile(o); fs.mkdirSync('public/envelopes', { recursive: true }); fs.mkdirSync('public/selos', { recursive: true });
for (const e of ids('ENVELOPES')) { await p.evaluate((e) => window.L.mostra(e, 'coracao', 0, 0.3, 2.35), e); await grava(`public/envelopes/${e}.webp`); }
for (const s of ids('SEALS')) { await p.evaluate((s) => window.L.selo(s, 0.3), s); await grava(`public/selos/${s}.webp`); }
await b.close();
