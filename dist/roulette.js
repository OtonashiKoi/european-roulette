(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Roulette = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const WHEEL = [0,32,15,19,4,21,2,25,17,34,6,27,13,36,11,30,8,23,10,5,24,16,33,1,20,14,31,9,22,18,29,7,28,12,35,3,26];
  const RED = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);
  const bets = {};
  const range = (from, to) => Array.from({length:to-from+1}, (_, i) => from+i);
  const add = (id, label, numbers, odds, type) => { bets[id] = Object.freeze({id,label,numbers:Object.freeze(numbers),odds,type}); };
  for (let n=0;n<=36;n++) add('n'+n, String(n), [n],35,'單號');
  for (let n=1;n<=36;n++) {
    if (n<=33) add('s'+n+'-'+(n+3),n+' / '+(n+3),[n,n+3],17,'雙號');
    if (n%3!==0) add('s'+n+'-'+(n+1),n+' / '+(n+1),[n,n+1],17,'雙號');
    if (n%3===1) {
      add('t'+n,n+'–'+(n+2),range(n,n+2),11,'三號');
      if(n<=31) add('l'+n,n+'–'+(n+5),range(n,n+5),5,'六號');
    }
    if(n<=32 && n%3!==0) add('c'+n,[n,n+1,n+3,n+4].join(' / '),[n,n+1,n+3,n+4],8,'四號');
  }
  for (let n=1;n<=3;n++) add('s0-'+n,'0 / '+n,[0,n],17,'雙號');
  add('t0-1-2','0 / 1 / 2',[0,1,2],11,'三號');
  add('t0-2-3','0 / 2 / 3',[0,2,3],11,'三號');
  add('c0','0 / 1 / 2 / 3',[0,1,2,3],8,'四號');
  for (let k=1;k<=3;k++) {
    add('d'+k,'第 '+k+' 打',range((k-1)*12+1,k*12),2,'打注');
    add('col'+k,'第 '+k+' 列',range(1,36).filter(n=>(n-1)%3===k-1),2,'列注');
  }
  add('low','小 1–18',range(1,18),1,'外圍');
  add('high','大 19–36',range(19,36),1,'外圍');
  add('even','雙 EVEN',range(1,36).filter(n=>n%2===0),1,'外圍');
  add('odd','單 ODD',range(1,36).filter(n=>n%2===1),1,'外圍');
  add('red','紅 RED',[...RED],1,'外圍');
  add('black','黑 BLACK',range(1,36).filter(n=>!RED.has(n)),1,'外圍');
  const GROUPS = Object.freeze({
    voisins: {label:'零區鄰注',subtitle:'VOISINS · 9 枚',parts:[['t0-2-3',2],['s4-7',1],['s12-15',1],['s18-21',1],['s19-22',1],['c25',2],['s32-35',1]]},
    tiers: {label:'遠零區',subtitle:'TIERS · 6 枚',parts:[['s5-8',1],['s10-11',1],['s13-16',1],['s23-24',1],['s27-30',1],['s33-36',1]]},
    orphelins: {label:'孤兒區',subtitle:'ORPHELINS · 5 枚',parts:[['n1',1],['s6-9',1],['s14-17',1],['s17-20',1],['s31-34',1]]},
    zero: {label:'零號遊戲',subtitle:'JEU ZÉRO · 4 枚',parts:[['s0-3',1],['s12-15',1],['n26',1],['s32-35',1]]}
  });
  const total = placed => Object.values(placed).reduce((sum,n)=>sum+n,0);
  function validate(placed) {
    if (!placed || typeof placed!=='object' || Array.isArray(placed)) throw new Error('無效的注單');
    for (const [id,amount] of Object.entries(placed)) {
      if(!bets[id] || !Number.isSafeInteger(amount) || amount<=0 || amount>100000) throw new Error('無效的投注');
    }
    if(total(placed)>100000) throw new Error('每局上限為 100,000 籌碼');
    return true;
  }
  function settle(placed, number) {
    validate(placed);
    if (!Number.isInteger(number)||number<0||number>36) throw new Error('無效的開獎號碼');
    const wins = Object.entries(placed).filter(([id])=>bets[id].numbers.includes(number)).map(([id,amount])=>({id,amount,returned:amount*(bets[id].odds+1)}));
    const returned=wins.reduce((sum,w)=>sum+w.returned,0);
    return {number,staked:total(placed),returned,net:returned-total(placed),wins};
  }
  function randomNumber(cryptoSource=globalThis.crypto) {
    if(!cryptoSource?.getRandomValues) throw new Error('此瀏覽器無法使用安全亂數，請用新版瀏覽器開啟');
    const buf=new Uint32Array(1), bound=Math.floor(4294967296/37)*37;
    do { cryptoSource.getRandomValues(buf); } while (buf[0]>=bound);
    return buf[0]%37;
  }
  return Object.freeze({WHEEL:Object.freeze(WHEEL),BETS:Object.freeze(bets),GROUPS,total,validate,settle,randomNumber,color:n=>n===0?'green':RED.has(n)?'red':'black'});
});
