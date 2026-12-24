// node palco.mjs out.png 'cat,dog' '[espera,"js",...]'  larg alt — abre a entrega demo de cada animal em abas paralelas e tira um quadro por passo
import { abrir } from './navegador.mjs';
const [,,out,ids,passos,w='620',h='760',q='chegou=1',dsf='1']=process.argv;const P=JSON.parse(passos),L=ids.split(',');
const b=await abrir();
const quadros={};
await Promise.all(L.map(async id=>{const c=await b.newContext({viewport:{width:1280,height:900},deviceScaleFactor:+dsf});const p=await c.newPage();p.on('console',m=>{if(m.type()==='error')console.log(id,'ERR',m.text().slice(0,260))});p.on('pageerror',e=>console.log(id,'PAGEERR',e.message.slice(0,400)));
 p.setDefaultTimeout(8000);const url=`http://localhost:8080/acompanhar/demo?mensageiro=${id}&${q}`;let ok=0;for(let k=0;k<2&&!ok;k++){await p.goto(url,{waitUntil:'load'});ok=await p.waitForFunction('window.__demo',null,{timeout:14000}).then(()=>1,()=>0)}if(!ok){console.log(id,'sem __demo:',(await p.innerText('body').catch(()=>'')).slice(0,200));quadros[id]=[];return}
 quadros[id]=[];for(const [js,ms=0,sel='#stageWrap'] of P){const r=await p.evaluate(js).catch(e=>'ERRO '+e.message);if(typeof r==='string'&&r.startsWith('ERRO'))console.log(id,r);if(ms)await p.waitForTimeout(ms);const el=sel==='page'?p:p.locator(sel).first();quadros[id].push((await el.screenshot()).toString('base64'))}await c.close()}));
const p=await b.newPage({viewport:{width:+w*P.length,height:+h*L.length}});await p.setContent('<body style="margin:0">'+L.map(id=>'<div style="display:flex">'+quadros[id].map(s=>`<img src="data:image/png;base64,${s}" style="width:${w}px;height:${h}px;object-fit:contain;background:#333">`).join('')+'</div>').join(''));await p.waitForTimeout(300);await p.screenshot({path:out});await b.close();
