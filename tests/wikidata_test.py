"""Lugares: passeios famosos do Wikidata aparecem primeiro (pela fama), sem duplicar com a Wikipédia; sem Wikidata, a lista continua."""
import json
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
def b(label,lat,lon,links,desc,pt=None):
    r={'item':{'value':'http://www.wikidata.org/entity/Q'+str(links)},'label':{'value':label},'coord':{'value':'Point(%s %s)'%(lon,lat)},'links':{'value':str(links)},'desc':{'value':desc}}
    if pt: r['pt']={'value':pt}
    return r
WD={'results':{'bindings':[b('Torre de Tóquio',35.6586,139.7454,69,'torre de comunicação','https://pt.wikipedia.org/wiki/Torre_de_T%C3%B3quio'),b('Senso-ji',35.7148,139.7967,60,'templo budista'),b('Santuário Meiji',35.6764,139.6993,55,'santuário xintoísta'),b('Shinjuku',35.69,139.70,81,'região especial da Metrópole de Tóquio no Japão')]}}
GEO={'query':{'pages':{'1':{'title':'Meiji Jingu','coordinates':[{'lat':35.6765,'lon':139.6995,'dist':1600,'type':'landmark'}],'description':'santuário'},'2':{'title':'Museu Local','coordinates':[{'lat':35.69,'lon':139.692,'dist':300,'type':'landmark'}],'description':'museu'}}}}
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for withWD in (True,False):
        pg=br.new_context(viewport={'width':1280,'height':900}).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.route('https://tile.openstreetmap.org/**',lambda r:r.fulfill(status=200,content_type='image/png',body=open('/tmp/tile.png','rb').read()))
        pg.route('https://*.wikipedia.org/**',lambda r:r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(GEO if 'pt.wikipedia' in r.request.url else {})))
        pg.route('https://query.wikidata.org/**',(lambda r:r.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps(WD))) if withWD else (lambda r:r.abort()))
        pg.goto(BASE); pg.evaluate('localStorage.clear()'); pg.reload()
        pg.fill('#query','Tokyo'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
        pg.click('#destination-tools summary:has-text("Lugares")'); pg.click('#destination-tools .find-wiki')
        rows=pg.locator('#destination-tools .wiki-row'); rows.first.wait_for(timeout=15000)
        names=[t.split('\n')[0] for t in rows.all_inner_texts()]
        print('com Wikidata' if withWD else 'sem Wikidata',names)
        if withWD:
            assert names[:3]==['Torre de Tóquio','Senso-ji','Santuário Meiji'],names
            assert 'Shinjuku' not in names and 'Meiji Jingu' not in names and 'Museu Local' in names
        else:
            assert 'Meiji Jingu' in names and 'Museu Local' in names
        assert not errs,errs
    print('OK Wikidata'); br.close()
