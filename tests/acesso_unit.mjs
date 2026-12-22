// Acesso às buscas de preços com o login ligado e desligado.
import assert from 'node:assert/strict';
import {withinBudget} from '../api/_acesso.mjs';
import voos from '../api/voos.mjs';
import hoteis from '../api/hoteis.mjs';
const d = new Date('2026-12-22T15:00:00Z'), acc = (left, hour = 0, extra = {}) => ({total_searches_left: left, searches_per_month: 250, this_hour_searches: hour, ...extra});
assert.equal(withinBudget(acc(250), new Date('2026-12-01T10:00:00Z')), '');
assert.equal(withinBudget(acc(150), new Date('2026-12-01T10:00:00Z')), 'day');
assert.equal(withinBudget(acc(100), d), ''); assert.equal(withinBudget(acc(40), d), 'day');
assert.equal(withinBudget(acc(3), new Date('2026-12-31T15:00:00Z')), '');
assert.equal(withinBudget(acc(100, 30), d), 'hour'); assert.equal(withinBudget(acc(0), d), 'month'); assert.equal(withinBudget({}, d), 'unknown');
assert.equal(withinBudget(acc(100, 0, {plan_renewal_date: '2027-01-20'}), d), 'day');
Object.assign(process.env, {SERPAPI_KEY: 'segredo', VERCEL_ENV: 'production', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'k'}); delete process.env.TEX_LOGIN;
let account = acc(10000), searches = 0, signed = false;
globalThis.fetch = async url => { url = String(url);
  if (url.includes('/account.json')) return {ok: !!account, json: async () => account};
  if (url.includes('/auth/v1/user')) return {ok: signed};
  searches++; return {ok: true, json: async () => ({best_flights: [], properties: []})}; };
const run = (fn, body, headers) => new Promise(r => { const res = {setHeader() {}, status(c) { this.code = c; return this; }, json(b) { r({code: this.code || 200, b}); }, end() { r({code: this.code}); }}; fn({method: 'POST', body, headers}, res); });
const app = {origin: 'https://tex-viagens.vercel.app', host: 'tex-viagens.vercel.app'};
const V = {from: 'GIG', to: 'REC', start: '2027-01-20', adults: 2}, H = {city: 'rio', start: '2027-01-20', end: '2027-01-22', people: 2};
for (const [fn, body] of [[voos, V], [hoteis, H]]) {
  account = acc(10000); searches = 0;
  assert.equal((await run(fn, body, app)).code, 200); assert.equal(searches, 1);
  assert.equal((await run(fn, body, {...app, origin: 'https://outro.com'})).code, 403);
  assert.equal((await run(fn, body, {host: app.host})).code, 403);
  account = acc(10000, 30); const over = await run(fn, body, app); assert.equal(over.code, 429); assert.match(over.b.error, /nesta hora/);
  account = null; const down = await run(fn, body, app); assert.equal(down.code, 503); assert.ok(!JSON.stringify(down).includes('segredo'));
  account = acc(10000); process.env.TEX_LOGIN = 'on'; signed = false;
  assert.equal((await run(fn, body, app)).code, 401); signed = true; assert.equal((await run(fn, body, {...app, authorization: 'Bearer t'})).code, 200);
  delete process.env.TEX_LOGIN; assert.equal(searches, 2);
}
console.log('OK acesso às buscas de preços');
