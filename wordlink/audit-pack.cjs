#!/usr/bin/env node
// node audit-pack.cjs pack.json wordlink/index.html
// Independent of the generator. Never executes code in either input file.
'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const boards=JSON.parse(read(process.argv[2])), html=read(process.argv[3]);
assert(Array.isArray(boards)&&boards.length===30,'Expected 30 boards');
const rows=k=>html.split('const '+k+'=`')[1].split('`')[0].split('|');
const dict=new Map(), key=(a,b)=>a<b?a+'|'+b:b+'|'+a;
function add(t,a,b){if(a!==b&&!dict.has(key(a,b)))dict.set(key(a,b),t)}
for(const row of rows('COMPOUNDS'))add('C',...row.split(' '));
for(const row of rows('SYN'))for(const a of row.split(' '))for(const b of row.split(' '))add('S',a,b);
for(const row of rows('OPP')){
  const [left,right]=row.split('/');
  for(const a of left.split(' '))for(const b of right.split(' '))add('O',a,b);
}
for(const row of rows('PAIRS'))add('P',...row.split(' '));

const violations=[],alternatives=[],prior={word:new Map(),pair:new Map(),cluster:new Map()};
function cooldown(i,rule,gap,items){
  const seen=prior[rule];
  for(const item of items){
    if(i-seen.get(item)<=gap)violations.push({level:i,rule,previous:seen.get(item),item});
    seen.set(item,i);
  }
}
// Grow connected subsets, including stars and chains without cycles.
function clusters(graph){
  const out=new Set();
  function grow(group){
    if(group.length===4){out.add(group.slice().sort().join('|'));return}
    for(const a of group)for(const b of graph.get(a))if(!group.includes(b))grow([...group,b]);
  }
  for(const w of graph.keys())grow([w]);
  return out;
}
// Enumerate each full pairing once by satisfying one word completely per step.
function enumerate(neighbors,remaining,visit,pairs=[]){
  let chosen,options,slack=Infinity;
  for(const [w,need] of remaining)if(need){
    const choices=neighbors.get(w).filter(z=>remaining.get(z)>0);
    if(choices.length<need)return;
    if(choices.length-need<slack){chosen=w;options=choices;slack=choices.length-need}
  }
  if(!chosen)return visit(pairs);
  const need=remaining.get(chosen);
  remaining.set(chosen,0);
  function choose(start,left){
    if(!left)return enumerate(neighbors,remaining,visit,pairs);
    for(let j=start;j<=options.length-left;j++){
      const z=options[j];
      remaining.set(z,remaining.get(z)-1);
      pairs.push([chosen,z]);choose(j+1,left-1);pairs.pop();
      remaining.set(z,remaining.get(z)+1);
    }
  }
  choose(0,need);
  remaining.set(chosen,need);
}
function audit(b,i){
  const {n,words,rocks,types,sol,paths}=b;
  const expected=i%10===0?'expert':i%10===5?'hard':'normal';
  if(b.kind!==expected)violations.push({level:i,rule:'difficulty',expected});
  if(i>=4&&boards.slice(i-4,i).every(t=>t.n===n))violations.push({level:i,rule:'size'});
  assert(Number.isInteger(n)&&n>1&&n<=10,'unsupported size');
  const cell=p=>{
    assert(Array.isArray(p)&&p.length===2&&p.every(v=>Number.isInteger(v)&&v>=0&&v<n),'bad coordinate');
    return p[0]*n+p[1];
  };
  const adj=Array.from({length:n*n},(_,j)=>[j-n,j+n,j%n?j-1:-1,(j+1)%n?j+1:-1].filter(k=>k>=0&&k<n*n));
  const pos=new Map(),need=new Map(),blocked=new Set(rocks.map(cell));
  for(const {w,r,c,need:d} of words){
    assert(typeof w==='string'&&w&&!pos.has(w)&&Number.isInteger(d)&&d>=1&&d<=4,'invalid word');
    pos.set(w,cell([r,c]));need.set(w,d);blocked.add(pos.get(w));
  }
  assert.equal(blocked.size,rocks.length+words.length,'overlapping tiles');
  const names=[...pos.keys()], graph=new Map(),available=new Map(),kinds=new Set();
  for(const a of names){
    const list=names.filter(z=>dict.has(key(a,z)));
    graph.set(a,list);
    for(const z of list)kinds.add(dict.get(key(a,z)));
  }
  assert.equal([...types].sort().join(''),[...kinds].sort().join(''),'incorrect legend');
  assert.equal(words.filter(w=>w.need>1).length,b.chains,'chain count');
  const answer=new Set(sol.map(p=>key(...p)));
  assert.equal(answer.size,sol.length,'repeated pair');
  for(const w of names)assert.equal(sol.filter(e=>e.includes(w)).length,need.get(w),'wrong degree for '+w);
  const occupied=new Set(blocked),missing=new Set(answer);
  for(const {pair:[a,z],path} of paths){
    const p=path.map(cell);
    assert(graph.get(a)?.includes(z)&&missing.delete(key(a,z)),'unexpected or unknown pair');
    assert(p[0]===pos.get(a)&&p.at(-1)===pos.get(z),'wrong endpoints');
    for(let j=1;j<p.length;j++)assert(adj[p[j-1]].includes(p[j]),'nonadjacent step');
    for(const x of p.slice(1,-1)){assert(!occupied.has(x),'path collision');occupied.add(x)}
  }
  assert.equal(missing.size,0,'missing path');
  cooldown(i,'word',3,names);cooldown(i,'pair',15,answer);cooldown(i,'cluster',20,clusters(graph));
  // Count minimum empty cells needed. Words and rocks cannot be traversed.
  function distance(a,z){
    const q=[a],d=new Map([[a,0]]);
    for(const x of q)for(const y of adj[x]){
      if(y===z)return d.get(x);
      if(!blocked.has(y)&&!d.has(y)){q.push(y);d.set(y,d.get(x)+1)}
    }
    return Infinity;
  }
  for(const a of names)available.set(a,graph.get(a).filter(z=>isFinite(distance(pos.get(a),pos.get(z)))));
  // Exact disjoint-path search. A direct finish never costs space. Otherwise
  // branch on every legal step of the most constrained unfinished endpoint.
  let budget=3000000;
  function route(edges){
    assert(--budget>=0,'inconclusive routing search');
    let min=0,choice;
    for(const e of edges){
      if(adj[e[0]].includes(e[1]))continue;
      min+=distance(...e);
      if(min>n*n-blocked.size)return false;
      for(let end=0;end<2;end++){
        const opts=adj[e[end]].filter(x=>!blocked.has(x));
        if(!choice||opts.length<choice.opts.length)choice={e,end,opts};
      }
    }
    if(!choice)return true;
    const {e,end,opts}=choice,rest=edges.filter(x=>x!==e);
    for(const x of opts){
      blocked.add(x);
      const ok=route([...rest,[x,e[1-end]]]);
      blocked.delete(x);
      if(ok)return true;
    }
    return false;
  }
  let count=0,own=0;
  enumerate(available,need,pairs=>{
    if(pairs.every(p=>answer.has(key(...p)))){own++;return}
    count++;
    assert(!route(pairs.map(p=>p.map(w=>pos.get(w)))),'multiple winning pairings');
  });
  assert.equal(own,1,'solution missing');
  assert(count>=2,'too few individually drawable alternatives');
  alternatives.push(count);
}
boards.forEach((b,i)=>{try{audit(b,i+1)}catch(e){violations.push({level:i+1,rule:'board',detail:e.message})}});
console.log(JSON.stringify({ok:!violations.length,boardsChecked:boards.length,alternatives,violations},null,2));
if(violations.length)process.exitCode=1;
