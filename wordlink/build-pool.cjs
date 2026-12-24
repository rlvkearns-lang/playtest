// node wordlink/build-pool.cjs 4520 10 > pool.json
// Each batch uses a distinct seed. A failed generator never yields a partial pool.
const {execFileSync}=require('node:child_process'),path=require('node:path');
const [seed='4520',batches='10']=process.argv.slice(2);
if(!Number.isInteger(+seed)||+seed<0||+seed>4294967000||!Number.isInteger(+batches)||+batches<1||+batches>100)throw Error('Expected seed and 1-100 batches');
const pool=[];
for(let i=0;i<+batches;i++){
 for(const [kind,count] of [['normal',60],['hard',30],['expert',10]]){
  const rows=JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'unique-builder.cjs'),kind,String(+seed+i),String(count),path.join(__dirname,'index.html')],{encoding:'utf8'}));
  pool.push(...rows);
 }
 console.error('Certified candidates',pool.length);
}
console.log(JSON.stringify(pool));
