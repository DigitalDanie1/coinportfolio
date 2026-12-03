/* Source research and a local, unlevered funding carry calculator. */
const ARB_SOURCES = [
  {name:'ArbVar',url:'https://arbvar.com/',tag:'VARIATIONAL · CARRY',title:'비용을 빼고 남는 기회',text:'Variational과 상대 거래소의 펀딩, 호가 비용, OI, 손익분기 시간을 비교합니다.',check:'포지션 크기·보유 기간을 맞춘 뒤 Net APR과 낮은 쪽 OI 확인'},
  {name:'theddari',url:'https://theddari.com/',tag:'MARKET · CONTEXT',title:'진입 전 시장 맥락',text:'김치 프리미엄, 환율, 미결제약정, 청산과 거래소 공지를 함께 확인합니다.',check:'가격 괴리의 원인, 입출금 상태와 환율 기준 확인'},
  {name:'PerpDexList',url:'https://perpdexlist.com/arbitrage',tag:'CROSS VENUE · SPREAD',title:'가격과 펀딩을 나란히',text:'거래소 페어별 가격 차이, 펀딩 주기, 거래량·OI와 과거 펀딩을 비교합니다.',check:'동일 기초자산·계약 승수와 펀딩 정산 주기 확인'}
];
const arbDraft = {};
const researchFeed={data:null,loading:false,error:'',mode:'basis',query:'',liquid:true,at:0};
function openTradingDesk(){setWorkspaceView('farming');setFarmView('research');loadResearch();}
async function loadResearch(force=false){
  if(researchFeed.loading||(!force&&Date.now()-researchFeed.at<60000))return;
  researchFeed.loading=true;researchFeed.error='';renderResearchLive();
  try{
    const r=await fetch('/api/research',{method:'POST',headers:{'Content-Type':'application/json','X-Portfolio-Client':'1'},body:JSON.stringify({mode:researchFeed.mode}),signal:AbortSignal.timeout(25000)});
    if(!r.ok)throw new Error('응답 실패');
    const data=await r.json();if(!data.perpdex||!data.arbvar||!data.market)throw new Error('응답 형식 오류');
    researchFeed.data=data;researchFeed.at=Date.now();
  }catch{researchFeed.error='갱신에 실패했습니다. 이전 값이 있으면 그대로 표시합니다.';}
  finally{researchFeed.loading=false;renderResearchLive();}
}
const researchTime=x=>x?new Date(x).toLocaleString('ko-KR',{timeZone:'Asia/Singapore',hour12:false}):'시각 미제공';
const researchPct=x=>x==null?'—':(x>0?'+':'')+Number(x).toFixed(2)+'%';
const researchCompact=x=>x==null?'—':'$'+new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1}).format(x);
function researchStale(source){return !!researchFeed.error||source?.status==='stale'||!source?.asOf||Date.now()-source.asOf>180000;}
function researchLiveHTML(){
  const data=researchFeed.data;
  if(!data)return `<div class="arb-empty" role="status">${researchFeed.loading?'공개 시장 데이터를 불러오는 중…':'아직 수신한 데이터가 없습니다.'}</div>${researchFeed.error?`<p role="alert">${escapeHTML(researchFeed.error)}</p>`:''}`;
  const status=s=>s?.status==='error'?'연결 실패':researchStale(s)?'지연 · 참고용':'수신';
  const perf=data.perpdex,quotes=data.arbvar,query=researchFeed.query.toUpperCase();
  const offers=(perf.rows||[]).filter(r=>(!query||[r.ticker,r.long.venue,r.short.venue].join(' ').toUpperCase().includes(query))&&(!researchFeed.liquid||(!r.suspect&&Math.min(r.long.oi??0,r.short.oi??0)>=100000&&Math.min(r.long.volume??0,r.short.volume??0)>=100000&&Math.max(r.long.ageSeconds??Infinity,r.short.ageSeconds??Infinity)<=180)));
  const selected=offers.slice(0,30);researchFeed.visible=selected;
  return `<div class="research-source-status"><span>PerpDexList · ${status(perf)}<small>${researchTime(perf.asOf)} SGT</small></span><span>ArbVar · ${status(quotes)}<small>${researchTime(quotes.asOf)} SGT</small></span><span>theddari · 원문 확인<small>${escapeHTML(data.theddari?.note||'외부 시장 대시보드')}</small></span></div>${researchFeed.error?`<p class="down" role="alert">${escapeHTML(researchFeed.error)}</p>`:''}<section class="research-market"><div class="research-title"><div><h3>코인 · 주식 · 시장 바로보기</h3><p>현물 코인·주식·ETF·지수 · USD / VIX는 pt · Yahoo Finance · 개별 거래 시각 표시</p></div><button class="btn" onclick="setWorkspaceView('portfolio');setTab('equities')">내 주식 관심목록</button></div><div class="research-quote-grid">${(data.market.rows||[]).map(q=>`<a class="research-quote" href="https://finance.yahoo.com/quote/${encodeURIComponent(q.symbol||'')}" target="_blank" rel="noopener noreferrer"><span>${escapeHTML(q.symbol||'—')}<small>${escapeHTML(q.name||q.error||'미수신')}</small></span><strong>${q.price==null?'—':Number(q.price).toLocaleString('en-US',{maximumFractionDigits:2})}</strong><b class="${q.change>=0?'up':'down'}">${researchPct(q.change)}</b><small>${researchTime(q.asOf)} SGT${q.status==='stale'?' · 갱신 실패':q.status==='error'?' · 미수신':''}</small></a>`).join('')}</div></section><section class="research-scanner"><div class="research-title"><div><h3>가격 · 펀딩 스캐너</h3><p>PerpDexList 상위 100개 후보 중 조건 일치 ${offers.length}개 · 최대 30개 표시 · ${status(perf)}</p></div></div><div class="research-table-wrap" tabindex="0" aria-label="거래소 간 가격·펀딩 비교"><table class="research-table"><thead><tr><th>기초자산 / 계약</th><th>롱 · 매수가</th><th>숏 · 매도가</th><th>진입 괴리</th><th>펀딩 차이 / 년</th><th>7일 실현 펀딩</th><th>낮은 쪽 OI</th><th>검증</th></tr></thead><tbody>${selected.map((r,i)=>`<tr><td><strong>${escapeHTML(r.ticker)}</strong><small>${escapeHTML(r.long.symbol)} / ${escapeHTML(r.short.symbol)}</small>${r.suspect?'<small class="down">소스가 계약 일치 의심 표시</small>':''}${researchStale(perf)||Math.max(r.long.ageSeconds??Infinity,r.short.ageSeconds??Infinity)>180?'<small class="down">지연 데이터</small>':''}</td><td>${escapeHTML(r.long.venue)}<small>${r.long.ask==null?'—':r.long.ask.toLocaleString('en-US',{maximumSignificantDigits:7})}</small></td><td>${escapeHTML(r.short.venue)}<small>${r.short.bid==null?'—':r.short.bid.toLocaleString('en-US',{maximumSignificantDigits:7})}</small></td><td>${researchPct(r.basis)}</td><td class="${r.apr>=0?'up':'down'}">${researchPct(r.apr)}</td><td>${researchPct(r.realized7d)}</td><td>${r.long.oi==null||r.short.oi==null?'—':researchCompact(Math.min(r.long.oi,r.short.oi))}</td><td><button class="btn" data-research-calc="${i}" ${researchStale(perf)||Math.max(r.long.ageSeconds??Infinity,r.short.ageSeconds??Infinity)>180||r.long.asymmetric||r.short.asymmetric?'disabled title="지연 또는 비대칭 펀딩 · 원문 확인"':''}>계산에 적용</button></td></tr>`).join('')||'<tr><td colspan="8">조건에 맞는 후보가 없습니다. 검색·유동성 필터를 조정하거나 원문에서 전체 시장을 확인하세요.</td></tr>'}</tbody></table></div><p class="arb-note">괴리·펀딩 APR은 소스 제공값이며 거래비용 차감 전입니다. 주식 티커의 퍼프는 현물 주식과 별도 계약입니다. 7일 실현 펀딩은 과거 누적값이며 연환산과 다릅니다.</p></section><details class="research-venues"><summary>ArbVar 거래소별 시장 확인 · OI 상위 250개 중 검색 결과</summary><div class="research-table-wrap"><table class="research-table"><thead><tr><th>거래소 / 계약</th><th>마크 가격</th><th>펀딩 / 회</th><th>정산 주기</th><th>OI</th></tr></thead><tbody>${(quotes.rows||[]).filter(r=>!query||[r.ticker,r.symbol,r.venue].join(' ').toUpperCase().includes(query)).slice(0,25).map(r=>`<tr><td>${escapeHTML(r.venue)}<small>${escapeHTML(r.symbol)}</small></td><td>${r.price}</td><td>${researchPct(r.rate==null?null:r.rate*100)}</td><td>${r.hours??'—'}h</td><td>${researchCompact(r.oi)}</td></tr>`).join('')}</tbody></table></div><p class="arb-note">출처 ArbVar · ${status(quotes)} · ${researchTime(quotes.asOf)} SGT · 원시 계약명 유지. 계약 승수·기초자산이 다른 행을 자동으로 같은 상품으로 합치지 않습니다.</p></details>`;
}
function renderResearchLive(){const mode=document.getElementById('research-mode');if(mode)mode.disabled=researchFeed.loading;const live=document.getElementById('research-live');if(live)live.innerHTML=researchLiveHTML();const button=document.getElementById('research-refresh');if(button){button.disabled=researchFeed.loading;button.textContent=researchFeed.loading?'갱신 중…':'시장 데이터 갱신';}}
function arbCarry(v) {
  const number=k=>v[k]===null||v[k]===undefined||String(v[k]).trim()===''?NaN:Number(v[k]);
  const n=number('size'),days=number('days'),lr=number('longRate'),sr=number('shortRate'),lh=number('longHours'),sh=number('shortHours'),cost=number('cost');
  if(![n,days,lr,sr,lh,sh,cost].every(Number.isFinite)||n<=0||days<=0||lh<=0||sh<=0||cost<0)return null;
  const dailyPct=sr*24/sh-lr*24/lh;
  const daily=n*dailyPct/100,fees=n*cost/10000,gross=daily*days,net=gross-fees;
  const result={dailyPct,daily,fees,gross,net,apr:net/n*365/days*100,breakEven:daily>0?fees/daily:null};
  return Object.values(result).every(x=>x===null||Number.isFinite(x))?result:null;
}
const arbUsd=n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(n);
function arbResult() {
  const r=arbCarry(arbDraft);
  if(!r)return '<div class="arb-empty">두 거래소의 펀딩과 예상 왕복 비용을 입력하세요.<small>양수 펀딩은 롱 지급 · 숏 수취, 음수는 반대입니다.</small></div>';
  const metric=(label,value)=>`<div><span>${label}</span><strong>${value}</strong></div>`;
  return `<div class="arb-result ${r.net>=0?'arb-positive':'arb-negative'}">${metric('보유 기간 예상 순손익',arbUsd(r.net))}${metric('일 펀딩 차익',arbUsd(r.daily))}${metric('왕복 비용',arbUsd(r.fees))}${metric('손익분기',r.breakEven===null?'회수 불가':r.breakEven.toFixed(2)+'일')}${metric('비용 차감 연환산',r.apr.toFixed(2)+'%')}</div><p class="arb-note">양쪽 각각 동일한 USD 명목가치 기준 · 단리 · 현재 펀딩이 유지된다는 가정. 연환산은 증거금 수익률이 아닙니다. 가격·베이시스 변동, 차입·전송 비용과 청산 손익은 포함하지 않습니다.</p>`;
}
function arbResearchSection() {
  const input=(key,label,placeholder,initial='')=>`<label>${label}<input data-arb-input="${key}" type="number" step="any" ${['longRate','shortRate'].includes(key)?'':'min="0"'} value="${escapeHTML(arbDraft[key]??initial)}" placeholder="${placeholder}" inputmode="decimal"></label>`;
  const hours=(key,label)=>`<label>${label}<select data-arb-input="${key}">${[...new Set([1,4,8,24,Number(arbDraft[key]||8)])].filter(h=>h>0).sort((a,b)=>a-b).map(h=>`<option value="${h}" ${String(arbDraft[key]??8)===String(h)?'selected':''}>${h}시간</option>`).join('')}</select></label>`;
  if(arbDraft.size===undefined)Object.assign(arbDraft,{size:'10000',days:'7',longHours:'8',shortHours:'8'});
  return `<section class="arb-research"><header class="arb-header"><span class="arb-eyebrow">RESEARCH DESK</span><h2>나의 시장 · 트레이딩 데스크</h2><p>코인과 주식의 시장 흐름, 거래소 간 괴리, 비용 검증을 한 화면에서.</p></header><div class="research-controls"><label>검색<input type="search" id="research-search" value="${escapeHTML(researchFeed.query)}" placeholder="BTC, NVDA, 거래소" autocomplete="off"></label><label>탐색 기준<select id="research-mode" ${researchFeed.loading?'disabled':''}><option value="funding" ${researchFeed.mode==='funding'?'selected':''}>펀딩 차이 순</option><option value="basis" ${researchFeed.mode==='basis'?'selected':''}>가격 괴리 순</option></select></label><label class="research-check"><input id="research-liquid" type="checkbox" ${researchFeed.liquid?'checked':''}> 유동성·계약 필터</label><button class="btn btn-primary" id="research-refresh" ${researchFeed.loading?'disabled':''}>${researchFeed.loading?'갱신 중…':'시장 데이터 갱신'}</button></div><p class="arb-note">유동성 필터: 양쪽 OI·24h 거래량 각각 $100K 이상, 호가·펀딩 3분 이내, 소스 의심 표시 제외. 전 시장 순위가 아닌 소스 상위 100개 내 필터입니다.</p><div id="research-live">${researchLiveHTML()}</div><details class="research-sources-detail"><summary>리서치 소스 3개 · 비교 기준과 원문</summary><div class="arb-sources">${ARB_SOURCES.map(s=>`<article class="arb-source"><span class="arb-eyebrow">${s.tag}</span><h3>${s.name}</h3><strong>${s.title}</strong><p>${s.text}</p><small>${s.check}</small><a class="btn" href="${s.url}" target="_blank" rel="noopener noreferrer">${s.name} 열기</a></article>`).join('')}</div></details><section class="arb-calculator" id="arb-calculator" aria-labelledby="arb-calculator-title"><div class="arb-calc-heading"><div><h3 id="arb-calculator-title">펀딩 차익 계산기</h3><p>소스에서 확인한 수치를 직접 입력 · 이 화면을 떠나도 현재 세션 동안 유지</p></div><span class="arb-mode">수동 계산</span></div><div class="arb-inputs">${input('size','한쪽 명목가치 (USD)','10000')}${input('days','보유 기간 (일)','7')}${input('longRate','롱 펀딩 (% / 회)','예: 0.01')}${hours('longHours','롱 정산 주기')}${input('shortRate','숏 펀딩 (% / 회)','예: 0.03')}${hours('shortHours','숏 정산 주기')}${input('cost','양쪽 합산 왕복 비용 (bp)','수수료 + 스프레드 + 슬리피지')}</div><p class="arb-note">1bp = 0.01% · 양쪽 진입·청산 네 번의 체결 비용 합계. 펀딩은 정산 1회당 %를 입력하세요.</p><p id="research-selection" class="arb-note">${escapeHTML(researchFeed.selection||'후보를 계산에 적용하거나 펀딩 수치를 직접 입력하세요.')}</p><div id="arb-result" aria-live="polite">${arbResult()}</div></section><p class="arb-note">펀딩·호가: PerpDexList / ArbVar 공개 API · 시장 시세: Yahoo Finance · theddari: 원문 확인. 소스별 집계 시점과 계산 방식이 다르므로 수치는 합산하지 않습니다.</p></section>`;
}
document.getElementById('pair-board').addEventListener('input',e=>{
  const key=e.target.dataset?.arbInput;if(!key)return;
  arbDraft[key]=e.target.value;
  if(['longRate','shortRate','longHours','shortHours'].includes(key)){researchFeed.selection='펀딩 수치 직접 수정 · 현재 입력값 기준 계산';const selection=document.getElementById('research-selection');if(selection)selection.textContent=researchFeed.selection;}
  const out=document.getElementById('arb-result');if(out)out.innerHTML=arbResult();
});

