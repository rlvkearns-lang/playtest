// Local playtest only. No network, billing or ad SDK.
function playtest(game) {
  const key='playtest1:'+game;
  let state;
  try { state=JSON.parse(localStorage.getItem(key)) } catch {}
  state ||= {mode:'Auto',history:[],events:[],boards:{},claimed:{}};
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(state))}catch{}};
  let level,board,begin,hints,actions,bonus;
  function log(type,data={}){
    state.events.push({type,level,board,at:Date.now(),...data});
    state.events=state.events.slice(-500);
    save();
  }
  function pace(){
    if(state.mode!=='Auto')return state.mode;
    const recent=state.history.slice(-3);
    if(recent.filter(x=>x==='struggle').length>=2)return 'Relaxed';
    if(recent.length===3&&recent.every(x=>x==='clean'))return 'Challenge';
    return 'Standard';
  }
  // Reorder within five-board groups. Every puzzle still appears once.
  function choose(lv,size,rank){
    if(level!==lv||game==="ripple")bonus=false;
    level=lv; begin=Date.now();hints=actions=0;
    const pos=(lv-1)%size+1,mode=pace();
    board=state.boards[lv];
    if(!board){
      board=game==="ripple"?lv:pos;
      if(pos>10 && (game!=="ripple"||lv<=size)){
        const base=pos-(pos-1)%5;
        const prior=Object.entries(state.boards).filter(([k])=>+k>=lv-pos+base&&+k<lv).map(([,v])=>v);
        // Previously completed levels from the pre-personalisation build.
        const available=Array.from({length:5},(_,i)=>base+i).filter(i=>!prior.includes(i)&&!(i<pos&&!state.boards[lv-pos+i]));
        if(mode==='Relaxed'||mode==='Challenge')available.sort((a,b)=>(rank(a)-rank(b))*(mode==='Challenge'?-1:1));
        board=available[0]||pos;
      }
      state.boards[lv]=board;
    }
    log('start',{mode});
    return board;
  }
  function end(result,extra={}){
    if(result==="reset"&&!actions&&!hints)return;
    const label=result==='win'?(hints||bonus?'assisted':'clean'):'struggle';
    if(!state.claimed[level]){
      state.history=state.history.concat(label).slice(-3);
      if(result==='win')state.claimed[level]=true;
    }
    log(result,{actions,hints,bonus,ms:Date.now()-begin,...extra});
  }
  const btn=document.createElement('button'),panel=document.createElement('dialog');
  btn.textContent='Play settings & stats';
  btn.style.cssText='background:transparent;color:inherit;font-size:14px;box-shadow:none;text-decoration:underline';
  document.querySelector('main').append(btn);
  panel.style.cssText='width:min(90vw,360px);border:0;border-radius:20px;padding:20px;color:#29203d;background:#fffaf4;font:16px/1.45 system-ui';
  document.body.append(panel);
  btn.onclick=()=>{
    panel.innerHTML='<strong>Next puzzle</strong><select aria-label="Difficulty" style="margin-left:10px;font:inherit;padding:6px"><option>Auto</option><option>Relaxed</option><option>Standard</option><option>Challenge</option></select><p>Auto brings easier boards forward after two struggles in three attempts, or tougher ones after three unassisted wins. The first ten levels stay fixed. Restarts keep your board.</p><p id="summary"></p><small>Last 500 events on this device only. Bonus offers are free tests. No ads or payments.</small><p><button>Export stats</button> <button>Done</button></p>';
    const select=panel.querySelector('select');
    select.value=state.mode;
    const count=t=>state.events.filter(e=>e.type===t).length;
    const render=()=>panel.querySelector('#summary').textContent='Pace · '+pace()+' — '+count('win')+' wins, '+count('loss')+' losses, '+count('skip')+' skips, '+count('reward')+' bonuses.';
    select.onchange=()=>{state.mode=select.value;save();render()};
    render();
    panel.querySelector('button').onclick=()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([JSON.stringify({game,events:state.events})],{type:'application/json'}));
      a.download=game+'-stats.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    };
    panel.querySelector('button:last-child').onclick=()=>panel.close();
    panel.showModal();
  };
  function offer(parent,label,grant){
    if(bonus||parent.querySelector('[data-reward]'))return;
    const b=document.createElement('button');
    b.dataset.reward='test';b.textContent=label+' · Free demo';
    b.style.margin='10px auto';b.style.display='block';
    log('offer',{label});
    b.onclick=()=>{if(bonus)return;bonus=true;b.remove();log('reward',{label});grant()};
    parent.append(b);
  }
  return {choose,end,offer,log,action:()=>actions++,hint:()=>{hints++;log('hint')},get bonus(){return bonus}};
}
