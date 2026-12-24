// node folha.mjs out.png cols cell arquivo... — folha de contato de imagens locais (fundo xadrez para ver transparência)
import { abrir } from './navegador.mjs';
import fs from 'node:fs';import path from 'node:path';
const [,,out,cols,cell,...fsx]=process.argv,W=+cell;const T={'.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.gif':'image/gif'};
const b=await abrir();const p=await b.newPage({viewport:{width:W*+cols,height:(W+16)*Math.ceil(fsx.length/+cols)}});
await p.setContent('<body style="margin:0;display:flex;flex-wrap:wrap;font:11px sans-serif;background:#ddd">'+fsx.map(f=>{const s=fs.readFileSync(f);return `<div style="width:${W}px"><img id=i src="data:${T[path.extname(f)]};base64,${s.toString('base64')}" style="width:${W}px;height:${W}px;object-fit:contain;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0 0/20px 20px"><div style="height:16px;overflow:hidden">${path.basename(path.dirname(f))}/${path.basename(f)}</div></div>`}).join(''));
await p.waitForTimeout(400);console.log((await p.evaluate(()=>[...document.images].map(i=>i.naturalWidth+'x'+i.naturalHeight))).join(' '));await p.screenshot({path:out});await b.close();
