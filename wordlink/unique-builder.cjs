#!/usr/bin/env node
/**
 * From the repo root, with Node 20+ and the trusted game checkout:
 * node wordlink/unique-builder.cjs normal 42 3 > candidates.json
 * node wordlink/unique-builder.cjs hard 42 1 wordlink/index.html
 * Arguments: normal|hard|expert, integer seed, count, trusted HTML path.
 * Writes a JSON array only after all boards pass. Diagnostics go to stderr.
 * Repeat with the same Node version and game dictionary for identical output.
 * No campaign, saves or files are modified. Assign stage on insertion.
 */
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const [kind='normal', seed='42', count='1', file='wordlink/index.html'] = process.argv.slice(2);
const presets = {
  // Minimum complete alternative matchings, minimum shortest-route traps.
  normal: [2,1], hard: [4,1], expert: [7,2]
};
if (!Object.hasOwn(presets, kind) || !Number.isInteger(+seed) || +seed < 0 || +seed > 4294967295 ||
    !Number.isInteger(+count) || +count < 1 || +count > 100)
  throw Error('Expected normal|hard|expert, seed 0..4294967295, count 1..100 and optional trusted HTML path');
const [minAlts,minTraps] = presets[kind];
// Load only the game's pure rules and exact solver. Never evaluate untrusted HTML.
const html = fs.readFileSync(file, 'utf8');
const start = html.indexOf('const COMPOUNDS='), end = html.indexOf('return canRoute})();', start);
if (start < 0 || end < 0) throw Error('Game rules not found');
const {rng, REL, selections, canRoute, ek} = vm.runInNewContext(
  html.slice(start, end + 'return canRoute})();'.length) + '\n;({rng,REL,selections,canRoute,ek})', {});
