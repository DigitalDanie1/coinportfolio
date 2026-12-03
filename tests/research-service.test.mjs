import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ResearchService,normalizeOffers,normalizeVenues} from '../lib/research-service.mjs';
const raw={generated_at:'2026-12-03T01:00:00Z',opportunities:[{asset:'BTC',long:{exchange:'a',symbol:'BTCUSDT',rate:.0001,interval_h:8,ask:100,open_interest:200000,age:{book_s:1,rate_s:3}},short:{exchange:'b',symbol:'BTC-USD',rate:.0003,interval_h:1,bid:101,age:{book_s:2,rate_s:4}},basis_pct:1,funding_spread_apr:25,settled_spread_7d:.005,suspect:true}]};
test('preserves source contracts, interval units, suspicion and observation age',()=>{
  const {rows,asOf}=normalizeOffers(raw);assert.equal(asOf,Date.parse(raw.generated_at));assert.equal(rows[0].realized7d,.5);assert.equal(rows[0].long.rate,.0001);assert.equal(rows[0].short.hours,1);assert.equal(rows[0].suspect,true);assert.equal(rows[0].long.ageSeconds,3);
  assert.equal(normalizeOffers({opportunities:[{long:{},short:{}}]}).rows[0].long.ageSeconds,null);
  assert.throws(()=>normalizeOffers({}));
});
test('maps ArbVar columns by name and annualizes per-interval decimal rates',()=>{
  const r=normalizeVenues({ts:1000,cols:['s','v','c','px','fr','ih','oi'],rows:[['BTCUSD','a','BTC',100,.0001,8,500],['BAD','a','BAD',null,null,8,null]]});
  assert.equal(r.total,1);assert.equal(r.rows[0].symbol,'BTCUSD');assert(Math.abs(r.rows[0].apr-10.95)<1e-9);assert.throws(()=>normalizeVenues({rows:[],cols:[]}));
});
test('deduplicates requests, caches success and preserves old data on failure',async()=>{
  const service=new ResearchService();let n=0;
  const fn=async()=>{n++;return {rows:[{price:1}]};};
  await Promise.all([service.get('a',fn),service.get('a',fn)]);assert.equal(n,1);
  await service.get('a',fn);assert.equal(n,1);
  service.cache.get('a').fetchedAt=1;
  const stale=await service.get('a',async()=>{throw Error('offline');});assert.equal(stale.status,'stale');assert.equal(stale.rows[0].price,1);
  const retry=await service.get('a',fn);assert.equal(retry.status,'stale');assert.equal(n,1);
  assert.equal((await service.get('missing',async()=>{throw Error();})).status,'error');
});
test('source failure is isolated and never fabricates a fresh timestamp',async()=>{
  const s=new ResearchService(async url=>{if(url.includes('arbvar'))return {ok:true,json:async()=>({cols:['v','s','px','fr','ih'],rows:[['x','BTC',100,0,8]],ts:1000})};throw Error('offline');});
  const r=await s.summary('funding');assert.equal(r.perpdex.status,'error');assert.equal(r.perpdex.asOf,undefined);assert.equal(r.arbvar.status,'ok');assert.equal(r.market.status,'error');assert.equal(r.theddari.status,'external');
});
