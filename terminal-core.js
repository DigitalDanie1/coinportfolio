(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.FolioCore=api;})(typeof self!=='undefined'?self:this,function(){
  const number=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v);
  const defaults=[
    {id:'btc',ticker:'BTC',name:'Bitcoin',gecko:'bitcoin',cat:'main',chart:'BTC-USD'},
    {id:'eth',ticker:'ETH',name:'Ethereum',gecko:'ethereum',cat:'main',chart:'ETH-USD'},
    {id:'sol',ticker:'SOL',name:'Solana',gecko:'solana',cat:'main',chart:'SOL-USD'},
    {id:'hype',ticker:'HYPE',name:'Hyperliquid',gecko:'hyperliquid',cat:'main'},
    {id:'nvda',ticker:'NVDA',name:'NVIDIA',equity:{symbol:'NASDAQ:NVDA'},cat:'equities'},
    {id:'msft',ticker:'MSFT',name:'Microsoft',equity:{symbol:'NASDAQ:MSFT'},cat:'equities'},
    {id:'aapl',ticker:'AAPL',name:'Apple',equity:{symbol:'NASDAQ:AAPL'},cat:'equities'},
    {id:'tsla',ticker:'TSLA',name:'Tesla',equity:{symbol:'NASDAQ:TSLA'},cat:'equities'},
    {id:'mstr',ticker:'MSTR',name:'Strategy',equity:{symbol:'NASDAQ:MSTR'},cat:'equities'},
    {id:'coin',ticker:'COIN',name:'Coinbase',equity:{symbol:'NASDAQ:COIN'},cat:'equities'},
    {id:'spy',ticker:'SPY',name:'S&P 500 ETF',equity:{symbol:'AMEX:SPY'},cat:'equities'},
    {id:'qqq',ticker:'QQQ',name:'Nasdaq 100 ETF',equity:{symbol:'NASDAQ:QQQ'},cat:'equities'}
  ];
  function normalize(raw){
    const d=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
    return {...d,coins:Array.isArray(d.coins)?d.coins.filter(c=>c&&typeof c.id==='string'&&typeof c.ticker==='string'):structuredClone(defaults),holdings:d.holdings&&typeof d.holdings==='object'&&!Array.isArray(d.holdings)?d.holdings:{},farming:Array.isArray(d.farming)?d.farming:[],farmingPairs:Array.isArray(d.farmingPairs)?d.farmingPairs:null,farmingExtra:d.farmingExtra||{pnl:[],target:{min:100,max:200}},options:Array.isArray(d.options)?d.options:[],scenario:d.scenario||{text:'',fields:{}},reflections:d.reflections||{text:''},appliedImports:d.appliedImports||[],removedDefaults:d.removedDefaults||[],categories:d.categories||[{id:'main',label:'코인',color:'#DFAC65'},{id:'equities',label:'주식 · ETF',color:'#94B8EE'}],migrations:d.migrations||[]};
  }
  function portfolio(assets,holdings,quotes){
    let value=0,cost=0,priced=0,held=0;const rows=[];
    for(const a of assets){const h=holdings[a.id]||{},qty=number(h.qty);if(!(qty>0))continue;held++;
      const quote=quotes[a.id]||{},price=number(quote.current_price)??number(h.manualPrice),avg=number(h.avgPrice);
      const val=price==null?null:price*qty,pnl=val==null||avg==null?null:val-avg*qty;
      if(val!=null){value+=val;priced++;}if(avg!=null&&val!=null)cost+=avg*qty;
      rows.push({asset:a,qty,price,value:val,pnl,cost:avg==null?null:avg*qty,manual:quote.current_price==null&&price!=null,stale:!!quote.stale});
    }
    const completeCost=rows.filter(r=>r.value!==null).every(r=>r.cost!==null);
    return {value:priced?value:null,cost:priced&&completeCost?cost:null,pnl:priced&&completeCost?value-cost:null,held,priced,rows};
  }
  function carry(v){
    const n=number(v.size),days=number(v.days),lr=number(v.longRate),sr=number(v.shortRate),lh=number(v.longHours),sh=number(v.shortHours),bp=number(v.cost);
    if([n,days,lr,sr,lh,sh,bp].some(x=>x===null)||n<=0||days<=0||lh<=0||sh<=0||bp<0)return null;
    const daily=n*(sr*24/sh-lr*24/lh)/100,fees=n*bp/10000,net=daily*days-fees;
    const out={daily,fees,net,apr:net/n*365/days*100,breakEven:daily>0?fees/daily:null};
    return Object.values(out).every(x=>x===null||Number.isFinite(x))?out:null;
  }
  function risk(v){
    const entry=number(v.entry),stop=number(v.stop),target=number(v.target),capital=number(v.capital),riskPct=number(v.riskPct);
    if(!(entry>0&&stop>0&&target>0&&capital>0&&riskPct>0&&riskPct<=100))return null;
    const sign=v.side==='short'?-1:1,distance=(entry-stop)*sign,reward=(target-entry)*sign;
    if(distance<=0||reward<=0)return null;
    const budget=capital*riskPct/100,qty=budget/distance;
    return {budget,qty,notional:qty*entry,rr:reward/distance};
  }
  function chartGeometry(values,width=800,height=240,pad=12){
    const points=values.map((p,i)=>({time:p.time,value:number(p.value),index:i})).filter(p=>p.value!==null&&p.value>0);
    if(points.length<2)return null;
    const min=Math.min(...points.map(p=>p.value)),max=Math.max(...points.map(p=>p.value)),range=max-min||min*.01||1;
    const coords=points.map((p,i)=>({...p,x:pad+i/(points.length-1)*(width-2*pad),y:pad+(max-p.value)/range*(height-2*pad)}));
    return {points:coords,min,max,line:coords.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+','+p.y.toFixed(2)).join(' '),change:(points.at(-1).value/points[0].value-1)*100};
  }
  return {number,defaults,normalize,portfolio,carry,risk,chartGeometry};
});
