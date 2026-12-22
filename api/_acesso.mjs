// Quem pode usar as buscas de preços (cada busca gasta uma consulta do plano da SerpApi).
// Login ligado (TEX_LOGIN=on): exige conta. Login desligado (pedido do dono): qualquer visitante do app,
// com limite por hora e uma reserva para os próximos dias, para um estranho com o link não gastar o mês.
const PER_HOUR = 30, RESERVE = 0.8, DAY = 86400000;

async function signedIn(req) {
  const authorization = req.headers.authorization;
  if (!authorization?.startsWith('Bearer ')) return false;
  const auth = await fetch(new URL('/auth/v1/user', process.env.SUPABASE_URL), {
    headers: {Authorization: authorization, apikey: process.env.SUPABASE_PUBLISHABLE_KEY}, signal: AbortSignal.timeout(5000)
  });
  return auth.ok;
}
function fromApp(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
}
// A própria SerpApi informa o uso (consulta gratuita), então o limite vale mesmo quando o servidor reinicia.
export function withinBudget(account, now = new Date()) {
  const left = Number(account.total_searches_left), plan = Number(account.searches_per_month), hour = Number(account.this_hour_searches ?? 0);
  if (!Number.isFinite(left) || !Number.isFinite(plan) || !Number.isFinite(hour)) return 'unknown';
  if (left <= 0) return 'month';
  if (hour >= PER_HOUR) return 'hour';
  const renewal = Date.parse(account.plan_renewal_date || '');
  const end = renewal > now.getTime() ? renewal : Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  const daysAfterToday = Math.min(30, Math.max(0, Math.floor((end - now.getTime()) / DAY)));
  return left > plan * RESERVE * daysAfterToday / 30 ? '' : 'day';
}
// Devolve null quando a busca está liberada, ou {status, error}.
export async function accessProblem(req) {
  if (process.env.VERCEL_ENV === 'preview') return null;
  if (process.env.TEX_LOGIN === 'on') return await signedIn(req) ? null : {status: 401, error: 'Entre na sua conta para consultar preços.'};
  if (!fromApp(req)) return {status: 403, error: 'Abra o TEX Viagens para consultar preços.'};
  const response = await fetch('https://serpapi.com/account.json?' + new URLSearchParams({api_key: process.env.SERPAPI_KEY}), {signal: AbortSignal.timeout(8000)});
  const reason = response.ok ? withinBudget(await response.json()) : 'unknown';
  if (!reason) return null;
  if (reason === 'unknown') return {status: 503, error: 'A busca de preços não respondeu agora. Tente novamente em instantes.'};
  return {status: 429, error: {hour: 'Muitas buscas nesta hora. Tente de novo mais tarde.', day: 'O limite de buscas de preços de hoje acabou. Tente de novo amanhã.',
    month: 'As buscas de preços deste mês acabaram.'}[reason]};
}
