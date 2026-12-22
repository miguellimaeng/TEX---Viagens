// Testa api/voos.mjs com uma resposta no formato da SerpApi (google_flights), sem rede.
import handler from '../api/voos.mjs';
process.env.SERPAPI_KEY = 'teste'; process.env.VERCEL_ENV = 'preview';
let asked;
globalThis.fetch = async (url) => { asked = new URL(url); return {ok: true, json: async () => ({
  search_metadata: {google_flights_url: 'https://www.google.com/travel/flights?x'},
  best_flights: [{price: 1840, total_duration: 95, extensions: ['Bagagem de mão incluída'], flights: [{departure_airport: {id: 'GIG', name: 'Galeão', time: '2027-01-20 08:10'}, arrival_airport: {id: 'FLN', name: 'Hercílio Luz', time: '2027-01-20 09:45'}, airline: 'LATAM', flight_number: 'LA 3301', extensions: ['Legroom 76 cm']}]}],
  other_flights: [{price: 1500, total_duration: 200, layovers: [{id: 'CGH'}], flights: [{departure_airport: {id: 'SDU', time: '2027-01-20 06:00'}, arrival_airport: {id: 'CGH', time: '2027-01-20 07:00'}, airline: 'GOL', flight_number: 'G3 1'}, {departure_airport: {id: 'CGH', time: '2027-01-20 08:00'}, arrival_airport: {id: 'FLN', time: '2027-01-20 09:20'}, airline: 'GOL', flight_number: 'G3 2'}]}]
})}; };
function run(body, headers = {}) { return new Promise(r => { const res = {headers: {}, setHeader() {}, status(c) { this.code = c; return this; }, json(d) { r({code: this.code || 200, d}); }, end() { r({code: this.code}); }}; handler({method: 'POST', body, headers}, res); }); }
const ok = await run({from: 'GIG,SDU', to: 'FLN', start: '2027-01-20', end: '2027-01-23', adults: 2});
console.log('status', ok.code, 'ofertas', ok.d.offers.length, 'parâmetros:', asked.searchParams.get('departure_id'), asked.searchParams.get('type'), 'adultos', asked.searchParams.get('adults'));
console.log(ok.d.offers.map(o => `${o.airline} ${o.from}->${o.to} paradas=${o.stops} total=${o.totalCents} pessoa=${o.perPersonCents} bagagem=${o.baggage}`).join('\n'));
const bad = await run({from: 'GIG', to: 'GIG', start: '2027-01-20', adults: 2}); console.log('mesmo aeroporto ->', bad.code);
process.env.VERCEL_ENV = 'production'; const noauth = await run({from: 'GIG', to: 'FLN', start: '2027-01-20', adults: 1}); console.log('produção fora do app ->', noauth.code);
