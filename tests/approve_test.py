"""Aprovar roteiro: localiza paradas (Nominatim simulado), calcula percursos (OSRM simulado), mapa, links e aviso de alteração."""
import json
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
PLACES={'Museo Botero':[4.6016,-74.0727],'Plaza de Bolívar':[4.5981,-74.0760],'Monserrate':[4.6056,-74.0565]}
def nominatim(route):
    from urllib.parse import urlparse,parse_qs
    q=parse_qs(urlparse(route.request.url).query)['q'][0]
    hits=[{'display_name':q+', Bogotá, Colômbia','lat':str(PLACES[q][0]),'lon':str(PLACES[q][1])},{'display_name':q+' (outro), Bogotá','lat':str(PLACES[q][0]+0.01),'lon':str(PLACES[q][1])}] if q in PLACES else []
    route.fulfill(status=200,content_type='application/json',body=json.dumps(hits))
def osrm(route):
    path=route.request.url.split('/driving/')[1].split('?')[0];a,b=[list(map(float,x.split(','))) for x in path.split(';')]
    mid=[(a[0]+b[0])/2+0.001,(a[1]+b[1])/2]
    route.fulfill(status=200,content_type='application/json',body=json.dumps({'code':'Ok','routes':[{'distance':1450,'duration':1200,'geometry':{'type':'LineString','coordinates':[a,mid,b]}}]}))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':1280,'height':900}).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://nominatim.openstreetmap.org/**',nominatim); pg.route('https://routing.openstreetmap.de/**',osrm)
    pg.route('https://tile.openstreetmap.org/**',lambda r:r.fulfill(status=200,content_type='image/png',body=open('/tmp/tile.png','rb').read()))
    pg.goto(BASE); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.fill('#query','Bogotá'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
    for s in ['Museo Botero','Plaza de Bolívar','Monserrate','Lugar Inexistente']:
        pg.fill('#add [name=place]',s); pg.click('#add button')
    pg.click('#approve .approve-btn')
    expect(pg.locator('#approve .day-card')).to_have_count(1,timeout=20000)
    card=pg.locator('#approve .day-card')
    expect(card).to_contain_text('4 paradas'); expect(card).to_contain_text('2,9 km')
    expect(pg.locator('#approve .approve-status')).to_contain_text('Não encontradas: Lugar Inexistente')
    g=pg.locator('#approve a:has-text("Google Maps")').get_attribute('href'); print('Google Maps:',g[:140])
    assert 'origin=4.601600,-74.072700' in g and 'travelmode=walking' in g
    assert pg.locator('#approve .stop-pin').count()==3
    pg.locator('#approve').screenshot(path='/tmp/tex-shots/aprovar.png')
    pg.locator('#approve .approve-status button[data-stop="Monserrate"]').click()
    expect(pg.locator('.choose-place')).to_contain_text('é este aqui?')
    pg.reload(); pg.click('#saved'); pg.click('#panel .card >> nth=0')
    expect(pg.locator('#approve')).to_contain_text('Roteiro aprovado em')
    pg.fill('#add [name=place]','Usaquén'); pg.click('#add button')
    expect(pg.locator('#approve .approve-warn').first).to_contain_text('O roteiro mudou depois da aprovação')
    expect(pg.locator('#offline-status')).to_contain_text('de 4 trechos')
    print('erros JS:',errs)
    b.close()
