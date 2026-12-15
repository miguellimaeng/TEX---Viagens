"""Trecho de ônibus: instruções de linha, sentido, embarque e descida (resposta do Transitous simulada)."""
import json
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
PLAN={"itineraries":[{"duration":2700,"transfers":0,"legs":[
 {"mode":"WALK","duration":300,"distance":295,"from":{"name":"START","tz":"America/Sao_Paulo"},"to":{"name":"BRS 1,2: Sete de Setembro"},"startTime":"2027-01-20T13:02:00Z","endTime":"2027-01-20T13:07:00Z"},
 {"mode":"BUS","duration":1800,"from":{"name":"BRS 1,2: Sete de Setembro","tz":"America/Sao_Paulo"},"to":{"name":"BRS 1,3,I: Hilário de Gouveia"},"startTime":"2027-01-20T13:07:00Z","endTime":"2027-01-20T13:37:00Z",
  "routeShortName":"100","routeLongName":"General Osório - Central","headsign":"Metrô General Osório","agencyName":"Intersul","intermediateStops":[{},{},{}]},
 {"mode":"WALK","duration":600,"distance":591,"from":{"name":"BRS 1,3,I: Hilário de Gouveia","tz":"America/Sao_Paulo"},"to":{"name":"END"},"startTime":"2027-01-20T13:37:00Z","endTime":"2027-01-20T13:47:00Z"}]}]}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':1280,'height':900}); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    ctx.route('https://api.transitous.org/**', lambda r: r.fulfill(status=200, content_type='application/json', headers={'Access-Control-Allow-Origin':'*'}, body=json.dumps(PLAN)))
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.fill('#query','Rio de Janeiro'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
    pg.click('[data-action="suggest"]')
    pg.click('#planning [data-leg="0"]'); pg.click('#leg-view [data-mode="bus"]')
    plan=pg.locator('.transit-plan'); expect(plan.locator('details')).to_have_count(1)
    steps=plan.locator('li').all_inner_texts(); print('\n'.join(steps))
    assert 'ônibus 100' in steps[1] and 'sentido Metrô General Osório' in steps[1] and 'desça em BRS 1,3,I: Hilário de Gouveia às 10:37' in steps[1]
    plan.locator('button').click(); expect(plan.locator('button')).to_have_text('Salva no guia offline')
    guide=pg.evaluate("offlineGuide(current,new Date().toISOString())"); assert 'ônibus 100' in guide
    print('guia offline contém o itinerário; erros JS:', errs)
    b.close()
