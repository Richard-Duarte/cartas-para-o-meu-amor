// node furo.mjs out.png cell cols '[["/models/x.glb","js antes",[clip,t,az,el,d,ty]],...]'
import { abrir } from './navegador.mjs';
import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const [,, out, cell, cols, spec, dsf = '1'] = process.argv, L = JSON.parse(spec), W = +cell, C = +cols, D = +dsf; const b = await abrir();
const im = await Promise.all(L.map(async ([u, js, a]) => { const c = await b.newContext({ viewport: { width: W, height: W }, deviceScaleFactor: D }), p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(`http://localhost:5199/visor.html?dpr=${D}&m=${u}`); await p.waitForFunction('window.PRONTO', null, { timeout: 40000 }); await p.evaluate(([js, a]) => { if (js) (0, eval)(js); const [n, t, az = 0.55, el = 0.18, d = 2, ty = 0.31, lid = 0] = a; V.lid(lid); V.pose(n, t, az, el, d, ty); }, [js, a]); return p.screenshot(); }));
await b.close(); const w = W * D; await sharp({ create: { width: w * C, height: w * Math.ceil(im.length / C), channels: 3, background: '#222' } }).composite(im.map((q, i) => ({ input: q, left: (i % C) * w, top: Math.floor(i / C) * w }))).png().toFile(out);
