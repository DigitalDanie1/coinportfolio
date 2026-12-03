const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../terminal-core.js');
test('legacy records and unknown fields survive normalization',()=>{
  const original={coins:[{id:'a',ticker:'A',dex:{chain:'solana',pair:'abc',token:'def'}}],holdings:{a:{qty:2,reason:'private thesis',conviction:4}},farming:[{id:'f',wallet:'keep'}],farmingPairs:[{id:'pair',long:{wallet:'keep'}}],options:[{id:'o',contracts:2}],scenario:{text:'keep',fields:{view:'keep'}},custom:{untouched:true}};
  const normalized=C.normalize(original);assert.deepEqual(normalized.coins,original.coins);for(const key of ['holdings','farming','farmingPairs','options','scenario','custom'])assert.deepEqual(normalized[key],original[key]);
  assert.equal(C.normalize({coins:[]}).coins.length,0,'empty user lists stay empty');assert(C.normalize(null).coins.length>0);
});
test('portfolio excludes missing marks, labels manual values and requires complete cost for P&L',()=>{
  const assets=[{id:'a'},{id:'b'}],holdings={a:{qty:2,avgPrice:10},b:{qty:3,avgPrice:5}};
  let r=C.portfolio(assets,holdings,{a:{current_price:12}});assert.equal(r.value,24);assert.equal(r.pnl,4);assert.equal(r.held,2);assert.equal(r.priced,1);assert.equal(r.rows[1].value,null);
  r=C.portfolio(assets,{a:{qty:2},b:{qty:3,avgPrice:5,manualPrice:6}},{a:{current_price:12}});assert.equal(r.value,42);assert.equal(r.pnl,null);assert.equal(r.rows[1].manual,true);
  assert.equal(C.portfolio(assets,{},{}).value,null);
});
test('carry normalizes hours and funding signs and deducts full round-trip costs',()=>{
  const base={size:10000,days:7,longRate:.01,shortRate:.03,longHours:8,shortHours:8,cost:20};
  let r=C.carry(base);assert(Math.abs(r.net-22)<1e-9);assert(Math.abs(r.breakEven-20/6)<1e-9);
  assert(Math.abs(C.carry({...base,shortRate:.00375,shortHours:1}).net-22)<1e-9);
  assert(Math.abs(C.carry({...base,longRate:-.03,shortRate:-.01}).net-22)<1e-9);
  assert.equal(C.carry({...base,cost:''}),null);assert.equal(C.carry({...base,shortRate:.01}).breakEven,null);assert.equal(C.carry({...base,cost:-1}),null);
});
test('risk sizing validates direction and never assumes a risk percentage',()=>{
  assert.equal(C.risk({capital:10000,riskPct:'',entry:100,stop:90,target:120,side:'long'}),null);
  const r=C.risk({capital:10000,riskPct:1,entry:100,stop:90,target:120,side:'long'});assert.equal(r.budget,100);assert.equal(r.qty,10);assert.equal(r.rr,2);
  assert.equal(C.risk({capital:10000,riskPct:1,entry:100,stop:110,target:80,side:'short'}).rr,2);
  assert.equal(C.risk({capital:10000,riskPct:1,entry:100,stop:110,target:120,side:'long'}),null);
});
test('chart uses observed points only, with stable geometry for a flat series',()=>{
  const r=C.chartGeometry([{value:10,time:1},{value:null,time:2},{value:20,time:3}]);assert.equal(r.points.length,2);assert.equal(r.change,100);assert.equal(C.chartGeometry([{value:2}]),null);
  assert(!C.chartGeometry([{value:2},{value:2}]).line.includes('NaN'));
});
test('new frontend save retains old derivatives, notes and unknown data',()=>{
  let stored=JSON.stringify({coins:[{id:'x',ticker:'X'}],holdings:{x:{qty:2,reason:'original'}},farming:[{id:'f'}],options:[{id:'o'}],custom:{keep:true}});
  const context=vm.createContext({FolioCore:C,Intl,URL,console,setTimeout,clearTimeout,structuredClone,localStorage:{getItem:()=>stored,setItem:(_,v)=>stored=v}});
  vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../terminal.js'),'utf8'),context);
  vm.runInContext("load();holdings.x.reason='updated';save()",context);
  const result=JSON.parse(stored);assert.equal(result.holdings.x.reason,'updated');assert.deepEqual(result.farming,[{id:'f'}]);assert.deepEqual(result.options,[{id:'o'}]);assert.deepEqual(result.custom,{keep:true});
});
