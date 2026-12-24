// node wordlink/rank-pack.cjs pool.json [weights.json] > pack.json
// Use pools from build-pool.cjs only. Run audit-pack.cjs before shipping.
'use strict';
const fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const {REL,ek,selections,N4}=vm.runInNewContext(html.slice(html.indexOf('const COMPOUNDS='),html.indexOf('function generate(seed'))+';({REL,ek,selections,N4})');
const weights=JSON.parse(fs.readFileSync(process.argv[3]||__dirname+'/weights.json'));
const axes=['deception','ambiguity','interdependence','competition','deduction'];
if(axes.some(k=>!Number.isFinite(weights[k])||weights[k]<0)||axes.reduce((a,k)=>a+weights[k],0)!==100)throw Error('Weights must be nonnegative and sum to 100');
// Test whether the remaining paths can coexist after fixing one shortest route.
// Branch on the most constrained endpoint. A budget overrun discards the board.
function fit(n,pos,block,pairs){
let id=([x,y])=>x*n+y,adj=Array.from({length:n*n},(_,i)=>N4.map(([u,v])=>[(i/n|0)+u,i%n+v]).filter(p=>p.every(x=>x>=0&&x<n)).map(id)),taken=new Set([...block].map(k=>id(k.split(',').map(Number))));
let budget=8000;function solve(ps){if(--budget<0)throw new RangeError("routing budget");
 let opt,t,rev,low=5;
 for(let pair of ps){
 let [a,b]=pair;
 if(adj[a].includes(b))continue;
 for(let x of pair){
 let p=adj[x].filter(j=>!taken.has(j));if(!p.length)return false;
 if(p.length<low){opt=p;t=pair;rev=x===a?b:a;low=p.length}
 }}
 if(!t)return true;
 let sum=0;
 for(let [a,b] of ps){
 if(adj[a].includes(b))continue;
 let q=[a],d=[];d[a]=0;
 loop:for(let x of q)for(let y of adj[x])if(y===b){sum+=d[x];break loop}else if(!taken.has(y)&&d[y]==null){q.push(y);d[y]=d[x]+1}
 if(!q.some(x=>adj[x].includes(b))||sum>n*n-taken.size)return false
 }
 let rest=ps.filter(e=>e!==t);
 for(let j of opt){taken.add(j);if(solve([...rest,[j,rev]]))return true;taken.delete(j)}
 return false
}
return solve(pairs.map(p=>p.map(w=>id(pos[w]))))
}
function features(board){
 const {words,sol,rocks,n,types}=board, pos={},need={},block=new Set(rocks.map(String));
 for(const {w,r,c,need:d} of words){pos[w]=[r,c];need[w]=d;block.add(r+','+c)}
 const names=Object.keys(pos),adj=new Map(names.map(w=>[w,[]])),routes=new Map();
 function shortest(a,z){
  const q=[[pos[a]]],out=[],seen=new Map();
  for(const path of q){
   if(out.length&&path.length>=out[0].length)break;
   const [x,y]=path.at(-1);
   for(const [u,v] of N4){
    const r=x+u,c=y+v,k=r+','+c;
    if(r<0||c<0||r>=n||c>=n||seen.get(k)<path.length)continue;
    seen.set(k,path.length);
    if(k===String(pos[z]))out.push(path.slice(1).map(String));
    else if(!block.has(k))q.push([...path,[r,c]]);
   }
  }
  return out;
 }
 const answers=new Set(sol.map(e=>ek(...e))),counts={C:0,O:0,S:0,P:0};
 let lure=0;
 for(const a of names)for(const b of names)if(a<b&&REL.get(a)?.has(b)){
   adj.get(a).push(b);adj.get(b).push(a);
   const paths=shortest(a,b),key=ek(a,b);
   if(paths.length)routes.set(key,paths);
   if(answers.has(key))counts[REL.get(a).get(b).t]++;
   else if(paths.length)lure+=Math.min(1,3/(paths[0].length+1));
 }
 const {list,capped}=selections(names,need,types,128);
 if(capped)return;
 const alts=list.map(p=>p.map(e=>ek(...e))).filter(p=>p.every(e=>routes.has(e))&&p.some(e=>!answers.has(e)));
 if(alts.length<2)return;
 // Count connected groups even if the selected answers have changed.
 const clusters=new Set();
 function expand(group){
  if(group.length===4){clusters.add(group.slice().sort().join('|'));return}
  for(const w of group)for(const z of adj.get(w))if(!group.includes(z))expand([...group,z])
 }
 names.forEach(w=>expand([w]));
 let traps=0,failRate=0,conflicts=0;
 const cells=[];
 for(const e of sol){
   const paths=routes.get(ek(...e)),others=sol.filter(x=>x!==e);
   const fails=paths.filter(p=>!fit(n,pos,new Set([...block,...p]),others)).length;
   if(fails)traps++;
   failRate+=fails/paths.length;
   const area=new Set(paths.flat());
   conflicts+=cells.filter(s=>[...area].some(k=>s.has(k))).length;
   cells.push(area);
 }
 if(!traps)return;
 const flexible=[...answers].filter(e=>alts.some(p=>!p.includes(e))).length;
 const metrics=[(traps+failRate)/5,lure/7,flexible/9,conflicts/4,Math.log2(alts.length+1)/5].map(v=>Math.min(1,v));
 const score=+metrics.reduce((sum,x,i)=>sum+x*weights[axes[i]],0).toFixed(2);
 const dominant=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
 return {board,names,answers,clusters,dominant,score,traps,alts:alts.length,metrics};
}
const pool=JSON.parse(fs.readFileSync(process.argv[2])).map(b=>{
 try{return features(b)}catch(e){if(e.message!=='routing budget')throw e}
}).filter(Boolean);
for(const k of ['normal','hard','expert']){
 const scores=pool.filter(p=>p.board.kind===k).map(p=>p.score).sort((a,b)=>a-b);
 console.error(k,scores.length,[0,.25,.5,.75,1].map(f=>scores[Math.floor(f*(scores.length-1))]));
}
const curve=[35,42,38,48,72,40,52,58,50,90];
const slots=Array.from({length:30},(_,i)=>({
 target:curve[i%10],kind:i%10===9?'expert':i%10===4?'hard':'normal'
}));
const pack=Array(30).fill(null);
function conflict(a,b,d){
 return a===b||d<=3&&a.names.some(w=>b.names.includes(w))||
   d<=15&&[...a.answers].some(k=>b.answers.has(k))||
   d<=20&&[...a.clusters].some(k=>b.clusters.has(k));
}
function allowed(a,i){
 for(let j=0;j<30;j++)if(pack[j]&&conflict(a,pack[j],Math.abs(i-j)))return false;
 for(let start=Math.max(0,i-3);start<=Math.min(26,i);start++)
  if(pack.slice(start,start+4).every((p,k)=>k+start===i||p?.board.n===a.board.n))return false;
 return true;
}
function penalty(a,i){
 let cost=Math.abs(a.score-slots[i].target);
 for(const b of [pack[i-1],pack[i+1]])if(b){
   if(a.dominant===b.dominant)cost+=4;
   if(a.board.n===b.board.n){
    cost+=2;
    if(Math.abs(a.board.rocks.length-b.board.rocks.length)<=2&&Math.abs(a.board.words.length-b.board.words.length)<=2)cost+=5;
   }
 }
 return cost;
}
// Place scarce high-difficulty slots first. Search multiple orderings and
// improve individual slots without ever relaxing cooldowns.
const order=[9,19,29,4,14,24,...slots.map((_,i)=>i).filter(i=>i%5!==4)];
const choices=slots.map(s=>pool.filter(a=>a.board.kind===s.kind));
let budget=6000;
function search(k){
 if(k===30)return true;
 if(--budget<0)return false;
 const i=order[k],available=choices[i].filter(a=>allowed(a,i));
 available.sort((a,b)=>penalty(a,i)-penalty(b,i));
 for(const p of available){
  pack[i]=p;
  if(search(k+1))return true;
  pack[i]=null;
  if(budget<0)return false;
 }
 return false;
}
let winner=null,loss=Infinity;
for(let trial=0;trial<4;trial++){
 pack.fill(null);budget=120;
 if(trial){
  const ordinary=order.slice(6);
  let state=trial;
  for(let j=ordinary.length-1;j>0;j--){
    state=Math.imul(state,1664525)+1013904223>>>0;
    const k=state%(j+1);[ordinary[j],ordinary[k]]=[ordinary[k],ordinary[j]];
  }
  order.splice(6,24,...ordinary);
 }
 if(!search(0))continue;
 const total=pack.reduce((sum,p,i)=>sum+penalty(p,i)+Math.abs(p.score-slots[i].target),0);
 if(total<loss){loss=total;winner=pack.slice()}
}
if(!winner)throw Error('No pack within search budget. Enlarge candidate pool.');
pack.splice(0,30,...winner);
for(let pass=0;pass<3;pass++)for(const i of order){
 let best=pack[i];pack[i]=null;
 for(const p of choices[i])if(penalty(p,i)<penalty(best,i)&&allowed(p,i))best=p;
 pack[i]=best;
}
const levels=pack.map((p,i)=>({...p.board,stage:Math.floor(i/10),d:p.score,
 ranking:{target:slots[i].target,axes:Object.fromEntries(axes.map((a,j)=>[a,+p.metrics[j].toFixed(4)])),traps:p.traps,alternatives:p.alts}}));
console.error('Scores',levels.map(b=>b.d).join(' '));
console.log(JSON.stringify(levels));
