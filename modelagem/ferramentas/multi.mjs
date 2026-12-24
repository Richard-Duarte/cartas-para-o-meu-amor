// node multi.mjs out.png cols cell '[["url",[clip,t,az,el,d,ty,lid]],...]'  — um navegador, abas em paralelo
import { abrir } from './navegador.mjs';
const [,,out,cols,cell,spec]=process.argv; const items=JSON.parse(spec), W=+cell;
const b=await abrir();
const urls=[...new Set(items.map(i=>i[0]))], got=new Map();
await Promise.all(urls.map(async u=>{const p=await b.newPage({viewport:{width:W,height:W}});p.on('pageerror',e=>console.log('PAGEERR',u,e.message));await p.goto('http://localhost:5199/visor.html?m='+u);await p.waitForFunction('window.PRONTO',null,{timeout:30000});
 for(const it of items.filter(i=>i[0]===u)){const [n,t,az=.55,el=.18,d=2,ty=.31,lid=0]=it[1];await p.evaluate(([n,t,az,el,d,ty,lid])=>{V.lid(lid);V.pose(n,t,az,el,d,ty)},[n,t,az,el,d,ty,lid]);got.set(it,'data:image/png;base64,'+(await p.screenshot()).toString('base64'))}await p.close()}));
const p=await b.newPage({viewport:{width:W*+cols,height:W*Math.ceil(items.length/+cols)}});await p.setContent('<body style="margin:0;display:flex;flex-wrap:wrap">'+items.map(i=>`<img src="${got.get(i)}" width=${W}>`).join(''));await p.screenshot({path:out});await b.close();
