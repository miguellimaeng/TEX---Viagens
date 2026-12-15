const destinations = {
  florianopolis: 'Florianópolis, Brasil', rio: 'Rio de Janeiro, Brasil',
  salvador: 'Salvador, Brasil', lisboa: 'Lisboa, Portugal'
};
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
export default async function hotels(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const {city, start, end, people} = req.body || {};
  const place=Object.hasOwn(destinations,city)?destinations[city]:(/^g[0-9]+$/.test(city)&&typeof req.body.place==='string'&&req.body.place.length<=180&&req.body.place.trim());
  if (!place || !validDate(start) || !validDate(end) ||
      end <= start || !Number.isInteger(people) || people < 1 || people > 9)
    return res.status(400).json({error:'Informe as datas de entrada e saída e de 1 a 9 adultos no planejamento.'});
  if (!process.env.SERPAPI_KEY)
    return res.status(503).json({error:'A consulta automática de hotéis aguarda ativação do fornecedor. Você pode guardar uma cotação manual abaixo.'});
  const token = req.headers.authorization;
  const preview = process.env.VERCEL_ENV === 'preview';
  if (!preview && !token?.startsWith('Bearer ')) return res.status(401).json({error:'Entre em Minha conta para consultar hotéis.'});
  try {
    const auth = preview ? {ok:true} : await fetch(new URL('/auth/v1/user', process.env.SUPABASE_URL), {
      headers:{Authorization:token, apikey:process.env.SUPABASE_PUBLISHABLE_KEY},signal:AbortSignal.timeout(5000)
    });
    if (!auth.ok) return res.status(401).json({error:'Entre novamente em Minha conta.'});
    const params = new URLSearchParams({engine:'google_hotels', q:place,
      check_in_date:start, check_out_date:end, adults:String(people), currency:'BRL',
      hl:'pt', gl:'br', api_key:process.env.SERPAPI_KEY});
    const response = await fetch('https://serpapi.com/search.json?'+params,{signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw Error();
    const data = await response.json();
    if (data.error) throw Error();
    const offers = (data.properties || []).map(h => ({name:h.name, amount:h.total_rate?.extracted_after_taxes_fees ?? h.total_rate?.extracted_lowest}))
      .filter(h => h.name && Number.isFinite(h.amount) && h.amount > 0).sort((a,b) => a.amount-b.amount).slice(0,12);
    return res.json({offers});
  } catch {return res.status(502).json({error:'O fornecedor não concluiu a consulta. Tente novamente.'});}
}
