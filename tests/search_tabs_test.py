"""Busca de destinos (base guardada + internet simulada) e abas da viagem."""
import json,sys
from urllib.parse import urlparse,parse_qs
from playwright.sync_api import sync_playwright,expect
ok=True
def check(name,cond):
    global ok; ok=ok and bool(cond); print(('ok   ' if cond else 'FALHA'),name)
def row(id,name,code,cc,a1,a2,lat=-13.6,lon=-38.9,tz='America/Bahia'):
    return dict(id=id,name=name,feature_code=code,country_code=cc,admin1=a1,admin2=a2,latitude=lat,longitude=lon,timezone=tz)
API={'boipeba':[row(990001,'Boipeba','PPL','BR','Bahia','Cairu'),row(990002,'Aeroporto de Boipeba','AIRP','BR','Bahia','Cairu')],
     'bonito':[row(3405172,'Bonito','PPL','BR','Pernambuco','Bonito'),row(3469294,'Bonito','PPL','BR','Mato Grosso do Sul','Bonito')]}
mode={'fail':False}; asked=[]
def geo(route):
    if mode['fail']: return route.abort()
    q=parse_qs(urlparse(route.request.url).query)['name'][0]; asked.append(q)
    route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps({'results':API[q.lower()]} if q.lower() in API else {}))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844},service_workers='block'); errors=[]
    pg=c.new_page(); pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.route('https://geocoding-api.open-meteo.com/**',geo); pg.route('https://tile.openstreetmap.org/**',lambda r:r.fulfill(path='/tmp/tile.png'))
    pg.goto('http://localhost:8790')
    first=lambda: pg.locator('#results .card strong').first.inner_text().split('\n')[0]
    texts=lambda: pg.locator('#results .card strong').all_inner_texts()
    for q,want in [('Porto de Galinhas','Porto de Galinhas'),('porto galinhas','Porto de Galinhas'),('PORTO DAS GALINHA','Porto de Galinhas'),('jeri','Jericoacoara'),('noronha','Fernando de Noronha'),('praia da pipa','Pipa'),('buzios','Armação dos Búzios'),('morro de sao paulo','Morro de São Paulo'),('Florença','Florença'),('florence','Florença'),('Milão','Milão'),('sao paulo','São Paulo'),('rio','Rio de Janeiro'),('salvador','Salvador'),('gramado','Gramado'),('tokyo','Tóquio'),('nova york','Nova York'),('lisboa','Lisboa'),('lisbon','Lisboa'),('paris','Paris'),('arraial dajuda','Arraial d’Ajuda')]:
        pg.fill('#query',q); check(f'busca “{q}” → {first() if pg.locator("#results .card").count() else "nada"}',pg.locator('#results .card').count() and first()==want)
    pg.fill('#query','Porto de Galinhas'); check('sem repetição e com estado', 'Ipojuca, Pernambuco' in pg.locator('#results .card').first.inner_text())
    box=pg.locator('#results .card').first.bounding_box(); check('no celular o resultado aparece sem rolar',box['y']+box['height']<844)
    pg.fill('#query','ilha de boipeba'); expect(pg.locator('#results .card strong',has_text='Boipeba').first).to_be_visible()
    check('vila só da internet aparece sozinha, sem aeroporto',texts()==['Boipeba']); check('mostra município e estado','Cairu, Bahia' in pg.locator('#results .card').first.inner_text())
    pg.fill('#query','bonito'); pg.wait_for_timeout(700); t=pg.locator('#results .card').all_inner_texts()
    check('cidades de mesmo nome distinguidas pelo estado',any('Mato Grosso do Sul' in x for x in t) and any('Pernambuco' in x for x in t))
    pg.fill('#query','xyzxyz'); expect(pg.locator('#search-status')).to_contain_text('Não encontramos'); check('aviso só quando nada é encontrado',True)
    mode['fail']=True; pg.fill('#query','xyzxyzx'); expect(pg.locator('#search-status')).to_contain_text('Confira a internet'); mode['fail']=False
    pg.click('#search-status button'); expect(pg.locator('#search-status')).to_contain_text('Não encontramos'); check('sem internet avisa e deixa tentar de novo',True)
    n=len(asked); pg.fill('#query',''); pg.locator('#query').press_sequentially('gramado',delay=30); pg.wait_for_timeout(700); check('digitar rápido faz uma consulta só',len(asked)-n==1)
    pg.fill('#query','porto galinhas'); pg.click('#results .card >> nth=0'); pg.click('.back'); check('voltar mantém a busca',first()=='Porto de Galinhas')
    pg.click('#results .card >> nth=0'); check('botão Criar viagem visível sem rolar',pg.locator('#newtrip .btn').bounding_box()['y']<700)
    pg.click('#newtrip .btn'); check('viagem criada','Porto de Galinhas' in pg.locator('#panel h1').inner_text())
    vis=lambda: [x for x in ['roteiro','reservas','gastos','naviagem'] if pg.locator('#pane-'+x).is_visible()]
    check('abre em Roteiro',vis()==['roteiro'])
    for s in ['Piscinas naturais','Praia de Muro Alto']: pg.fill('#add [name=place]',s); pg.click('#add button')
    check('continua em Roteiro ao incluir paradas',vis()==['roteiro'] and pg.locator('#stops .line').count()==2)
    for t,sel in [('reservas','#passagens'),('gastos','#budget'),('naviagem','#travel-mode')]:
        pg.click('#tab-'+t); check('aba '+t,vis()==[t] and pg.locator(sel).is_visible())
        check('  sem rolagem lateral em '+t,pg.evaluate('document.documentElement.scrollWidth<=innerWidth'))
    pg.click('#travel-mode .arrived'); check('chegada registrada sem sair da aba',vis()==['naviagem'])
    pg.click('#travel-mode button:has-text("Ver trecho no mapa")'); check('atalho do trecho abre Roteiro',vis()==['roteiro'] and pg.locator('#leg-view').is_visible())
    pg.click('#tab-naviagem'); pg.click('#travel-mode button:has-text("Registrar gasto")'); check('atalho de gasto abre Gastos',vis()==['gastos'] and pg.locator('#expenses [name=description]').is_visible())
    pg.focus('#tab-gastos'); pg.keyboard.press('ArrowRight'); check('setas do teclado trocam de aba',vis()==['naviagem'])
    pg.click('#trip-dates summary'); pg.fill('.trip-settings [name=start]','2027-01-10'); pg.fill('.trip-settings [name=end]','2027-01-15'); pg.click('.trip-settings .btn')
    check('datas aparecem resumidas','10 de jan' in pg.locator('.dates-now').inner_text())
    pg.reload(); pg.click('#saved'); pg.click('#panel .card >> nth=0'); check('viagem reabre depois de recarregar','Porto de Galinhas' in pg.locator('#panel .region').inner_text() or 'Ipojuca' in pg.locator('#panel .region').inner_text())
    check('sem erros de JavaScript '+str(errors[:2]),not errors); b.close()
sys.exit(0 if ok else 1)
