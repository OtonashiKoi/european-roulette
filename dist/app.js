(() => {
  'use strict';
  const R=window.Roulette, $=id=>document.getElementById(id), STORE='la-maison-roulette-v1', MAX=100000;
  const fmt=n=>new Intl.NumberFormat('en-US').format(n);
  const compact=n=>n>=1000?(n/1000).toLocaleString('en-US',{maximumFractionDigits:1})+'k':String(n);
  const signed=n=>(n>0?'+':'')+fmt(n);
  const SVG='http://www.w3.org/2000/svg';
  const el=(tag,attrs={},text)=>{const e=document.createElementNS(SVG,tag);Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,v));if(text!==undefined)e.textContent=text;return e;};
  const fresh=()=>({version:1,balance:10000,bets:{},undo:[],previous:{},history:[],pending:null,rounds:0,net:0,selectedChip:100,added:10000});
  let state=fresh(), spinning=false, sound=false, audio=null, spinAngle=0, ballAngle=0, toastTimer, saveOk=true, notice='';
  try {
    const raw=localStorage.getItem(STORE);
    if(raw){const s=JSON.parse(raw);R.validate(s.bets);R.validate(s.previous);if(s.version!==1||!Number.isSafeInteger(s.balance)||s.balance<0||!Array.isArray(s.history)||!Number.isSafeInteger(s.rounds)||!Number.isSafeInteger(s.net)||!Number.isSafeInteger(s.added)||![10,50,100,500,1000].includes(s.selectedChip))throw Error('invalid');
      if(s.pending){R.validate(s.pending.bets);if(!Number.isInteger(s.pending.number)||s.pending.number<0||s.pending.number>36||typeof s.pending.id!=='string')throw Error('invalid pending');}
      if(s.history.some(h=>!Number.isInteger(h.number)||h.number<0||h.number>36||!Number.isSafeInteger(h.net)||!Number.isSafeInteger(h.returned)||!Number.isSafeInteger(h.staked)||typeof h.id!=='string'))throw Error('invalid history');
      state=s;state.undo=Array.isArray(s.undo)?s.undo:[];
    }
  }catch{notice='儲存資料無法讀取，已開啟新的 10,000 籌碼遊戲。';}
  function save(){try{localStorage.setItem(STORE,JSON.stringify(state));saveOk=true;}catch{saveOk=false;}$('saveStatus').textContent=saveOk?'進度自動儲存於此瀏覽器':'此瀏覽器無法儲存；關閉後進度會遺失';}
  function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').classList.add('visible');toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),3200);}
  function playTone(freq=600,duration=.08,volume=.025){if(!sound)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume();const osc=audio.createOscillator(),gain=audio.createGain();osc.type='sine';osc.frequency.value=freq;gain.gain.setValueAtTime(volume,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration);osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(audio.currentTime+duration);}catch{}}
  function polar(r,deg){const a=deg*Math.PI/180;return [200+r*Math.cos(a),200+r*Math.sin(a)];}
  function ringPath(inner,outer,from,to){const a=polar(outer,from),b=polar(outer,to),c=polar(inner,to),d=polar(inner,from);return `M${a} A${outer},${outer} 0 0 1 ${b} L${c} A${inner},${inner} 0 0 0 ${d} Z`;}
  function buildWheel(){
    const svg=$('wheel');
    const defs=el('defs');
    defs.innerHTML='<radialGradient id="wood"><stop offset="0" stop-color="#6a3f24"/><stop offset=".7" stop-color="#3a2419"/><stop offset="1" stop-color="#795532"/></radialGradient><linearGradient id="brass" x2="1" y2="1"><stop stop-color="#f0d294"/><stop offset=".35" stop-color="#b18d4d"/><stop offset=".65" stop-color="#f2dba0"/><stop offset="1" stop-color="#8a672f"/></linearGradient><radialGradient id="bowl"><stop stop-color="#ad8444"/><stop offset=".65" stop-color="#8a6233"/><stop offset="1" stop-color="#332619"/></radialGradient><radialGradient id="ball"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#f0efcf"/><stop offset="1" stop-color="#a3a48a"/></radialGradient>';
    svg.append(defs,el('circle',{cx:200,cy:200,r:195,fill:'url(#wood)',stroke:'#a5804c','stroke-width':2}),el('circle',{cx:200,cy:200,r:184,fill:'none',stroke:'#c4a468','stroke-width':3}),el('circle',{cx:200,cy:200,r:176,fill:'#24261c',stroke:'#4e3f26','stroke-width':3}));
    const rotor=el('g',{id:'rotor',class:'wheel-rotor'});
    const step=360/37;
    R.WHEEL.forEach((n,i)=>{
      const center=i*step-90,color=R.color(n);
      rotor.append(el('path',{d:ringPath(132,169,center-step/2,center+step/2),fill:color==='red'?'#a73334':color==='green'?'#2a7146':'#15241e',stroke:'#d3b77e88','stroke-width':.7}));
      const [x,y]=polar(150,center);
      rotor.append(el('text',{x,y,fill:'#f2eacc','font-family':'Georgia,serif','font-size':12,'text-anchor':'middle','dominant-baseline':'central',transform:`rotate(${center+90} ${x} ${y})`},n));
      rotor.append(el('path',{d:ringPath(118,131,center-step/2,center+step/2),fill:i%2?'#8d783e':'#645530',stroke:'#cead6955','stroke-width':.5}));
    });
    rotor.append(el('circle',{cx:200,cy:200,r:117,fill:'url(#bowl)',stroke:'#bfa268','stroke-width':2}));
    for(let i=0;i<12;i++){const a=polar(47,i*30),b=polar(115,i*30);rotor.append(el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#c59d5555','stroke-width':1}));}
    rotor.append(el('circle',{cx:200,cy:200,r:75,fill:'none',stroke:'#c5a26655','stroke-width':1}),el('circle',{cx:200,cy:200,r:43,fill:'url(#wood)',stroke:'#be9a56','stroke-width':2}));
    for(let i=0;i<4;i++){const a=polar(15,i*90+20),b=polar(76,i*90+20);rotor.append(el('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'url(#brass)','stroke-width':8,'stroke-linecap':'round'}),el('circle',{cx:b[0],cy:b[1],r:6,fill:'url(#brass)'}));}
    rotor.append(el('circle',{cx:200,cy:200,r:24,fill:'url(#brass)',stroke:'#debc79','stroke-width':2}),el('circle',{cx:200,cy:200,r:11,fill:'#6d502b',stroke:'#d5b777','stroke-width':2}),el('circle',{cx:197,cy:197,r:4,fill:'#f0d79d'}));
    const ball=el('g',{id:'ballOrbit',class:'ball-orbit'});ball.append(el('circle',{cx:201,cy:46,r:6,fill:'#0006'}),el('circle',{cx:200,cy:44,r:5.2,fill:'url(#ball)'}));
    svg.append(rotor,ball);
  }
  function makeButton(id,extra='',label){const bet=R.BETS[id],b=document.createElement('button');b.className='bet-cell '+extra;b.dataset.bet=id;b.setAttribute('aria-label',`${bet.type} ${bet.label}，賠率 ${bet.odds} 比 1`);b.title=`${bet.type} ${bet.label} · ${bet.odds}:1`;b.textContent=label??bet.label;return b;}
  function buildBoard(){
    const grid=$('numberGrid');grid.append(makeButton('n0','zero green','0'));
    for(let c=0;c<12;c++)for(let r=0;r<3;r++){const n=c*3+3-r,b=makeButton('n'+n,R.color(n));b.style.gridColumn=c+2;b.style.gridRow=r+1;grid.append(b);}
    for(let r=0;r<3;r++){const b=makeButton('col'+(3-r),'column');b.innerHTML='2 : 1<small>第 '+(3-r)+' 列</small>';b.style.gridColumn=14;b.style.gridRow=r+1;grid.append(b);}
    for(let i=1;i<=3;i++){const b=makeButton('d'+i);b.innerHTML=['1st','2nd','3rd'][i-1]+' 12 <small>第 '+i+' 打</small>';$('dozens').append(b);}
    [['low','1–18','小'],['even','雙','EVEN'],['red','<span class="diamond"></span>','RED'],['black','<span class="diamond black"></span>','BLACK'],['odd','單','ODD'],['high','19–36','大']].forEach(([id,label,sub])=>{const b=makeButton(id);b.innerHTML=label+'<small>'+sub+'</small>';$('outside').append(b);});
    // Coordinates are fractions of the 0.9 + 12 + 0.92 table columns.
    const width=13.82, xLeft=.9, unit=1;
    const addSpot=(id,x,y,kind='')=>{const b=makeButton(id);b.className='hotspot '+kind;b.textContent='';b.style.left=x/width*100+'%';b.style.top=y/3*100+'%';b.setAttribute('aria-label',`${R.BETS[id].type} ${R.BETS[id].label}，賠率 ${R.BETS[id].odds} 比 1`);$('hotspots').append(b);};
    for(let c=0;c<12;c++){
      const base=c*3+1,center=xLeft+c+.5;
      addSpot('s'+(base+1)+'-'+(base+2),center,1);
      addSpot('s'+base+'-'+(base+1),center,2);
      addSpot('t'+base,center,3,'street');
      if(c<11){
        for(let r=0;r<3;r++){const n=base+2-r;addSpot('s'+n+'-'+(n+3),xLeft+c+1,r+.5);}
        addSpot('c'+(base+1),xLeft+c+1,1);
        addSpot('c'+base,xLeft+c+1,2);
        addSpot('l'+base,xLeft+c+1,3,'sixline');
      }
    }
    addSpot('s0-3',xLeft,.5);addSpot('s0-2',xLeft,1.5);addSpot('s0-1',xLeft,2.5);
    addSpot('t0-2-3',xLeft,1);addSpot('t0-1-2',xLeft,2);addSpot('c0',xLeft,3,'sixline');
  }
  function trackPoint(distance,radius){
    const r=55,straight=550,arc=Math.PI*r,perimeter=2*straight+2*arc;
    let s=((distance%perimeter)+perimeter)%perimeter;
    if(s<arc/2){const a=s/r;return [635+radius*Math.cos(a),75+radius*Math.sin(a)];}s-=arc/2;
    if(s<straight)return [635-s,75+radius];s-=straight;
    if(s<arc){const a=Math.PI/2+s/r;return [85+radius*Math.cos(a),75+radius*Math.sin(a)];}s-=arc;
    if(s<straight)return [85+s,75-radius];s-=straight;
    const a=-Math.PI/2+s/r;return [635+radius*Math.cos(a),75+radius*Math.sin(a)];
  }
  function buildRacetrack(){
    const svg=$('racetrack'),len=(1100+110*Math.PI)/37;
    R.WHEEL.forEach((n,i)=>{
      const start=i*len-len/2,end=start+len,points=[];
      for(let k=0;k<=8;k++)points.push(trackPoint(start+(end-start)*k/8,69));
      for(let k=8;k>=0;k--)points.push(trackPoint(start+(end-start)*k/8,39));
      const g=el('g',{'data-race':n,role:'button',tabindex:0,'aria-label':`賽道 ${n} 號`}),color=R.color(n),p=el('path',{d:'M'+points.map(p=>p.join(',')).join(' L')+' Z',fill:color==='red'?'#a33b3d':color==='green'?'#286a45':'#12271f',class:'track-number'}),pos=trackPoint(i*len,54);
      g.append(el('title',{},`賽道 ${n} 號；依鄰號設定，各號下注一枚所選籌碼`),p,el('text',{x:pos[0],y:pos[1]},n));svg.append(g);
    });
    ['tiers','orphelins','voisins','zero'].forEach((id,i)=>{
      const group=R.GROUPS[id],x=101+i*130,g=el('g',{'data-group':id,role:'button',tabindex:0,'aria-label':`${group.label}，使用 ${group.parts.reduce((sum,p)=>sum+p[1],0)} 枚籌碼`});
      g.append(el('rect',{x,y:45,width:128,height:60,rx:3}),el('text',{x:x+64,y:65,class:'group-label'},group.label),el('text',{x:x+64,y:86,class:'group-sub'},group.subtitle));svg.append(g);
    });
  }
  function buildChips(){[10,50,100,500,1000].forEach((amount,i)=>{const b=document.createElement('button');b.className='chip chip-'+amount;b.style.setProperty('--chip',['#c5c7b5','#a8383b','#41658c','#3c7d58','#302d34'][i]);b.textContent=compact(amount);b.dataset.chip=amount;b.setAttribute('aria-label',amount+' 籌碼');b.setAttribute('aria-pressed',String(state.selectedChip===amount));$('chips').append(b);});}
  function placementsCost(p){return p.reduce((sum,[,amount])=>sum+amount,0);}
  function place(placements,label){
    if(spinning)return;
    const cost=placementsCost(placements);if(cost>state.balance){toast('籌碼不足，可按餘額旁的「＋」補充遊戲籌碼。');return;}
    if(R.total(state.bets)+cost>MAX){toast('本局總下注上限為 100,000 籌碼。');return;}
    const next={...state.bets};for(const [id,amount]of placements){if(!R.BETS[id]||!Number.isSafeInteger(amount)||amount<=0)return;next[id]=(next[id]||0)+amount;}
    R.validate(next);state.bets=next;state.balance-=cost;state.undo.push(placements);save();render();playTone(820,.055);if(label)toast(label+' · 已下注 '+fmt(cost));
  }
  function undo(){if(spinning||!state.undo.length)return;const p=state.undo.pop();for(const[id,a]of p){state.bets[id]-=a;if(state.bets[id]<=0)delete state.bets[id];state.balance+=a;}save();render();playTone(390,.05);}
  function clear(){if(spinning)return;state.balance+=R.total(state.bets);state.bets={};state.undo=[];save();render();}
  function removeBet(id){if(spinning||!state.bets[id])return;state.balance+=state.bets[id];delete state.bets[id];state.undo=[];save();render();}
  function cover(ids){const nums=new Set(ids.flatMap(id=>R.BETS[id]?.numbers||[]));document.querySelectorAll('#numberGrid [data-bet^="n"]').forEach(b=>b.classList.toggle('covered',nums.has(Number(b.dataset.bet.slice(1)))));}
  function hoverBet(id){if(spinning)return;const b=R.BETS[id];cover([id]);$('betHint').lastElementChild.textContent=`${b.type} ${b.label} · 賠率 ${b.odds}:1 · 本注 ${fmt(state.selectedChip)}，命中返還 ${fmt(state.selectedChip*(b.odds+1))}（含本金）`;}
  function clearHover(){cover([]);$('betHint').lastElementChild.textContent='點號碼押單號；開啟組合下注點，可押雙號、三號、四號、六號。';}
  function raceNumbers(n){const count=Number($('neighbors').value),i=R.WHEEL.indexOf(n);return Array.from({length:count*2+1},(_,k)=>R.WHEEL[(i+k-count+37)%37]);}
  function previewRace(target){if(spinning)return;const race=target.closest('[data-race]'),group=target.closest('[data-group]');if(race){const nums=raceNumbers(Number(race.dataset.race));cover(nums.map(n=>'n'+n));$('betHint').lastElementChild.textContent=`賽道 ${nums.join(' / ')} · 各 ${fmt(state.selectedChip)} · 合計 ${fmt(nums.length*state.selectedChip)}`;}else if(group){const g=R.GROUPS[group.dataset.group];cover(g.parts.map(p=>p[0]));$('betHint').lastElementChild.textContent=`${g.label} · ${g.parts.reduce((s,p)=>s+p[1],0)} 枚籌碼 · 合計 ${fmt(g.parts.reduce((s,p)=>s+p[1],0)*state.selectedChip)}`;}}
  function activateRace(target){const race=target.closest('[data-race]'),group=target.closest('[data-group]');if(race)place(raceNumbers(Number(race.dataset.race)).map(n=>['n'+n,state.selectedChip]),'賽道下注');else if(group){const g=R.GROUPS[group.dataset.group];place(g.parts.map(([id,u])=>[id,u*state.selectedChip]),g.label);}}
  function finishPending(recovered=false){
    if(!state.pending)return;
    const p=state.pending;
    // A saved pending round is resolved once; a duplicate receipt never credits twice.
    if(state.history.some(h=>h.id===p.id)){state.pending=null;state.bets={};state.undo=[];save();return;}
    const result=R.settle(p.bets,p.number);
    state.balance+=result.returned;state.net+=result.net;state.rounds++;
    const entry={...result,id:p.id,bets:p.bets,time:p.startedAt,round:state.rounds};
    state.history.unshift(entry);state.history=state.history.slice(0,100);state.previous={...p.bets};state.pending=null;state.bets={};state.undo=[];save();spinning=false;document.body.classList.remove('spinning','wheel-running');render();renderResult(entry);
    if(recovered)toast('已完成重新整理前的該局結算：'+p.number+' 號，返還 '+fmt(result.returned));
    else {playTone(result.returned>0?900:260,.25);setTimeout(()=>playTone(result.returned>0?1200:220,.22),140);$('announcement').textContent=`開出 ${p.number} 號，返還 ${fmt(result.returned)}，本局淨輸贏 ${signed(result.net)}`;}
  }
  function spin(){
    if(spinning||!R.total(state.bets))return;
    let n;try{n=R.randomNumber();}catch(e){toast(e.message);return;}
    spinning=true;state.pending={id:crypto.randomUUID?.()||String(Date.now())+'-'+n,number:n,bets:{...state.bets},startedAt:new Date().toISOString()};save();clearHover();document.querySelectorAll('.winner').forEach(e=>e.classList.remove('winner'));document.body.classList.add('spinning','wheel-running');render();
    $('resultNumber').className='result-number empty';$('resultNumber').textContent='·';$('resultTitle').textContent='輪盤轉動中';$('resultDetail').textContent='停止下注，等待小球落定…';
    const step=360/37,index=R.WHEEL.indexOf(n),target=(360-index*step)%360,current=((spinAngle%360)+360)%360;
    spinAngle+=360*6+((target-current+360)%360);ballAngle-=360*9;
    $('rotor').style.transform=`rotate(${spinAngle}deg)`;$('ballOrbit').style.transform=`rotate(${ballAngle}deg)`;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let t=0;const interval=setInterval(()=>{t++;playTone(200+(t%4)*90,.035,.015);if(t>=24)clearInterval(interval);},150);
    setTimeout(()=>{clearInterval(interval);finishPending();},reduced?150:5550);
  }
  function renderResult(entry){
    if(!entry)return;const n=entry.number,color=R.color(n),label=color==='red'?'紅':color==='black'?'黑':'綠';
    $('resultNumber').className='result-number '+color;$('resultNumber').textContent=n;
    $('resultTitle').textContent=entry.returned>0?'命中！返還 '+fmt(entry.returned):'開出 '+n+' 號';
    $('resultDetail').textContent=`${label}${n===0?'':n%2?' · 單':' · 雙'}${n===0?'':n<=18?' · 小':' · 大'} · 本局淨輸贏 ${signed(entry.net)}`;
    document.querySelectorAll('.winner').forEach(e=>e.classList.remove('winner'));
    const winning=$('board').querySelector(`[data-bet="n${n}"]`);winning?.classList.add('winner');
  }
  function render(){
    const staked=R.total(state.bets),count=Object.keys(state.bets).length;
    $('balance').textContent=fmt(state.balance);$('totalBet').textContent=fmt(staked);$('betCount').textContent=count;$('roundCount').textContent=state.rounds+' 局';$('sessionNet').textContent=signed(state.net);$('sessionNet').className=state.net>0?'positive':state.net<0?'negative':'';
    $('phaseLabel').textContent=spinning?'停止下注 · 開獎中':'開放下注';document.querySelector('.status-light').style.background=spinning?'#d3b77e':'';
    $('slipSummary').textContent=spinning?'本局注單已鎖定':count?count+' 種投注 · 合計 '+fmt(staked):'尚未下注';
    $('spinButton').disabled=spinning||!staked;$('spinButton').lastElementChild.innerHTML=spinning?'轉動中<small>NO MORE BETS</small>':'開始轉盤<small>SPIN THE WHEEL</small>';
    $('undoButton').disabled=spinning||!state.undo.length;$('clearButton').disabled=spinning||!staked;$('doubleButton').disabled=spinning||!staked||staked>state.balance||staked*2>MAX;$('repeatButton').disabled=spinning||!Object.keys(state.previous).length||!!staked;$('addChips').disabled=spinning;
    document.querySelectorAll('[data-bet]').forEach(b=>{b.disabled=spinning;b.querySelector('.chip-on-table')?.remove();const amount=state.bets[b.dataset.bet]||0;b.classList.toggle('has-bet',amount>0);if(amount){const chip=document.createElement('span');chip.className='chip-on-table';chip.textContent=compact(amount);chip.setAttribute('aria-hidden','true');b.append(chip);}b.setAttribute('aria-description',amount?'已下注 '+fmt(amount)+' 籌碼':'尚未下注');});
    document.querySelectorAll('[data-chip]').forEach(b=>{b.disabled=spinning;b.setAttribute('aria-pressed',String(Number(b.dataset.chip)===state.selectedChip));});
    $('neighbors').disabled=spinning;
    document.querySelectorAll('#racetrack [role="button"]').forEach(e=>{e.setAttribute('aria-disabled',String(spinning));e.setAttribute('tabindex',spinning?'-1':'0');});
    const slip=$('betSlip');slip.replaceChildren();if(!count){const span=document.createElement('span');span.className='empty-slip';span.textContent='選一枚籌碼，點一下桌面。';slip.append(span);}else Object.entries(state.bets).forEach(([id,amount])=>{const b=R.BETS[id],item=document.createElement('span');item.className='slip-item';const label=document.createElement('span');label.textContent=b.type+' '+b.label;const v=document.createElement('b');v.textContent=fmt(amount);const x=document.createElement('button');x.textContent='×';x.dataset.remove=id;x.disabled=spinning;x.setAttribute('aria-label','移除 '+b.type+' '+b.label+' 的 '+fmt(amount)+' 籌碼');item.append(label,v,x);slip.append(item);});
    $('history').replaceChildren();if(!state.history.length){const empty=document.createElement('span');empty.className='empty-history';empty.textContent='你的輪盤故事，從這裡開始。';$('history').append(empty);}else state.history.slice(0,10).forEach(h=>{const b=document.createElement('span');b.className='history-number '+R.color(h.number);b.textContent=h.number;b.title='第 '+h.round+' 局 · 淨輸贏 '+signed(h.net);$('history').append(b);});
  }
  function renderLedger(){
    const list=$('ledgerList');list.replaceChildren();if(!state.history.length){const p=document.createElement('p');p.textContent='目前還沒有完成的局數。';list.append(p);return;}
    state.history.forEach(h=>{const row=document.createElement('details');row.className='ledger-row';const sum=document.createElement('summary');const num=document.createElement('span');num.className='ledger-number '+R.color(h.number);num.textContent=h.number;const meta=document.createElement('span');meta.className='ledger-meta';meta.textContent='第 '+h.round+' 局 · '+new Date(h.time).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit'});const net=document.createElement('strong');net.className=h.net>=0?'positive':'negative';net.textContent=signed(h.net);sum.append(num,meta,net);const detail=document.createElement('div');detail.className='ledger-detail';detail.textContent=`投注 ${fmt(h.staked)} · 含本金返還 ${fmt(h.returned)}`;const ul=document.createElement('ul');Object.entries(h.bets||{}).forEach(([id,amount])=>{const b=R.BETS[id];if(!b)return;const win=b.numbers.includes(h.number),li=document.createElement('li');li.textContent=`${b.type} ${b.label}：${fmt(amount)} · ${win?'命中，返還 '+fmt(amount*(b.odds+1)):'未中'}`;if(win)li.className='positive';ul.append(li);});detail.append(ul);row.append(sum,detail);list.append(row);});
  }
  buildWheel();buildBoard();buildRacetrack();buildChips();
  $('board').addEventListener('click',e=>{const b=e.target.closest('[data-bet]');if(b)place([[b.dataset.bet,state.selectedChip]]);});
  $('board').addEventListener('pointerover',e=>{const b=e.target.closest('[data-bet]');if(b)hoverBet(b.dataset.bet);});
  $('board').addEventListener('focusin',e=>{const b=e.target.closest('[data-bet]');if(b)hoverBet(b.dataset.bet);});
  $('board').addEventListener('pointerleave',clearHover);$('board').addEventListener('focusout',clearHover);
  $('chips').addEventListener('click',e=>{const b=e.target.closest('[data-chip]');if(!b||spinning)return;state.selectedChip=Number(b.dataset.chip);save();render();playTone(640,.045);});
  $('betSlip').addEventListener('click',e=>{const b=e.target.closest('[data-remove]');if(b)removeBet(b.dataset.remove);});
  $('racetrack').addEventListener('click',e=>activateRace(e.target));$('racetrack').addEventListener('pointerover',e=>previewRace(e.target));$('racetrack').addEventListener('focusin',e=>previewRace(e.target));$('racetrack').addEventListener('pointerleave',clearHover);$('racetrack').addEventListener('focusout',clearHover);
  $('racetrack').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activateRace(e.target);}});
  $('undoButton').addEventListener('click',undo);$('clearButton').addEventListener('click',clear);
  $('repeatButton').addEventListener('click',()=>{if(!R.total(state.bets))place(Object.entries(state.previous),'重複上局');});
  $('doubleButton').addEventListener('click',()=>place(Object.entries(state.bets),'投注加倍'));
  $('spinButton').addEventListener('click',spin);
  $('addChips').addEventListener('click',()=>{if(spinning)return;if(state.balance+R.total(state.bets)>90000000){toast('目前遊戲籌碼已足夠。');return;}state.balance+=10000;state.added+=10000;save();render();toast('已補充 10,000 遊戲籌碼');});
  $('comboToggle').addEventListener('click',()=>{const on=$('board').classList.toggle('show-combos');$('comboToggle').setAttribute('aria-pressed',String(on));if(on)toast('圓點押雙號／三號，交叉點押四號，底部菱形押六號。');});
  $('soundButton').addEventListener('click',()=>{sound=!sound;$('soundButton').setAttribute('aria-pressed',String(sound));$('soundButton').setAttribute('aria-label',sound?'關閉音效':'開啟音效');$('soundButton').title=sound?'關閉音效':'開啟音效';$('soundButton').innerHTML=sound?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4zM16 9l5 6m0-6l-5 6"/></svg>';playTone(700,.1);});
  $('rulesButton').addEventListener('click',()=>$('rulesDialog').showModal());$('ledgerButton').addEventListener('click',()=>{renderLedger();$('ledgerDialog').showModal();});
  document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
  document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
  if(state.pending)finishPending(true);
  render();if(state.history.length){const h=state.history[0];spinAngle=(360-R.WHEEL.indexOf(h.number)*360/37)%360;$('rotor').style.transition='none';$('rotor').style.transform=`rotate(${spinAngle}deg)`;requestAnimationFrame(()=>requestAnimationFrame(()=>$('rotor').style.transition=''));renderResult(h);}
  save();if(notice)toast(notice);
})();
