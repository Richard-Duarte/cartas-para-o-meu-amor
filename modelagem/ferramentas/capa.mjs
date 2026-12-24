// node modelagem/ferramentas/capa.mjs saida.jpg  -> imagem da prévia de link (visor ligado)
import { abrir } from './navegador.mjs'; import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const b = await abrir(), p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto('http://localhost:5199/capa.html'); await p.waitForFunction('window.PRONTO', null, { timeout: 80000 });
await sharp(await p.screenshot()).resize(1200, 630, { kernel: 'lanczos3' }).jpeg({ quality: 86, mozjpeg: true }).toFile(process.argv[2]); await b.close();
