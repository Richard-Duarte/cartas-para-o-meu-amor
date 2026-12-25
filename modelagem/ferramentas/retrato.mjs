// Retrato sem fundo, com luz de estúdio macia, para a vitrine "Escolha quem leva": public/messengers/retrato/<id>.webp
// Os sete primeiros mensageiros usam a arte original; gato e Spitz saem daqui, com a mesma luz.
// Uso: npx vite --config modelagem/vite.config.mjs   (em outro terminal)
//      node modelagem/ferramentas/retrato.mjs [pasta-de-saída]
import { abrir as navegador } from './navegador.mjs';
import { createRequire } from 'node:module';
import path from 'node:path';
const sharp = createRequire(import.meta.url)('sharp'), raiz = path.resolve(import.meta.dirname, '../..'), saida = process.argv[2] || path.join(raiz, 'public/messengers/retrato');
// [clipe, tempo, azimute, elevação, distância, alvo Y] e luz [ambiente, sol, preenchimento, contorno]
const R = {
  cat: { pose: ['Idle_Wait', 1.4, 0.42, 0.1, 1.75, 0.325], luz: [0.4, 1.6, 0.45, 0.7], liso: true }, // pelo curto: sem a camada de fios
  dog: { pose: ['Idle_Wait', 0.5, 0.75, 0.1, 1.75, 0.315], luz: [0.28, 1.1, 0.35, 0.4] },
};
const extra = process.argv[3] ? JSON.parse(process.argv[3]) : null, lista = extra || Object.entries(R).map(([id, r]) => ({ id, ...r }));
const nav = await navegador();
await Promise.all(lista.map(async ({ id, nome = id, pose, luz, liso }) => {
  const p = await nav.newPage({ viewport: { width: 900, height: 900 } }); p.on('pageerror', (e) => console.log(id, e.message));
  await p.goto(`http://localhost:5199/visor.html?m=/models/${id}.glb&dpr=2&alpha=1`); await p.waitForFunction('window.PRONTO', null, { timeout: 30000 });
  const url = await p.evaluate(([f, [amb, sol, cheio, borda], liso]) => {
    const s = V.cena; s.environmentIntensity = amb; const [a, b] = s.children.filter((o) => o.isDirectionalLight); a.intensity = sol; a.position.set(f[2] < 0 ? -1.4 : 1.4, 2.6, 2.4); b.intensity = borda; b.position.x = f[2] < 0 ? 2 : -2;
    s.traverse((o) => { if (liso && o.name === 'Pelagem') o.visible = false; if (o.isHemisphereLight) o.intensity = cheio; if (o.material?.isShadowMaterial) o.visible = false; }); V.pose(...f); return document.getElementById('c').toDataURL('image/png');
  }, [pose, luz, liso]);
  const corte = await sharp(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')).trim({ threshold: 8 }).toBuffer(), m = await sharp(corte).metadata(), L = Math.round(Math.max(m.width, m.height) * 1.06);
  const quad = await sharp({ create: { width: L, height: L, channels: 4, background: '#0000' } }).composite([{ input: corte, left: Math.round((L - m.width) / 2), top: Math.round((L - m.height) / 2) }]).png().toBuffer();
  await sharp(quad).resize(800, 800).webp({ quality: 88, alphaQuality: 92, smartSubsample: true }).toFile(path.join(saida, nome + '.webp')); await p.close();
}));
await nav.close();
