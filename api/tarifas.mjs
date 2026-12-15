const cities={florianopolis:'florianópolis',rio:'rio-de-janeiro',salvador:'salvador',lisboa:'lisboa',sao:'são-paulo',confins:'belo-horizonte',brasilia:'brasília',curitiba:'curitiba',portoalegre:'porto-alegre'};
const origins={LIS:'lisboa',RIO:'rio-de-janeiro',SAO:'são-paulo',FLN:'florianópolis',SSA:'salvador',CNF:'belo-horizonte',BSB:'brasília',CWB:'curitiba',POA:'porto-alegre'};
function iso(date){return date.split('/').reverse().join('-');}
export function extractFares(markup){
  const content=markup.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/&nbsp;|&#160;/gi,' ').replace(/&ndash;|&#8211;/gi,'–').replace(/<[^>]+>/g,tag=>{const label=tag.match(/aria-label=["']([^"']+)["']/i);return label?' '+label[1]+' ':' ';}).replace(/\s+/g,' ');
  const pattern=/\b([A-Z]{3})\s*[–-]\s*([A-Z]{3}),\s*(\d{2}\/\d{2}\/\d{4})(?:\s*[–-]\s*(\d{2}\/\d{2}\/\d{4}))?\s*:\s*De\s*R\$\s*([\d.]+,\d{2})/gi;
  const rows=new Map();
  for(const m of content.matchAll(pattern)){
    const row={from:m[1].toUpperCase(),to:m[2].toUpperCase(),start:iso(m[3]),end:m[4]?iso(m[4]):'',amount:Number(m[5].replace(/\./g,'').replace(',','.')),airline:'Azul'};
    if(row.amount>0)rows.set(JSON.stringify(row),row);
  }
  return [...rows.values()];
}
export default async function handler(req,res){
  if(req.method!=='GET')return res.status(405).end();
  const {origin,city}=req.query;
  if(!Object.hasOwn(origins,origin)||!Object.hasOwn(cities,city)||origins[origin]===cities[city])return res.status(400).json({error:'Trecho inválido.'});
  const path=encodeURI('voos-de-'+origins[origin]+'-para-'+cities[city]);
  try{
    const response=await fetch('https://passagens.voeazul.com.br/pt/'+path,{signal:AbortSignal.timeout(7000)});
    if(!response.ok)throw Error();
    const offers=extractFares(await response.text());
    if(!offers.length)throw Error();
    res.setHeader('Cache-Control','public, s-maxage=1800, stale-while-revalidate=3600');
    return res.json({offers,observed:new Date().toISOString().slice(0,10)});
  }catch{return res.status(503).json({error:'Calendário da companhia indisponível.'});}
}
