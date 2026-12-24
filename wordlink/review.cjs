// node wordlink/review.cjs pack.json
// Fixed reference rubric for comparing weight experiments across identical pools.
// Lower is better. Compare only independently audited packs.
const fs=require('node:fs');
const levels=JSON.parse(fs.readFileSync(process.argv[2]));
const baseline={deception:30,ambiguity:25,interdependence:20,competition:15,deduction:10};
const targets=[35,42,38,48,72,40,52,58,50,90];
let repeats=0,similar=0,error=0,previous;
let category;
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const {REL}=require('node:vm').runInNewContext(html.slice(html.indexOf('const COMPOUNDS='),html.indexOf('function generate(seed'))+';({REL})');
for(const [i,b] of levels.entries()){
 const counts={C:0,O:0,S:0,P:0};
 for(const [a,z] of b.sol) counts[REL.get(a).get(z).t]++;
 const top=Object.keys(counts).sort((a,b)=>counts[b]-counts[a])[0];
 if(category===top)repeats++;
 if(previous&&previous.n===b.n&&Math.abs(previous.words.length-b.words.length)<=2&&Math.abs(previous.rocks.length-b.rocks.length)<=2)similar++;
 const reference=Object.entries(baseline).reduce((s,[k,w])=>s+w*b.ranking.axes[k],0);
 error+=Math.abs(reference-targets[i%10]);previous=b;category=top;
}
if(!Number.isFinite(error)||levels.length!==30)throw Error('Invalid pack');
console.log(JSON.stringify({meanAbsoluteError:error/30,categoryRepeats:repeats,similarLayouts:similar,loss:error+4*repeats+5*similar}));
