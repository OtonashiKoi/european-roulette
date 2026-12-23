const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../dist/roulette.js');
test('wheel is exactly the 37 unique numbers; standard 18 red and 18 black',()=>{
  assert.deepEqual([...R.WHEEL].sort((a,b)=>a-b),Array.from({length:37},(_,i)=>i));
  assert.equal(R.WHEEL.filter(n=>R.color(n)==='red').length,18);
  assert.equal(R.WHEEL.filter(n=>R.color(n)==='black').length,18);
});
test('every supported bet settles correctly for every possible outcome',()=>{
  const oddsByCoverage={1:35,2:17,3:11,4:8,6:5,12:2,18:1};
  for(const [id,b]of Object.entries(R.BETS)){
    assert.equal(b.odds,oddsByCoverage[b.numbers.length],id);
    assert.equal(new Set(b.numbers).size,b.numbers.length,id);
    for(let n=0;n<=36;n++){
      const res=R.settle({[id]:100},n),expected=b.numbers.includes(n)?100*(b.odds+1):0;
      assert.equal(res.returned,expected,`${id} at ${n}`);assert.equal(res.net,expected-100);
    }
    // Standard European bets all have a 36/37 gross return over equally likely outcomes.
    const total=Array.from({length:37},(_,n)=>R.settle({[id]:100},n).returned).reduce((s,n)=>s+n,0);
    assert.equal(total,3600,id);
  }
});
test('zero loses all outside bets while zero-inclusive inside bets still pay',()=>{
  const outside=Object.fromEntries(Object.entries(R.BETS).filter(([,b])=>b.numbers.length>=12).map(([id])=>[id,10]));
  assert.equal(R.settle(outside,0).returned,0);
  assert.equal(R.settle({n0:100,'s0-2':50,'t0-2-3':10,c0:10},0).returned,3600+900+120+90);
});
test('all French announced groups use exact chip counts and cover standard sectors',()=>{
  const expected={voisins:{units:9,numbers:[0,2,3,4,7,12,15,18,19,21,22,25,26,28,29,32,35]},tiers:{units:6,numbers:[5,8,10,11,13,16,23,24,27,30,33,36]},orphelins:{units:5,numbers:[1,6,9,14,17,20,31,34]},zero:{units:4,numbers:[0,3,12,15,26,32,35]}};
  for(const [id,g]of Object.entries(R.GROUPS)){
    assert.equal(g.parts.reduce((s,p)=>s+p[1],0),expected[id].units);
    assert.deepEqual([...new Set(g.parts.flatMap(p=>R.BETS[p[0]].numbers))].sort((a,b)=>a-b),expected[id].numbers);
    const bets=Object.fromEntries(g.parts.map(([id,u])=>[id,u*100]));
    for(let n=0;n<=36;n++)assert.equal(R.settle(bets,n).returned,g.parts.reduce((s,[id,u])=>s+(R.BETS[id].numbers.includes(n)?u*100*(R.BETS[id].odds+1):0),0));
  }
});
test('multiple winning bets add returns including each winning principal',()=>{
  const result=R.settle({n17:100,black:200,odd:50,d2:10,col2:20},17);
  assert.equal(result.returned,3600+400+100+30+60);assert.equal(result.staked,380);assert.equal(result.net,3810);
});
test('rejects bad bets, amounts, limit breaches, and invalid outcomes',()=>{
  for(const b of [{nope:10},{n1:0},{n2:-1},{n3:1.5},{n1:100001},{n1:100000,n2:10},[],null])assert.throws(()=>R.settle(b,1));
  for(const n of [-1,37,NaN,1.2,'1'])assert.throws(()=>R.settle({n1:10},n));
});
test('rejection sampling discards values above exact multiple of 37',()=>{
  const samples=[4294967295,4294967294,36],source={getRandomValues:a=>{a[0]=samples.shift();return a;}};
  assert.equal(R.randomNumber(source),36);assert.equal(samples.length,0);
  for(let i=0;i<37;i++)assert.equal(R.randomNumber({getRandomValues:a=>{a[0]=i;return a;}}),i);
  assert.throws(()=>R.randomNumber({}));
});
