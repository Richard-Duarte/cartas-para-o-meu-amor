// node envelopes.mjs <saida.png> '<js que devolve [ [metodo, ...args], ... ]>' w h cols  -> folha de contato da bancada
import { abrir } from './navegador.mjs'; import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const [, , out, js, w = 480, h = 360, cols = 4] = process.argv; const L = eval(js), W = +w, H = +h, N = +cols, b = await abrir(), p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
p.on('pageerror', (e) => console.log('ERRO', e.message)); p.on('console', (m) => /error/i.test(m.type()) && console.log(m.text()));
await p.goto('http://localhost:5199/envelopes.html'); await p.waitForFunction('window.PRONTO', null, { timeout: 60000 }); const I = [];
for (const [i, [m, ...a]] of L.entries()) { const r = await p.evaluate(([m, a]) => window.L[m](...a), [m, a]); if (r) console.log(a.join(), r); I.push({ input: await p.screenshot(), left: (i % N) * W, top: Math.floor(i / N) * H }); }
await sharp({ create: { width: W * N, height: H * Math.ceil(L.length / N), channels: 3, background: '#fff' } }).composite(I).png().toFile(out); await b.close();
