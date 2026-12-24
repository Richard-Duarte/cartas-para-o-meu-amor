// node lab.mjs out.png '[[p,t,"js opcional"],...]' w h cols extraQuery dpr
import { abrir } from './navegador.mjs';
import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const [,, out, js, w = '1440', h = '810', cols = '1', extra = '', dpr = '1'] = process.argv; const L = JSON.parse(js);
const b = await abrir(); const p = await b.newPage({ viewport: { width: +w, height: +h } });
const vistos = new Set(); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') { let t = m.text(); if (/not valid|GL Driver/.test(t)) return; const i = t.indexOf('ERROR:'); if (i > 0) t = t.slice(i, i + 700); t = t.slice(0, 800); if (!vistos.has(t)) { vistos.add(t); console.log(m.type(), t); } } }); p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 600)));
await p.goto(`http://localhost:5199/${process.argv[9]||'lab'}.html?dpr=${dpr}&${extra}`); await p.waitForFunction('window.PRONTO', null, { timeout: 40000 }).catch(() => console.log('sem PRONTO'));
const im = []; for (const [pp, t, x] of L) { const r = await p.evaluate(([a, b, x]) => { let r; if (x) r = (0, eval)(x); window.L.q(a, b); return r; }, [pp, t ?? 1, x]); if (r !== undefined && r !== null && typeof r !== 'object' && r !== 1) console.log(pp, r); im.push(await p.screenshot()); }
await b.close(); const n = im.length, C = +cols, W = +w, H = +h; const esc = C > 1 ? 1 / C * 1.6 : 1, cw = Math.round(W * Math.min(1, esc)), ch = Math.round(H * Math.min(1, esc));
await sharp({ create: { width: cw * C, height: ch * Math.ceil(n / C), channels: 3, background: '#222' } }).composite(await Promise.all(im.map(async (q, i) => ({ input: await sharp(q).resize(cw, ch).toBuffer(), left: (i % C) * cw, top: Math.floor(i / C) * ch })))).png().toFile(out);
