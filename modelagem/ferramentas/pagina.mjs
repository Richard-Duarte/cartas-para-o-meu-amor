// node pagina.mjs saida.png '[p,...]' largura altura colunas consulta [toque] -> página inicial rolada até cada ponto p da viagem (0..1); p > 1 = pixels abaixo dela
import { abrir } from './navegador.mjs';
import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const [, , out, js, w = '1440', h = '810', cols = '2', q = 'cena=3d', toque] = process.argv, L = JSON.parse(js), W = +w, H = +h, C = +cols;
const b = await abrir(), c = await b.newContext({ viewport: { width: W, height: H }, hasTouch: !!toque, isMobile: !!toque, reducedMotion: q.includes('parado') ? 'reduce' : 'no-preference' }), p = await c.newPage();
const vistos = new Set(); p.on('console', (m) => { const t = m.text().slice(0, 400); if (/error|warning/.test(m.type()) && !/KHR_par|GL Driver|fonts.g|ERR_/.test(t) && !vistos.has(t)) { vistos.add(t); console.log(m.type(), t); } }); p.on('pageerror', (e) => console.log('PAGEERR', e.message.slice(0, 500)));
await p.goto(`http://localhost:${process.env.PORTA || 8080}/?${q}`, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(6500);
const im = []; for (const x of L) {
  await p.evaluate((x) => { const j = document.querySelector('.jornada'), r = j.getBoundingClientRect(), t = scrollY + r.top, l = r.height - innerHeight; scrollTo({ top: x <= 1 ? t + x * l : t + r.height + x - 1, behavior: 'instant' }); }, x);
  if (q.includes('3d')) await p.waitForFunction(() => document.querySelector('.jornada-canvas')?.style.opacity === '1', null, { timeout: 45000 }).catch(() => console.log('3D não abriu em', x)); await p.waitForTimeout(q.includes('3d') ? 4200 : 900); im.push(await p.screenshot()); }
console.log('largura extra:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await b.close();
const k = C > 1 ? Math.min(1, 1800 / (W * C)) : 1, cw = Math.round(W * k), ch = Math.round(H * k);
await sharp({ create: { width: cw * C, height: ch * Math.ceil(im.length / C), channels: 3, background: '#222' } }).composite(await Promise.all(im.map(async (s, i) => ({ input: await sharp(s).resize(cw, ch).toBuffer(), left: (i % C) * cw, top: Math.floor(i / C) * ch })))).png().toFile(out);
