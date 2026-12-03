import { ResearchService } from '../lib/research-service.mjs';
import { cors } from './_service.mjs';
const research=new ResearchService();
export default async function handler(req,res){
  cors(res);
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST'||req.headers['x-portfolio-client']!=='1')return res.status(403).json({error:'Forbidden'});
  try{res.json(req.body?.action==='history'?await research.history(req.body.symbol,req.body.range):await research.summary(req.body?.mode==='basis'?'basis':'funding'));}catch(e){res.status(e.status||502).json({error:e.status===400?'종목 코드를 확인하세요.':'시장 데이터 조회 실패'});}
}
