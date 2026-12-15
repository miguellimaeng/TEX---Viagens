"""Sugestões de lugares (Wikipédia simulada) para um destino mundial: Tóquio."""
import json
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
WIKI={"query":{"pages":{"1":{"title":"Templo Senso-ji","index":1,"description":"templo budista em Asakusa","coordinates":[{"lat":35.7148,"lon":139.7967}]},"2":{"title":"Torre de Tóquio","index":2,"coordinates":[{"lat":35.6586,"lon":139.7454}]},"3":{"title":"Rua Exemplo","index":3,"coordinates":[{"lat":35.6,"lon":139.7}]}}}}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    ctx.route('https://pt.wikipedia.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body=json.dumps(WIKI)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.fill('#query','Tóquio'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
    pg.click('.wiki-ideas summary'); pg.click('.find-wiki')
    expect(pg.locator('.wiki-row')).to_have_count(2)
    pg.locator('.wiki-row button').first.click()
    expect(pg.locator('#stops .line')).to_have_count(1)
    loc=pg.evaluate("current.stopLocations['place:Templo Senso-ji']"); print('parada com coordenadas:', loc)
    assert loc==[35.7148,139.7967]
    print('erros JS:', errs); b.close()
