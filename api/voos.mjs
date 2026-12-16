// Busca de passagens (nacionais e internacionais) no Google Voos via SerpApi.
// A chave SERPAPI_KEY fica só no servidor. Em produção exige conta conectada;
// nas versões de teste (Preview) a proteção de acesso da Vercel já restringe quem abre o link.
const IATA = /^[A-Z]{3}$/;
function codes(value) {
  const list = String(value || '').split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  return list.length >= 1 && list.length <= 6 && list.every(c => IATA.test(c)) ? [...new Set(list)] : null;
}
function validDate(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
}
async function signedIn(req) {
  if (process.env.VERCEL_ENV === 'preview') return true;
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return false;
  const auth = await fetch(new URL('/auth/v1/user', process.env.SUPABASE_URL), {
    headers: {Authorization: authorization, apikey: process.env.SUPABASE_PUBLISHABLE_KEY}, signal: AbortSignal.timeout(5000)
  });
  return auth.ok;
}
function offer(item, kind, adults) {
  const legs = Array.isArray(item.flights) ? item.flights : [];
  if (!legs.length || !Number.isFinite(item.price) || item.price <= 0) return null;
  const first = legs[0], last = legs[legs.length - 1];
  const airlines = [...new Set(legs.map(l => l.airline).filter(Boolean))];
  const notes = [...new Set(legs.flatMap(l => Array.isArray(l.extensions) ? l.extensions : []).concat(Array.isArray(item.extensions) ? item.extensions : []))];
  const totalCents = Math.round(item.price * 100);
  return {
    kind, airline: airlines.join(' + '),
    from: first.departure_airport?.id, fromName: first.departure_airport?.name, departure: first.departure_airport?.time,
    to: last.arrival_airport?.id, toName: last.arrival_airport?.name, arrival: last.arrival_airport?.time,
    stops: legs.length - 1, layovers: (item.layovers || []).map(l => l.id).filter(Boolean),
    minutes: item.total_duration || null,
    flightNumbers: legs.map(l => l.flight_number).filter(Boolean),
    totalCents, perPersonCents: Math.round(totalCents / adults),
    baggage: notes.filter(n => /bag|mala|bagagem|carry-on|checked/i.test(n)).slice(0, 4)
  };
}
export default async function flights(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  // No link de teste (protegido pela Vercel) também aceita GET, para conferência automática.
  const testGet = req.method === 'GET' && process.env.VERCEL_ENV === 'preview';
  if (req.method !== 'POST' && !testGet) return res.status(405).end();
  const body = testGet ? {...req.query, adults: Number(req.query.adults || 1)} : (req.body || {});
  const from = codes(body.from), to = codes(body.to), adults = Number(body.adults || 1);
  const start = body.start, end = body.end || '';
  if (!from || !to || from.some(c => to.includes(c)) || !validDate(start) || (end && (!validDate(end) || end < start)) || !Number.isInteger(adults) || adults < 1 || adults > 9)
    return res.status(400).json({error: 'Confira aeroportos, datas e número de viajantes (1 a 9).'});
  if (!process.env.SERPAPI_KEY) return res.status(503).json({error: 'A busca de passagens aguarda a chave do fornecedor neste ambiente.'});
  try {
    if (!(await signedIn(req))) return res.status(401).json({error: 'Entre na sua conta para buscar passagens.'});
    const params = new URLSearchParams({engine: 'google_flights', departure_id: from.join(','), arrival_id: to.join(','), outbound_date: start,
      type: end ? '1' : '2', adults: String(adults), currency: 'BRL', hl: 'pt', gl: 'br', api_key: process.env.SERPAPI_KEY});
    if (end) params.set('return_date', end);
    const response = await fetch('https://serpapi.com/search.json?' + params, {signal: AbortSignal.timeout(25000)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.error) {
      if (/no results|hasn't returned any results/i.test(result.error || '')) return res.json({offers: [], observed: new Date().toISOString(), adults, roundTrip: !!end, source: 'Google Voos'});
      throw Error(result.error || 'falha');
    }
    const offers = [...(result.best_flights || []).map(i => offer(i, 'best', adults)), ...(result.other_flights || []).map(i => offer(i, 'other', adults))]
      .filter(Boolean).sort((a, b) => a.totalCents - b.totalCents).slice(0, 12);
    return res.json({offers, observed: new Date().toISOString(), adults, roundTrip: !!end, source: 'Google Voos',
      link: result.search_metadata?.google_flights_url || ''});
  } catch {
    return res.status(502).json({error: 'O Google Voos não respondeu agora. Tente novamente em instantes.'});
  }
}
