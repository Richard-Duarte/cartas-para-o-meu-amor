// velocidade natural da passada medida na sola (vértices), por animal
import { abrir } from './navegador.mjs';
const ids=process.argv[2].split(',');const b=await abrir();
await Promise.all(ids.map(async id=>{const p=await b.newPage({viewport:{width:200,height:200}});await p.goto('http://localhost:5199/visor.html?cru=1&m=/models/'+id+'.glb');await p.waitForFunction('window.PRONTO',null,{timeout:30000});
const r=await p.evaluate(()=>{let body=null;V.cena.traverse(o=>{if(o.isSkinnedMesh&&!/Envelope|Lid|Pelagem|Satchel/.test(o.name)&&(!body||o.geometry.attributes.position.count>body.geometry.attributes.position.count))body=o});
 const d=V.nomes.find(x=>x[0]==='Travel')[1];V.pose('Travel',0);V.cena.updateMatrixWorld(true);const n=body.geometry.attributes.position.count,v=body.position.clone();const N=48,sel=[];
 const at=(i)=>{body.getVertexPosition(i,v);v.applyMatrix4(body.matrixWorld);return [v.x,v.y,v.z]};
 V.pose('Idle_Wait',0);V.cena.updateMatrixWorld(true);let mn=9,mx=-9;for(let i=0;i<n;i+=1){const q=at(i);mn=Math.min(mn,q[1]);mx=Math.max(mx,q[1])}for(let i=0;i<n;i+=1){const q=at(i);if(q[1]<mn+.02)sel.push(i)}
 const step=Math.max(1,Math.floor(sel.length/80)),S=sel.filter((_,i)=>i%step===0),tr=S.map(()=>[]);for(let k=0;k<N;k++){V.pose('Travel',d*k/N);V.cena.updateMatrixWorld(true);S.forEach((i,j)=>tr[j].push(at(i)))}
 const vs=[];for(const t of tr){const m=Math.min(...t.map(q=>q[1]));for(let k=0;k<N;k++){const j=(k+1)%N;if(t[k][1]<m+.012&&t[j][1]<m+.012)vs.push((t[k][2]-t[j][2])/(d/N))}}vs.sort((a,b)=>a-b);const med=vs.filter(x=>x>0);return {altura:[+mn.toFixed(3),+mx.toFixed(3)],n:S.length,mediana:+(med[med.length>>1]||0).toFixed(3),p80:+(med[Math.floor(med.length*.8)]||0).toFixed(3)}});
console.log(id,JSON.stringify(r));await p.close()}));await b.close();
