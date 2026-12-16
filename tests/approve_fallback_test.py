"""Aprovar roteiro sem Nominatim/Photon: as paradas são localizadas pela Wikipédia (só perto do destino)."""
import json
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
def wiki(route):
    q=parse_qs(urlparse(route.request.url).query).get('gsrsearch',[''])[0]
    pages={}
    if q.startswith('Museo Botero'):pages={'1':{'title':'Museo Botero','index':1,'coordinates':[{'lat':4.5967,'lon':-74.0730}]},'2':{'title':'Botero (Paris)','index':2,'coordinates':[{'lat':48.85,'lon':2.35}]}}
    if q.startswith('Paris Botero'):pages={'1':{'title':'Botero (Paris)','index':1,'coordinates':[{'lat':48.85,'lon':2.35}]}}
    route.fulfill(status=200,content_type='application/json',body=json.dumps({'query':{'pages':pages}} if pages else {}))
def osrm(route):
    path=route.request.url.split('/driving/')[1].split('?')[0];a,b=[list(map(float,x.split(','))) for x in path.split(';')]
    route.fulfill(status=200,content_type='application/json',body=json.dumps({'code':'Ok','routes':[{'distance':900,'duration':700,'geometry':{'type':'LineString','coordinates':[a,b]}}]}))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':1280,'height':900}).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://nominatim.openstreetmap.org/**',lambda r:r.fulfill(status=629,body='blocked'))
    pg.route('https://photon.komoot.io/**',lambda r:r.abort())
    pg.route('https://*.wikipedia.org/**',wiki); pg.route('https://routing.openstreetmap.de/**',osrm)
    pg.route('https://tile.openstreetmap.org/**',lambda r:r.fulfill(status=200,content_type='image/png',body=open('/tmp/tile.png','rb').read()))
    pg.goto(BASE); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.fill('#query','Bogotá'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
    for s in ['Museo Botero','Paris Botero']:
        pg.fill('#add [name=place]',s); pg.click('#add button')
    pg.click('#approve .approve-btn')
    expect(pg.locator('#approve .day-card')).to_have_count(1,timeout=20000)
    expect(pg.locator('#approve .approve-status')).to_contain_text('Não encontradas: Paris Botero')
    assert pg.locator('#approve .stop-pin').count()==1
    print('OK fallback Wikipédia; erros JS:',errs)
    b.close()
