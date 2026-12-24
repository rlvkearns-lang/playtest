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
// Familiarity is reviewed for the whole expression, not just each tile.
// Entries use the game's exact tile split. Unreviewed compounds default to off.
const common=new Set(`sun+flower sun+light sun+set sun+rise sun+shine sun+burn sun+day star+fish
star+light star+dust moon+light moon+walk light+house light+bulb light+year fire+fly
fire+work fire+place fire+man fire+wood fire+house house+boat house+fly house+work
house+hold rain+bow rain+coat rain+drop rain+fall rain+storm rain+water snow+ball
snow+flake snow+man snow+fall snow+storm water+fall water+melon water+proof foot+ball
foot+print foot+step butter+fly butter+cup tooth+brush tooth+paste tooth+pick hand+shake
hand+bag hand+book book+case book+mark book+worm book+shelf book+store dog+house
cat+fish cat+walk cat+nap bee+hive sea+shell sea+horse sea+food sea+side
sea+weed horse+shoe horse+fly horse+power gold+fish key+board key+hole bed+room
bed+time bed+rock day+light day+dream day+break day+time pan+cake cup+cake
cup+board pop+corn air+plane air+port air+bag eye+ball eye+brow eye+lash
basket+ball base+ball hair+brush hair+cut news+paper paper+work bath+room bath+tub
class+room mush+room back+pack back+yard back+bone grass+hopper jelly+fish sword+fish
cow+boy play+ground play+house tree+house green+house night+fall night+light night+mare
head+light head+band ear+ring finger+print life+boat life+time sail+boat rail+way
high+way door+bell door+way wind+mill wind+fall thunder+storm black+board black+bird
blue+bird blue+berry straw+berry honey+bee honey+moon card+board skate+board surf+board
camp+fire wild+fire wild+life pine+apple pine+cone ice+berg cream+cheese cheese+cake
time+line sky+line sky+light candle+light candle+stick drum+stick lip+stick fish+bowl
gold+mine land+mark land+slide rain+forest star+ship sun+glasses spot+light flash+light
moon+shine air+line arm+chair back+ground bath+robe bed+bug blue+print boat+house
body+guard book+end brain+storm bread+crumb break+fast brief+case bull+dog car+pet
cart+wheel check+mate clock+work cook+book cross+word door+mat down+hill draw+bridge
drift+wood egg+shell eye+sight farm+yard flag+pole fruit+cake gold+smith grand+stand
grape+fruit ground+hog hair+pin half+time hall+way head+ache heart+beat hill+side
home+work hot+dog ice+box jig+saw key+note lady+bug lamp+post life+guard
lime+light lunch+box mail+box main+land match+box meat+ball milk+shake mouse+trap
nut+shell oat+meal pass+word pea+nut pig+tail pin+wheel post+card pot+hole
rattle+snake road+block rose+bud row+boat sand+box sand+castle saw+dust scare+crow
sea+gull shoe+lace side+walk silver+ware slip+knot snap+shot soft+ball spear+mint
stair+case stop+watch sweat+shirt table+cloth tea+pot text+book thumb+nail tip+toe
tooth+ache under+ground up+stairs wall+paper wash+cloth watch+dog water+slide week+end
wheel+chair wish+bone work+shop yard+stick zig+zag over+time out+side in+side
up+hill back+fire black+smith cold+front dead+line down+town hand+made high+chair
low+land left+over net+work over+night play+time short+cut sweet+heart top+hat
white+board key+chain hand+ball hand+stand hand+print hand+rail hand+brake hand+out
hand+writing foot+path foot+wear foot+note foot+stool foot+work back+ache back+door
back+drop back+flip back+hand back+lash back+log back+side back+space back+stage
back+track back+seat back+board back+stroke back+light back+pedal air+craft air+field
air+lift air+mail air+strip air+tight air+way air+space air+time air+fare
air+flow air+ship air+lock water+way water+front water+line water+mark water+shed
water+side water+color water+works water+spout water+tight water+craft head+line head+lock
head+set head+gear head+rest head+count head+room head+board head+dress head+stone
head+way play+back play+book play+room play+pen play+list play+off play+thing
play+mate work+bench work+book work+load work+day work+force work+place work+out
work+sheet work+space work+flow work+station home+town home+land home+sick home+made
home+grown home+page home+owner home+room home+coming home+maker book+shop book+seller
book+keeper note+book year+book guide+book song+book check+book scrap+book school+book
story+book sketch+book paper+back paper+weight paper+boy board+walk board+room card+holder
post+box post+mark post+man mail+man mail+bag mail+room box+car sand+paper
sand+stone sand+bag sand+storm sand+bar sand+pit door+step door+knob door+stop
door+frame door+man door+keeper bird+cage bird+bath bird+song bird+seed bird+house
cow+bell cow+girl pig+pen bull+frog ant+hill ant+eater bee+keeper corn+bread
corn+field corn+starch egg+plant nut+cracker ginger+bread short+bread honey+comb honey+dew
jelly+bean apple+sauce butter+scotch butter+nut tea+cup tea+spoon table+spoon earth+quake
sea+sick sea+bed sea+port wild+flower sun+beam sun+spot sun+tan sun+roof
snow+drift snow+plow snow+board snow+shoe hail+stone mud+slide thunder+bolt thunder+clap
bed+spread bed+side pillow+case window+sill fire+proof dish+washer dish+cloth arm+band
arm+pit knee+cap eye+witness nose+bleed ear+drum ear+plug finger+nail finger+tip
toe+nail heart+break heart+burn head+phone bed+post lamp+shade pin+point pin+hole
pin+ball bottle+neck clip+board cork+screw screw+driver tool+box tool+kit tool+shed
rail+road sky+scraper sky+dive space+ship space+suit time+piece time+table week+day
hour+glass tug+boat steam+boat dragon+fly grass+land wood+land farm+land waste+land
wonder+land run+way gate+way path+way sub+way free+way mile+stone lime+stone
tomb+stone corner+stone cobble+stone step+ladder grand+father grand+mother grand+child super+market
super+star pass+port sea+plane bow+tie neck+tie neck+lace wrist+watch wrist+band
sweat+band rubber+band dust+pan dust+bin waste+basket clothes+pin jack+pot black+jack
pot+luck car+pool news+cast broad+cast fore+cast over+cast type+writer dart+board
dash+board key+pad lily+pad note+pad ship+wreck ship+yard ice+cube ice+skate
gum+drop dew+drop tear+drop wind+pipe wind+shield fish+tank tank+top top+soil
down+stairs up+town down+fall down+pour up+set down+load up+load up+date
down+side out+let in+let out+fit out+door in+door out+look out+law
in+put out+put over+look under+line under+dog over+head under+wear air+head
night+time out+back out+house fire+side side+line over+work wind+storm sea+water
day+bed sun+room lock+box store+room under+water ground+water house+mate boy+friend
girl+friend time+out out+line shop+keeper chair+man set+back rest+room under+side
life+line search+light lunch+room quick+sand check+mark light+weight black+berry walk+way
land+line horse+back snow+bank street+light back+up farm+house line+up down+time
water+bed check+list hot+line over+flow side+track put+down let+down pad+lock
in+land break+time boat+load break+out check+out fire+ball fire+pit guard+dog
night+life out+break out+post over+book over+load pipe+line play+date pull+up
push+up road+way sea+bird short+list under+way watch+out road+side flash+back
drop+out house+keeper black+out break+down over+board lunch+time suit+case key+ring
paper+clip shoe+box stop+light tree+top tail+light ware+house step+mother bean+bag
paint+ball street+car ice+cream high+light fire+wall river+bank trap+door class+mate
school+work tea+bag swim+suit seat+belt hill+top sink+hole under+stand shut+down
check+up sun+down man+hole over+weight room+mate out+cast in+mate ball+room
space+craft up+coming week+night break+up bar+bell air+sick under+sea space+walk
off+side upper+cut back+story in+box news+room head+lamp bath+water white+out
mud+room hard+ware soft+ware friend+ship camp+site count+down touch+down cross+walk
flower+pot sleep+over ham+burger cheese+burger copy+cat match+maker wish+list check+point
lock+down stair+way house+plant table+top roof+top step+sister salt+water copy+right`.split(/\s+/));
const avoid=new Set('affluent commence settee loathe detest spick span cranny ebb wax wane nip tuck cross sly peril grim bleak nimble agile mound timid vast seize snatch'.split(' '));
function familiar(a,b){
  const relation=REL.get(a)?.get(b);
  if (!relation || avoid.has(a) || avoid.has(b)) return false;
  if (relation.t==='C') return common.has(a+'+'+b)||common.has(b+'+'+a);
  return !['chalk & cheese','rank & file','spick & span','done & dusted','peanut & jelly','ladder & snake'].includes(relation.label);
}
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
  const links = new Map(pool.map(w=>[w,[...REL.get(w).keys()].filter(z=>pool.includes(z)&&familiar(w,z))]));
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
      // Prefer swaps that have not dominated recent boards.
      const cost=g=>g.reduce((sum,w)=>sum+(uses.get(w)||0),0);
      const sample=Array.from({length:12},()=>pick(choices));
      const group=sample.sort((a,b)=>cost(a)-cost(b))[0].slice();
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
    // Reject the entire layout if even a decoy would expose an obscure
    // expression. Keep the solver and game on the same dictionary.
    if(words.some(a=>words.some(b=>REL.get(a)?.has(b)&&!familiar(a,b)))) return;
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
const output=[], uses=new Map();
while (output.length<+count) {
  const {board,traps,spatialAlternatives}=build();
  output.push(board);
  for(const {w} of board.words) uses.set(w,(uses.get(w)||0)+1);
  console.error('Board %d (%dx%d, %d blocks): %d individually drawable alternative sets, %d shortest-route traps',output.length,board.n,board.n,board.rocks.length,spatialAlternatives,traps);
}
console.log(JSON.stringify(output));
