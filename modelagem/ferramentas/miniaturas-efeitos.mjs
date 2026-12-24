// node modelagem/ferramentas/miniaturas-efeitos.mjs  -> refaz public/efeitos/*.webp com o efeito de verdade (app em :8080)
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { abrir } from './navegador.mjs';
const sharp = createRequire(import.meta.url)('sharp'); fs.mkdirSync('public/efeitos', { recursive: true });
const carta = (papel) => ({ fromName: 'Você', toName: 'Meu amor', designId: papel, envelopeId: 'classico', sealId: 'coracao', effectId: 'nenhum', messengerId: 'gato', fromAddress: {}, toAddress: {}, pages: [{ id: 'a', blocks: [
  { id: 't', kind: 'text', text: 'Meu bem,', x: 12, y: 8, w: 70, h: 8, size: 34, align: 'left', bold: true },
  { id: 'b', kind: 'text', text: 'Guardei uma coisa para te contar. Senta aqui perto, que eu conto devagar, do começo até hoje.', x: 12, y: 19, w: 76, h: 40, size: 24, align: 'left' }] }] });
const lote = async (papel, ids) => {
  const b = await abrir(), c = await b.newContext({ viewport: { width: 560, height: 760 } }); await c.addInitScript((d) => sessionStorage.setItem('cartas-para-o-meu-amor:draft:v2', JSON.stringify(d)), carta(papel));
  const p = await c.newPage(); await p.goto('http://localhost:8080/escrever?passo=3', { waitUntil: 'domcontentloaded' }); await p.waitForSelector('.estudio canvas'); await p.waitForTimeout(3500);
  await p.evaluate(() => { const n = document.querySelector('[data-letter-page="1"]').cloneNode(true); n.querySelectorAll('.letter-sheet-date').forEach((x) => x.remove()); document.body.replaceChildren(n); n.id = 'alvo'; n.style.cssText += ';width:480px;margin:10px auto;opacity:1;transform:none'; });
  for (const [id, k] of ids) {
    await p.evaluate(async ([id, k]) => { document.querySelectorAll('.letter-effect').forEach((x) => x.remove()); const a = document.getElementById('alvo'); a.classList.toggle('is-blank', id !== 'nenhum'); if (id === 'nenhum') return; const m = await import('/src/components/letters/letterEffects.js'); const r = await m.tocarEfeito(a, id, { quadro: 0 }); r.avanca(r.dur * k); }, [id, k]);
    const r = await p.locator('#alvo').boundingBox(); const png = await p.screenshot({ clip: { x: r.x + 24, y: r.y + 22, width: 432, height: 324 } }); await sharp(png).webp({ quality: 82, effort: 6 }).toFile(`public/efeitos/${id}.webp`);
  }
  await b.close();
};
await Promise.all([lote('classico', [['nenhum', 0], ['maquina', 0.5], ['tinta', 0.5], ['aquarela', 0.5], ['dobradura', 0.55], ['petalas', 0.5], ['borboletas', 0.5]]), lote('noite', [['estrelas', 0.5], ['vela', 0.45]])]);
