// node hd.mjs out.png '[[p,t,"js"],...]' w h dsf cols extra page  -> captura em densidade real (deviceScaleFactor)
import { abrir } from './navegador.mjs';
import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const [,, out, js, w = '1440', h = '810', dsf = '2', cols = '1', extra = '', pg = 'lab'] = process.argv; const L = JSON.parse(js);
const b = await abrir(); const c = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dsf }), p = await c.newPage();
const vistos = new Set(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { let t = m.text(); if (/not valid|GL Driver/.test(t)) return; t = t.slice(0, 700); if (!vistos.has(t)) { vistos.add(t); console.log(m.type(), t); } } }); p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 600)));
await p.goto(`http://localhost:5199/${pg}.html?dpr=${dsf}&${extra}`); await p.waitForFunction('window.PRONTO', null, { timeout: 60000 }).catch(() => console.log('sem PRONTO'));
const im = []; for (const [pp, t, x] of L) { await p.evaluate(([a, b, x]) => { if (x) (0, eval)(x); window.L.q(a, b); }, [pp, t ?? 1, x]); im.push(await p.screenshot()); }
await b.close(); const n = im.length, C = +cols, W = Math.round(+w * +dsf), H = Math.round(+h * +dsf);
await sharp({ create: { width: W * C, height: H * Math.ceil(n / C), channels: 3, background: '#222' } }).composite(im.map((q, i) => ({ input: q, left: (i % C) * W, top: Math.floor(i / C) * H }))).png().toFile(out); console.log(W * C, H * Math.ceil(n / C));
