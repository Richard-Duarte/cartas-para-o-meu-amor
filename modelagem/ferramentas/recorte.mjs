// node recorte.mjs in.png out.png x y w h escala
import { createRequire } from 'node:module'; const sharp = createRequire(import.meta.url)('sharp');
const [,, a, b, x, y, w, h, e = '4'] = process.argv; await sharp(a).extract({ left: +x, top: +y, width: +w, height: +h }).resize(+w * +e, +h * +e, { kernel: 'nearest' }).png().toFile(b);
