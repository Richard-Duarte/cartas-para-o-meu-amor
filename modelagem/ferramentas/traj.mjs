// trajetória do osso raiz e velocidade natural da passada (patas no chão) por animal
import { abrir } from './navegador.mjs';
const ids=process.argv[2].split(',');
const b=await abrir();
await Promise.all(ids.map(async id=>{const p=await b.newPage({viewport:{width:200,height:200}});await p.goto('http://localhost:5199/visor.html?cru=1&m=/models/'+id+'.glb');await p.waitForFunction('window.PRONTO',null,{timeout:30000});
const r=await p.evaluate(()=>{const bones=[];V.cena.traverse(o=>{if(o.isBone)bones.push(o)});const root=bones[0];const out={ossos:bones.map(b=>b.name).slice(0,60).join(' ')};
 const P=(o)=>{const e=o.matrixWorld.elements;return [e[12],e[13],e[14]]};
 let bb=null;V.cena.traverse(o=>{if(o.isSkinnedMesh&&!/Envelope|Lid|Pelagem/.test(o.name)){o.geometry.computeBoundingBox()}});
 out.nomes=V.nomes;
 for(const [n,d] of V.nomes.filter(x=>/Arrive|Deliver/.test(x[0]))){const L=[];for(let i=0;i<=14;i++){const t=d*i/14*.999;V.pose(n,t);V.cena.updateMatrixWorld(true);const q=P(root);L.push([+t.toFixed(2),...q.map(x=>+x.toFixed(2))]);}out[n]=L;}
 const feet=bones.filter(b=>!b.children.some(c=>c.isBone));
 const T=V.nomes.find(x=>x[0]==='Travel');if(T){const N=40,tr=feet.map(()=>[]);for(let i=0;i<N;i++){V.pose('Travel',T[1]*i/N);V.cena.updateMatrixWorld(true);feet.forEach((f,k)=>tr[k].push(P(f)))}
  out.pes=feet.map((f,k)=>{const y=tr[k].map(q=>q[1]),m=Math.min(...y),z=tr[k].map(q=>q[2]);let best=0;for(let i=0;i<N;i++){const j=(i+1)%N;if(y[i]<m+.03&&y[j]<m+.03){best=Math.max(best,(z[i]-z[j])/(T[1]/N))}}return [f.name,+m.toFixed(3),+(Math.max(...z)-Math.min(...z)).toFixed(3),+best.toFixed(3)]}).filter(x=>x[1]<.2);out.dur=T[1]}
 return out});
console.log('=== '+id+'\n'+Object.entries(r).map(([k,v])=>k+': '+(typeof v==='string'?v:JSON.stringify(v))).join('\n'));await p.close()}));
await b.close();
