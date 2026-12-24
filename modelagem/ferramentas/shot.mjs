// uso: node shot.mjs url out.png [w h] [js] [esperaMs]
import { abrir } from './navegador.mjs';
const [,,url,out,w='1280',h='800',js='',wait='2500']=process.argv;
const b=await abrir();
const p=await b.newPage({viewport:{width:+w,height:+h}});
p.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text().slice(0,300))});p.on('pageerror',e=>console.log('PAGEERR',e.message.slice(0,400)));
await p.goto(url,{waitUntil:'load'});await p.waitForTimeout(+wait);
if(js){const r=await p.evaluate(js);if(r!==undefined)console.log(typeof r==='string'?r:JSON.stringify(r));await p.waitForTimeout(600)}
await p.screenshot({path:out});await b.close();
