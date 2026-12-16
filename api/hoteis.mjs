// Busca de hotéis no Google Hotéis via SerpApi (chave só no servidor).
// Modo lista: destino + datas + hóspedes. Modo vendedores: property_token de um hotel da lista.
const destinations = {
  florianopolis: 'Florianópolis, Brasil', rio: 'Rio de Janeiro, Brasil',
  salvador: 'Salvador, Brasil', lisboa: 'Lisboa, Portugal'
};
function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}
function cents(v) { return Number.isFinite(v) && v > 0 ? Math.round(v * 100) : null; }
function rate(r) {
  if (!r) return {};
  return {afterTaxes: cents(r.extracted_after_taxes_fees ?? r.extracted_lowest), beforeTaxes: cents(r.extracted_before_taxes_fees)};
}
async function signedIn(req) {
  if (process.env.VERCEL_ENV === 'preview') return true;
  const token = req.headers.authorization;
  if (!token?.startsWith('Bearer ')) return false;
  const auth = await fetch(new URL('/auth/v1/user', process.env.SUPABASE_URL), {
    headers: {Authorization: token, apikey: process.env.SUPABASE_PUBLISHABLE_KEY}, signal: AbortSignal.timeout(5000)
  });
  return auth.ok;
}
export default async function hotels(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // No link de teste (protegido pela Vercel) também aceita GET, para conferência automática.
  const testGet = req.method === 'GET' && process.env.VERCEL_ENV === 'preview';
  if (req.method !== 'POST' && !testGet) return res.status(405).end();
  if (testGet) req.body = {...req.query, people: Number(req.query.people || 1)};
  const {city, start, end, people, token} = req.body || {};
  const place = Object.hasOwn(destinations, city) ? destinations[city] : (/^g[0-9]+$/.test(city) && typeof req.body.place === 'string' && req.body.place.length <= 180 && req.body.place.trim());
  if (!place || !validDate(start) || !validDate(end) || end <= start || !Number.isInteger(people) || people < 1 || people > 9)
    return res.status(400).json({error: 'Informe as datas de entrada e saída e de 1 a 9 adultos no planejamento.'});
  if (token !== undefined && (typeof token !== 'string' || token.length > 400 || !/^[A-Za-z0-9_\-=]+$/.test(token)))
    return res.status(400).json({error: 'Hotel inválido.'});
  if (!process.env.SERPAPI_KEY)
    return res.status(503).json({error: 'A consulta automática de hotéis aguarda a chave do fornecedor neste ambiente. Você pode guardar uma cotação manual abaixo.'});
  const nights = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  try {
    if (!(await signedIn(req))) return res.status(401).json({error: 'Entre na sua conta para consultar hotéis.'});
    const params = new URLSearchParams({engine: 'google_hotels', q: place, check_in_date: start, check_out_date: end,
      adults: String(people), currency: 'BRL', hl: 'pt', gl: 'br', api_key: process.env.SERPAPI_KEY});
    if (token) params.set('property_token', token);
    const response = await fetch('https://serpapi.com/search.json?' + params, {signal: AbortSignal.timeout(25000)});
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) throw Error(data.error || 'falha');
    const observed = new Date().toISOString();
    if (token) {
      // Vendedores do mesmo hotel (Booking, Expedia, site oficial...).
      const vendors = [...(data.featured_prices || []), ...(data.prices || [])].map(p => {
        const total = rate(p.total_rate), night = rate(p.rate_per_night);
        return {source: p.source || 'Vendedor', official: !!p.official, link: p.link || '', totalCents: total.afterTaxes || (night.afterTaxes && night.afterTaxes * nights) || null,
          beforeTaxesCents: total.beforeTaxes || null, estimated: !total.afterTaxes && !!night.afterTaxes};
      }).filter(v => v.totalCents).filter((v, i, all) => all.findIndex(x => x.source === v.source && x.totalCents === v.totalCents) === i)
        .sort((a, b) => a.totalCents - b.totalCents).slice(0, 10);
      return res.json({vendors, nights, observed, source: 'Google Hotéis', name: data.name || ''});
    }
    const offers = (data.properties || []).map(h => {
      const total = rate(h.total_rate), night = rate(h.rate_per_night);
      const totalCents = total.afterTaxes || (night.afterTaxes && night.afterTaxes * nights) || null;
      return {name: h.name, type: h.type || '', stars: h.extracted_hotel_class || null, rating: h.overall_rating || null, reviews: h.reviews || null,
        totalCents, beforeTaxesCents: total.beforeTaxes || null, perNightCents: night.afterTaxes || (totalCents && Math.round(totalCents / nights)),
        estimated: !total.afterTaxes && !!night.afterTaxes, token: h.property_token || '', link: h.link || '',
        amenities: (h.amenities || []).slice(0, 4)};
    }).filter(h => h.name && h.totalCents).sort((a, b) => a.totalCents - b.totalCents).slice(0, 12);
    return res.json({offers, nights, people, observed, source: 'Google Hotéis', link: data.search_metadata?.google_hotels_url || ''});
  } catch {
    return res.status(502).json({error: 'O Google Hotéis não respondeu agora. Tente novamente em instantes.'});
  }
}
