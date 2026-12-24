// node quadros.mjs <d|m> [ids]  -> refaz public/jornada/<id>-<d|m>.webp: os quadros parados da página inicial
// (primeira pintura, aparelho sem 3D e movimento reduzido). Precisa do visor ligado.
import fs from 'node:fs';
import { abrir } from './navegador.mjs';
import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const P = { inicio: 0, plane: 0.1, pigeon: 0.222, stork: 0.325, swan: 0.505, terra: 0.545, horse: 0.6, donkey: 0.68, dog: 0.755, cat: 0.825, turtle: 0.895, fim: 1 };
const [, , em = 'd', so] = process.argv, m = em === 'm', b = await abrir(), p = await (await b.newContext({ viewport: m ? { width: 390, height: 844 } : { width: 1600, height: 900 }, deviceScaleFactor: m ? 2 : 1 })).newPage();
fs.mkdirSync('public/jornada', { recursive: true }); await p.goto(`http://localhost:5199/lab.html?dpr=${m ? 2 : 1}`); await p.waitForFunction('window.PRONTO', null, { timeout: 60000 });
for (const [id, q] of Object.entries(P)) { if (so && !so.split(',').includes(id)) continue; await p.evaluate((q) => window.L.q(q, 1), q); const o = `public/jornada/${id}-${em}.webp`; await sharp(await p.screenshot()).webp({ quality: 76, effort: 5 }).toFile(o); console.log(o, Math.round(fs.statSync(o).size / 1024) + ' KB'); }
await b.close();
