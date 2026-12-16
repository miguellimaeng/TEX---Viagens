// Servidor de teste: imita a autenticação e a tabela tex_viagens_trips do Supabase
// (com isolamento por usuário) e serve a pasta public/ gerada pelo build.
// Uso: node tests/mock-supabase.mjs <pasta-public> <porta>
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import path from 'node:path';

const root = process.argv[2], port = Number(process.argv[3] || 8790);
const users = {'ana@teste.dev': {id: 'u-ana', password: 'senha-ana-123'}, 'bruno@teste.dev': {id: 'u-bruno', password: 'senha-bruno-456'}};
const tokens = new Map(), refresh = new Map(), rows = new Map(); // key owner|id
let accessLifetime = 3600, offline = false, googleOn = false, googleCancel = false;
const types = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css', '.png': 'image/png', '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2'};

function send(res, status, body) {
  res.writeHead(status, {'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*'});
  res.end(body === undefined ? '' : JSON.stringify(body));
}
function issue(user) {
  const access = randomUUID(), ref = randomUUID();
  tokens.set(access, {user, exp: Date.now() / 1000 + accessLifetime});
  refresh.set(ref, user);
  return {access_token: access, refresh_token: ref, expires_in: accessLifetime, expires_at: Math.floor(Date.now() / 1000 + accessLifetime), user: {id: user.id, email: user.email}};
}
function who(req) {
  const t = tokens.get((req.headers.authorization || '').replace('Bearer ', ''));
  return t && t.exp > Date.now() / 1000 ? t.user : null;
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204);
  let body = '';
  for await (const c of req) body += c;
  const json = body ? JSON.parse(body) : null;
  // Controles do teste
  if (url.pathname === '/__test/expire') { tokens.clear(); if (url.searchParams.get('refresh')) refresh.clear(); return send(res, 200, {ok: true}); }
  if (url.pathname === '/__test/offline') { offline = url.searchParams.get('on') === '1'; return send(res, 200, {offline}); }
  if (url.pathname === '/__test/rows') return send(res, 200, [...rows.values()]);
  if (url.pathname === '/__test/google') { googleOn = url.searchParams.get('on') === '1'; return send(res, 200, {googleOn}); }
  // Entrar com Google (imitação): o navegador vai e volta com os tokens no endereço, como no Supabase.
  if (url.pathname === '/auth/v1/authorize') {
    const back = url.searchParams.get('redirect_to') || '/';
    if (!googleOn) return send(res, 400, {error_code: 'validation_failed', msg: 'Unsupported provider: provider is not enabled'});
    if (url.searchParams.get('provider') !== 'google') return send(res, 400, {msg: 'bad provider'});
    if (googleCancel) { res.writeHead(302, {Location: back + '#error=access_denied&error_description=Usu%C3%A1rio+cancelou'}); return res.end(); }
    const t = issue({id: 'u-ana', email: 'ana@teste.dev'});
    res.writeHead(302, {Location: back + '#access_token=' + t.access_token + '&expires_at=' + t.expires_at + '&expires_in=' + t.expires_in + '&provider_token=x&refresh_token=' + t.refresh_token + '&token_type=bearer'});
    return res.end();
  }
  if (url.pathname === '/__test/google-cancel') { googleCancel = url.searchParams.get('on') === '1'; return send(res, 200, {googleCancel}); }
  if (url.pathname.startsWith('/auth/') || url.pathname.startsWith('/rest/')) {
    if (offline) { req.socket.destroy(); return; }
    if (req.headers.apikey !== 'sb_publishable_teste') return send(res, 401, {message: 'apikey ausente'});
  }
  if (url.pathname === '/auth/v1/token') {
    const grant = url.searchParams.get('grant_type');
    if (grant === 'password') {
      const u = users[json.email];
      if (!u || u.password !== json.password) return send(res, 400, {code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials'});
      return send(res, 200, issue({id: u.id, email: json.email}));
    }
    if (grant === 'refresh_token') {
      const u = refresh.get(json.refresh_token);
      if (!u) return send(res, 400, {error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token'});
      refresh.delete(json.refresh_token);
      return send(res, 200, issue(u));
    }
  }
  if (url.pathname === '/auth/v1/logout') return send(res, 204);
  if (url.pathname === '/auth/v1/settings') return send(res, 200, {external: {email: true, google: googleOn}});
  if (url.pathname === '/auth/v1/user') { const u = who(req); return u ? send(res, 200, {id: u.id, email: u.email}) : send(res, 401, {msg: 'invalid JWT'}); }
  if (url.pathname === '/rest/v1/tex_viagens_trips') {
    const user = who(req);
    if (!user) return send(res, 401, {message: 'JWT expired'});
    const id = (url.searchParams.get('id') || '').replace('eq.', ''), rev = (url.searchParams.get('revision') || '').replace('eq.', '');
    const mine = [...rows.values()].filter(r => r.owner_id === user.id);
    if (req.method === 'GET') return send(res, 200, mine.filter(r => !id || r.id === id).map(r => ({id: r.id, trip: r.trip, revision: r.revision})));
    if (req.method === 'POST') {
      if (rows.has(user.id + '|' + json.id)) return send(res, 409, {code: '23505'});
      if (json.trip.id !== json.id) return send(res, 400, {code: '23514'});
      const r = {owner_id: user.id, id: json.id, trip: json.trip, revision: randomUUID()};
      rows.set(user.id + '|' + json.id, r);
      return send(res, 201, [{revision: r.revision}]);
    }
    if (req.method === 'PATCH') {
      const r = rows.get(user.id + '|' + id);
      if (!r || (rev && r.revision !== rev)) return send(res, 200, []);
      r.trip = json.trip; r.revision = randomUUID();
      return send(res, 200, [{revision: r.revision}]);
    }
  }
  if (url.pathname === '/api/voos') {
    // Resposta no formato da função api/voos.mjs (dados de exemplo, só para testar a tela)
    const adults = json.adults, rt = !!json.end, total = 61234 * adults;
    return send(res, 200, {source: 'Google Voos', observed: new Date().toISOString(), adults, roundTrip: rt, link: 'https://www.google.com/travel/flights?teste',
      request: json, offers: [
        {kind: 'best', airline: 'LATAM', from: json.from.split(',')[0], fromName: 'Aeroporto teste A', departure: json.start + ' 08:10', to: 'FLN', toName: 'Aeroporto Hercílio Luz', arrival: json.start + ' 09:40', stops: 0, layovers: [], minutes: 90, flightNumbers: ['LA 3301'], totalCents: total, perPersonCents: 61234, baggage: ['1 bagagem de mão incluída']},
        {kind: 'other', airline: 'GOL', from: 'SDU', fromName: 'Santos Dumont', departure: json.start + ' 13:00', to: 'FLN', toName: 'Hercílio Luz', arrival: json.start + ' 16:05', stops: 1, layovers: ['CGH'], minutes: 185, flightNumbers: ['G3 1010', 'G3 1222'], totalCents: 72000 * adults, perPersonCents: 72000, baggage: []}
      ]});
  }
  if (url.pathname === '/api/hoteis') {
    const nights = Math.round((Date.parse(json.end) - Date.parse(json.start)) / 86400000), observed = new Date().toISOString();
    if (json.token) return send(res, 200, {source: 'Google Hotéis', nights, observed, vendors: [{source: 'Booking.com', totalCents: 145000, beforeTaxesCents: 130000}, {source: 'Site oficial', official: true, totalCents: 139000}]});
    return send(res, 200, {source: 'Google Hotéis', nights, people: json.people, observed, offers: [
      {name: 'Hotel Exemplo Centro', type: 'Hotel', stars: 4, rating: 4.5, reviews: 1234, totalCents: 150000, beforeTaxesCents: 135000, perNightCents: 50000, token: 'tok1', amenities: ['Wi-Fi', 'Café da manhã']},
      {name: 'Pousada Exemplo', type: 'Pousada', rating: 4.1, totalCents: 90000, perNightCents: 30000, estimated: true, token: '', amenities: []}]});
  }
  if (url.pathname.startsWith('/api/')) return send(res, 404, {error: 'Função indisponível no teste local.'});
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try { const data = await readFile(file); res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream'}); res.end(data); }
  catch { res.writeHead(404); res.end(); }
});
server.listen(port, () => console.log('mock pronto na porta ' + port));
