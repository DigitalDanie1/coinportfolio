import { ResearchService } from '../lib/research-service.mjs';
import { cors } from './_service.mjs';
const research=new ResearchService();
export default async function handler(req,res){
  cors(res);
  if(req.method==='OPTIONS')return res.status(204).end();
  if(req.method!=='POST'||req.headers['x-portfolio-client']!=='1')return res.status(403).json({error:'Forbidden'});
  res.json(await research.summary(req.body?.mode==='basis'?'basis':'funding'));
}
