export default async function flights(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='POST')return res.status(405).end();
  const {from,to,start,end}=req.body||{};
  function date(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;}
  if(!/^[A-Z]{3}$/.test(from)||!/^[A-Z]{3}$/.test(to)||from===to||!date(start)||(end&&(!date(end)||end<start)))return res.status(400).json({error:'Confira aeroportos e datas.'});
  const authorization=req.headers.authorization;
  if(!authorization?.startsWith('Bearer '))return res.status(401).json({error:'Entre em Minha conta.'});
  try{
    const auth=await fetch(new URL('/auth/v1/user',process.env.SUPABASE_URL),{headers:{Authorization:authorization,apikey:process.env.SUPABASE_PUBLISHABLE_KEY},signal:AbortSignal.timeout(5000)});
    if(!auth.ok)return res.status(401).json({error:'Entre novamente em Minha conta.'});
    const params=new URLSearchParams({engine:'google_flights',departure_id:from,arrival_id:to,outbound_date:start,type:end?'1':'2',adults:'1',currency:'BRL',hl:'pt',api_key:process.env.SERPAPI_KEY});
    if(end)params.set('return_date',end);
    const response=await fetch('https://serpapi.com/search.json?'+params,{signal:AbortSignal.timeout(25000)});
    if(!response.ok)throw Error();const result=await response.json();if(result.error)throw Error();
    const observed=new Date().toISOString().slice(0,10);
    const offers=[...(result.best_flights||[]),...(result.other_flights||[])].filter(f=>f.price>0&&f.flights?.length).map(f=>({from,to,start,end,observed,amount:f.price,airline:f.flights.map(l=>l.flight_number||l.airline).join(' / ')}));
    return res.json({offers});
  }catch{return res.status(502).json({error:'O fornecedor não concluiu a consulta de voos.'});}
}
