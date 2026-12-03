// Fixed, public read-only upstreams. No portfolio or account data is forwarded.
const numeric=x=>x===null||x===undefined||x===''||!Number.isFinite(Number(x))?null:Number(x);
export function normalizeOffers(data){
  if(!Array.isArray(data.opportunities))throw new Error('Invalid opportunities');
  return {asOf:Date.parse(data.generated_at)||null,total:numeric(data.total),rows:data.opportunities.slice(0,100).map(o=>({
    ticker:String(o.asset||'').slice(0,60),assetClass:String(o.long?.class||o.short?.class||''),
    long:leg(o.long),short:leg(o.short),basis:numeric(o.basis_pct),apr:numeric(o.funding_spread_apr),
    realized7d:numeric(o.settled_spread_7d)===null?null:Number(o.settled_spread_7d)*100,suspect:!!o.suspect
  }))};
}
function leg(l={}){return {venue:String(l.exchange||'').slice(0,60),symbol:String(l.symbol||'').slice(0,100),bid:numeric(l.bid),ask:numeric(l.ask),rate:numeric(l.rate),hours:numeric(l.interval_h),oi:numeric(l.open_interest),volume:numeric(l.volume_24h),ageSeconds:['book_s','rate_s'].every(k=>numeric(l.age?.[k])!==null)?Math.max(numeric(l.age.book_s),numeric(l.age.rate_s)):null,asymmetric:l.rate_long!=null||l.rate_short!=null};}
export function normalizeVenues(data){
  if(!Array.isArray(data.cols)||!Array.isArray(data.rows)||!data.cols.includes('fr')||!data.cols.includes('ih'))throw new Error('Invalid venues');
  const rows=data.rows.map(row=>Object.fromEntries(data.cols.map((key,i)=>[key,row[i]]))).map(r=>({venue:String(r.v||''),symbol:String(r.s||''),ticker:String(r.c||''),price:numeric(r.px),rate:numeric(r.fr),hours:numeric(r.ih),oi:numeric(r.oi),volume:numeric(r.vol),apr:numeric(r.fr)!==null&&numeric(r.ih)>0?Number(r.fr)*8760/Number(r.ih)*100:null})).filter(r=>r.price>0);
  return {asOf:numeric(data.ts),total:rows.length,rows:rows.sort((a,b)=>(b.oi??-1)-(a.oi??-1)).slice(0,250)};
}
export class ResearchService{
  constructor(fetcher=fetch){this.fetcher=fetcher;this.cache=new Map();this.pending=new Map();this.cooldown=new Map();}
  async get(key,fn,ttl=60000){
    const old=this.cache.get(key),now=Date.now();if(old&&now-old.fetchedAt<ttl)return {...old,status:'ok'};
    if(this.pending.has(key))return this.pending.get(key);
    if((this.cooldown.get(key)||0)>now)return old?{...old,status:'stale',error:'재시도 대기'}:{status:'error',error:'재시도 대기',rows:[]};
    const work=(async()=>{try{const value={...await fn(),fetchedAt:Date.now()};this.cache.set(key,value);return {...value,status:'ok'};}catch{this.cooldown.set(key,Date.now()+60000);return old?{...old,status:'stale',error:'갱신 실패 · 이전 수신값'}:{status:'error',error:'공개 데이터 응답 실패',rows:[]};}finally{this.pending.delete(key);}})();
    this.pending.set(key,work);return work;
  }
  async json(url){const r=await this.fetcher(url,{headers:{Accept:'application/json','User-Agent':'CoinPortfolio/1.0'},signal:AbortSignal.timeout(10000)});if(!r.ok)throw new Error('Upstream failed');return r.json();}
  async arbitrage(mode='funding'){
    const sort=mode==='basis'?'in_pct':'fund_spread';
    return this.get('perpdex:'+sort,async()=>normalizeOffers(await this.json('https://perpdexlist.com/api/dashboard/opportunities?'+new URLSearchParams({mode:mode==='basis'?'basis':'funding',sort,page:'1',per_page:'100',desc:'true'}))));
  }
  async venues(){return this.get('arbvar',async()=>normalizeVenues(await this.json('https://arbvar.com/api/venues')));}
  async history(symbol='BTC-USD',range='1mo'){
    if(typeof symbol!=='string'||!/^[A-Z0-9.^=-]{1,24}$/.test(symbol))throw Object.assign(new Error('Invalid symbol'),{status:400});
    const periods={'1d':'5m','5d':'30m','1mo':'1h','3mo':'1d','1y':'1d'};
    if(!periods[range])range='1mo';
    return this.get('history:'+symbol+':'+range,async()=>{
      const j=await this.json('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?'+new URLSearchParams({interval:periods[range],range}));
      const q=j.chart?.result?.[0];if(!q?.meta)throw new Error('No history');
      const points=(q.timestamp||[]).map((t,i)=>({time:t*1000,value:numeric(q.indicators?.quote?.[0]?.close?.[i])})).filter(p=>p.time>0&&p.value>0);
      if(points.length<2)throw new Error('No history');
      return {symbol,range,points,currency:q.meta.currency,asOf:numeric(q.meta.regularMarketTime)>0?q.meta.regularMarketTime*1000:null,source:'Yahoo Finance'};
    },120000);
  }
  async context(){
    const symbols=[['BTC-USD','Bitcoin'],['ETH-USD','Ethereum'],['SOL-USD','Solana'],['SPY','S&P 500 ETF'],['QQQ','Nasdaq 100 ETF'],['IWM','Russell 2000 ETF'],['^VIX','VIX'],['GLD','금 ETF'],['TLT','미국 장기국채 ETF'],['NVDA','NVIDIA'],['AAPL','Apple'],['MSFT','Microsoft'],['TSLA','Tesla'],['COIN','Coinbase'],['MSTR','Strategy']];
    return this.get('context',async()=>{
      const rows=await Promise.all(symbols.map(async([symbol,name])=>({...await this.get('quote:'+symbol,async()=>{
        const j=await this.json('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(symbol)+'?interval=5m&range=1d'),m=j.chart?.result?.[0]?.meta;
        if(!(numeric(m?.regularMarketPrice)>0))throw new Error('Invalid quote');
        return {symbol,name,price:numeric(m.regularMarketPrice),change:numeric(m.chartPreviousClose)>0?(m.regularMarketPrice/m.chartPreviousClose-1)*100:null,currency:m.currency,sparkline:(j.chart.result[0].indicators?.quote?.[0]?.close||[]).map(numeric).filter(x=>x>0).filter((_,i,a)=>i%Math.max(1,Math.floor(a.length/32))===0),asOf:numeric(m.regularMarketTime)>0?Number(m.regularMarketTime)*1000:null,exchange:m.exchangeName};
      },120000),symbol,name})));
      if(rows.every(r=>r.status==='error'))throw new Error('No quotes');
      return {rows};
    },120000);
  }
  async summary(mode){const [perpdex,arbvar,market]=await Promise.all([this.arbitrage(mode),this.venues(),this.context()]);return {perpdex,arbvar,market,theddari:{status:'external',url:'https://theddari.com/',note:'자동 조회 시 보호 페이지 응답 · 원문에서 시장·김치 프리미엄 확인'},fetchedAt:Date.now()};}
}