const random = rng(+seed);
const pick = a => a[Math.floor(random()*a.length)];
function shuffle(a) {
  for (let i=a.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
// Sample the same geometry range at every difficulty. Only the measured
// ambiguity and routing tests qualify boards for a difficulty.
function attempt(n) {
  const swaps = n===6 ? 2 : pick([2,3]);
  const chains = 1+Math.floor(random()*(n-4));
  const extras = Math.max(0, Math.round(n*n/5.8)-2*swaps-chains+pick([-1,0,1]));
  const pool = [...REL.keys()].filter(w => w.length <= (n===6 ? 7 : 6));
  const links = new Map(pool.map(w=>[w,[...REL.get(w).keys()].filter(z=>pool.includes(z))]));
  // Each cycle a-b-c-d-a can be matched as ab/cd or ad/bc. The geometry
  // decides which choice survives. Index both orientations without duplicates.
  const cycles=[];
  for (const a of pool) for (const b of links.get(a)) if (b>a)
    for (const c of links.get(b)) if (c>a)
      for (const d of links.get(c)) if (d>b && links.get(d).includes(a))
        cycles.push([a,b,c,d]);
  if (!cycles.length) throw Error('No swappable word groups');
  function vocabulary() {
    const units=[], used=new Set();
    for (let s=0;s<swaps;s++) {
      const choices=cycles.filter(g=>g.every(w=>!used.has(w)));
      if (!choices.length) return;
      const group=pick(choices).slice();
      if (random()<.5) group.push(group.shift());
      units.push(group.slice(0,2),group.slice(2));
      group.forEach(w=>used.add(w));
    }
    for (let i=0;i<extras;i++) {
      const a=pick(pool.filter(w=>!used.has(w)&&links.get(w).some(x=>!used.has(x))));
      if (!a) return;
      const b=pick(links.get(a).filter(x=>!used.has(x)));
      units.push([a,b]); used.add(a); used.add(b);
    }
    for (let i=0;i<chains;i++) {
      const options=[];
      for (const u of units) if (u.length===2)
        for (const w of u) for (const z of links.get(w))
          if (!used.has(z)) options.push([u,w,z]);
      if (!options.length) return;
      const [unit,mid,leaf]=pick(options);
      if (unit[0]===mid) unit.reverse();
      unit.push(leaf); used.add(leaf);
    }
    const words=[...used], need=Object.fromEntries(words.map(w=>[w,1]));
    for (const u of units) if (u.length===3) need[u[1]]=2;
    const types=[...'COSP'].filter(t=>words.some(w=>words.some(z=>REL.get(w).get(z)?.t===t))).join('');
    const {list,capped}=selections(words,need,types,128);
    if (capped || list.length<=minAlts) return;
    return {units,words,need,types,list};
  }
  const cells=Array.from({length:n*n},(_,k)=>k);
  const adj=cells.map(k=>cells.filter(j=>Math.abs(j%n-k%n)+Math.abs(Math.floor(j/n)-Math.floor(k/n))===1));
  const xy=k=>[Math.floor(k/n),k%n];
  function layout(v) {
    const taken=new Set(), at=Object.create(null), paths=[];
    for (const unit of shuffle(v.units.slice())) {
      const start=pick(cells.filter(k=>!taken.has(k)));
      if (start===undefined) return;
      taken.add(start); at[unit[0]]=start;
      for (let i=1;i<unit.length;i++) {
        const a=unit[i-1], b=unit[i], line=[at[a]];
        const steps=2+Math.floor(random()*4);
        for (let j=0;j<steps;j++) {
          const next=pick(adj[line.at(-1)].filter(k=>!taken.has(k)));
          if (next===undefined) break;
          line.push(next); taken.add(next);
        }
        if (line.length<3) return;
        at[b]=line.at(-1);
        paths.push({pair:[a,b],path:line.map(xy)});
      }
    }
    const free=shuffle(cells.filter(k=>!taken.has(k)));
    // Only block spare cells. Leave room for alternate routes.
    const rocks=free.slice(0,Math.floor(random()*(1+Math.floor(free.length*.65))));
    return {at,paths,rocks};
  }
  function shortest(a,b,blocked) {
    const queue=[[a]], visited=new Set(blocked);
    for (const p of queue) for (const k of adj[p.at(-1)]) {
      if (k===b) return [...p,k];
      if (!visited.has(k)) {visited.add(k);queue.push([...p,k]);}
    }
  }
  const signature=p=>p.map(e=>ek(...e)).sort().join(',');
  function certify(v,g) {
    const {at,paths,rocks}=g, sol=paths.map(p=>p.pair);
    const blocked=new Set([...Object.values(at),...rocks]);
    const routes=new Map();
    function route([a,b]) {
      const key=ek(a,b);
      if (!routes.has(key)) routes.set(key,shortest(at[a],at[b],blocked));
      return routes.get(key);
    }
    const answer=signature(sol);
    const alternatives=v.list.filter(p=>signature(p)!==answer && p.every(route));
    if (alternatives.length<minAlts) return;
    // A trap is a shortest route on a correct pair that cuts off another correct pair.
    let traps=0;
    for (const e of sol) {
      const occupied=new Set([...blocked,...route(e)]);
      if (sol.some(o=>o!==e&&!shortest(at[o[0]],at[o[1]],occupied))) traps++;
    }
    if (traps<minTraps) return;
    // Keep tiers disjoint: reserve qualifying layouts for the higher tier.
    if (kind==='normal' && alternatives.length>=presets.hard[0]) return;
    if (kind==='hard' && traps>=presets.expert[1] && alternatives.length>=presets.expert[0]) return;
    const pos=Object.fromEntries(v.words.map(w=>[w,xy(at[w])])), barriers=rocks.map(xy);
    // Reject ambiguous boards and inconclusive searches alike. Different paths
    // for the SAME unordered set of links are intentionally allowed.
    for (const p of alternatives)
      if (canRoute(n,pos,barriers,p,15000)!==false) return;
    if (!v.list.some(p=>signature(p)===answer) || canRoute(n,pos,barriers,sol,15000)!==true) return;
    const words=v.words.map(w=>({w,r:pos[w][0],c:pos[w][1],need:v.need[w]}));
    return {board:{n,types:v.types,chains,words,rocks:barriers,sol,paths,alts:v.list.length-1,kind},
            traps, spatialAlternatives:alternatives.length};
  }
    for (let i=0;i<12;i++) {
      const v=vocabulary();
      if (!v || seen.has(v.words.slice().sort().join())) continue;
      for (let j=0;j<100;j++) {
        const g=layout(v);
        if (!g) continue;
        const result=certify(v,g);
        if (!result) continue;
        seen.add(v.words.slice().sort().join());
        return result;
      }
    }
}
const seen=new Set();
function build() {
  for(let i=0;i<200;i++){
    const result=attempt(pick([6,7,8,9]));
    if(result)return result;
  }
  throw Error('No certified board within attempt limit. Try another seed.');
}
const output=[];
while (output.length<+count) {
  const {board,traps,spatialAlternatives}=build();
  output.push(board);
  console.error('Board %d (%dx%d, %d blocks): %d individually drawable alternative sets, %d shortest-route traps',output.length,board.n,board.n,board.rocks.length,spatialAlternatives,traps);
}
console.log(JSON.stringify(output));
