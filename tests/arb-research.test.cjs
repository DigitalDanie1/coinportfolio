const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({Intl,renderTable(){},setFarmView(){},setInterval(){},document:{getElementById:()=>({addEventListener(){}})}});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../arb-research.js'),'utf8'),context);
const calc=v=>vm.runInContext(`arbCarry(${JSON.stringify(v)})`,context);
const base={size:10000,days:7,longRate:.01,shortRate:.03,longHours:8,shortHours:8,cost:20};
let r=calc(base);assert(Math.abs(r.daily-6)<1e-9);assert(Math.abs(r.net-22)<1e-9);assert(Math.abs(r.breakEven-20/6)<1e-9);
// Equivalent hourly and eight-hour rates must produce identical carry.
r=calc({...base,shortRate:.00375,shortHours:1});assert(Math.abs(r.net-22)<1e-9);
// Negative funding reverses payer/receiver; flat or negative carry cannot recover costs.
r=calc({...base,longRate:-.03,shortRate:-.01});assert(Math.abs(r.daily-6)<1e-9);
assert.equal(calc({...base,shortRate:.01}).breakEven,null);
assert(calc({...base,shortRate:0}).net<0);
for(const bad of [{cost:''},{longRate:''},{shortRate:null},{longHours:0},{days:0},{size:-1},{cost:-1},{size:1e308,days:1e308}])assert.equal(calc({...base,...bad}),null);
assert.equal(calc({...base,cost:0}).breakEven,0);
console.log('PASS: funding signs, interval normalization, round-trip cost, break-even and missing/invalid inputs');