const researchBoard=document.getElementById('pair-board');
researchBoard.addEventListener('input',e=>{
  if(e.target.id==='research-search'){researchFeed.query=e.target.value;renderResearchLive();}
});
researchBoard.addEventListener('change',e=>{
  if(e.target.id==='research-liquid'){researchFeed.liquid=e.target.checked;renderResearchLive();}
  if(e.target.id==='research-mode'){researchFeed.mode=e.target.value;researchFeed.at=0;loadResearch(true);}
  const key=e.target.dataset?.arbInput;if(key){arbDraft[key]=e.target.value;if(['longRate','shortRate','longHours','shortHours'].includes(key)){researchFeed.selection='펀딩 수치 직접 수정 · 현재 입력값 기준 계산';const selection=document.getElementById('research-selection');if(selection)selection.textContent=researchFeed.selection;}const out=document.getElementById('arb-result');if(out)out.innerHTML=arbResult();}
});
researchBoard.addEventListener('click',e=>{
  const refresh=e.target.closest('#research-refresh');if(refresh){loadResearch(true);return;}
  const calc=e.target.closest('[data-research-calc]');if(!calc||calc.disabled)return;
  const row=researchFeed.visible?.[Number(calc.dataset.researchCalc)];if(!row||researchStale(researchFeed.data?.perpdex))return;
  if(row.long.asymmetric||row.short.asymmetric||!row.long.hours||!row.short.hours||row.long.rate===null||row.short.rate===null)return;
  Object.assign(arbDraft,{longRate:String(row.long.rate*100),shortRate:String(row.short.rate*100),longHours:String(row.long.hours),shortHours:String(row.short.hours),cost:''});
  researchFeed.selection=`${row.ticker} · 롱 ${row.long.venue} / 숏 ${row.short.venue} · ${researchTime(researchFeed.data.perpdex.asOf)} SGT 수신 · 왕복 비용을 입력해 검증하세요.`;
  document.querySelectorAll('[data-arb-input]').forEach(input=>{input.value=arbDraft[input.dataset.arbInput]??'';});
  document.getElementById('research-selection').textContent=researchFeed.selection;
  document.getElementById('arb-result').innerHTML=arbResult();
  document.getElementById('arb-calculator').scrollIntoView({behavior:'smooth',block:'start'});
});
const researchSetFarmView=setFarmView;
setFarmView=function(view){researchSetFarmView(view);updateResearchHeading();if(view==='research')loadResearch();};
function updateResearchHeading(){const research=currentTab==='farming'&&farmView()==='research';document.getElementById('add-position').hidden=research;document.querySelectorAll('[data-trading-desk]').forEach(button=>{if(research)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});if(research)document.querySelectorAll('[data-workspace="farming"]').forEach(button=>button.removeAttribute('aria-current'));if(research){document.getElementById('book-title').textContent='시장 · 트레이딩';document.getElementById('book-description').textContent='시장 확인 → 후보 탐색 → 비용 검증 → 투자 기록';}}
const beforeResearchRenderTable=renderTable;renderTable=function(){beforeResearchRenderTable();updateResearchHeading();};
setInterval(()=>{if(currentTab==='farming'&&farmView()==='research'&&!document.hidden)loadResearch();},60000);
