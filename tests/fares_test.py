"""Teste da busca de passagens (tela) com resposta simulada do Google Voos."""
from playwright.sync_api import sync_playwright, expect
import json, urllib.request
BASE='http://localhost:8790'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':1366,'height':900}).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    reqs=[]; pg.on('request',lambda r: reqs.append(r.post_data) if r.url.endswith('/api/voos') else None)
    pg.goto(BASE); pg.evaluate("localStorage.clear()"); pg.reload()
    pg.fill('#query','Florianópolis'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn'); pg.click('#tab-reservas')
    pg.click('summary:has-text("Datas, viajantes e origem")')
    pg.fill('.trip-settings [name=start]','2027-01-20'); pg.fill('.trip-settings [name=end]','2027-01-23'); pg.fill('.trip-settings [name=people]','2')
    pg.click('.trip-settings button')
    form=pg.locator('.fare-search')
    expect(form.locator('[name=origin]')).to_have_value('RIO · Rio de Janeiro · Todos os aeroportos')
    expect(form.locator('[name=adults]')).to_have_value('2')
    print('destino sugerido:', form.locator('[name=arrival]').input_value())
    form.locator('.btn').click()
    expect(form.locator('.fare')).to_have_count(2)
    sent=json.loads(reqs[-1]); print('pedido enviado:', sent)
    assert sent['from']=='GIG,SDU' and sent['adults']==2 and sent['end']=='2027-01-23'
    first=form.locator('.fare').first
    expect(first).to_contain_text('R$ 612,34 por pessoa'); expect(first).to_contain_text('Total para 2 pessoas: R$ 1.224,68')
    expect(first).to_contain_text('Bagagem: 1 bagagem de mão'); expect(form.locator('.fare').nth(1)).to_contain_text('Bagagem não incluída')
    expect(first).to_contain_text('Fonte: Google Voos')
    first.locator('button').click(); expect(first.locator('button')).to_have_text('Cotação guardada')
    expect(pg.locator('#offers .offer')).to_have_count(1); expect(pg.locator('#offers')).to_contain_text('R$ 1.224,68')
    pg.click('#offers [data-choice="0"]'); expect(pg.locator('#quote-total')).to_contain_text('R$ 1.224,68')
    # Hotéis: lista, vendedores e orçamento planejado
    pg.click('.hotel-search .btn'); expect(pg.locator('.hotel')).to_have_count(2)
    h=pg.locator('.hotel').first
    expect(h).to_contain_text('R$ 1.500,00 pela estadia'); expect(h).to_contain_text('R$ 500,00 por noite · 3 noites'); expect(h).to_contain_text('Sem impostos e taxas: R$ 1.350,00')
    expect(pg.locator('.hotel').nth(1)).to_contain_text('Total estimado')
    h.locator('.vendors').click(); expect(h.locator('.vendor')).to_have_count(2)
    h.locator('.vendor button').nth(1).click()
    expect(pg.locator('#offers .offer')).to_have_count(2)
    pg.click('#offers [data-choice="1"]')
    expect(pg.locator('#quote-total')).to_contain_text('Planejado (cotações escolhidas): R$ 2.614,68')
    # Retirar a passagem do orçamento recalcula o total
    pg.click('#offers [data-choice="0"]'); expect(pg.locator('#quote-total')).to_contain_text('Planejado (cotações escolhidas): R$ 1.390,00')
    print('hotéis e orçamento OK')
    # Tóquio: grupo Haneda + Narita
    pg.click('#explore'); pg.fill('#query','Tóquio'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn'); pg.click('#tab-reservas')
    print('destino Tóquio:', pg.locator('.fare-search [name=arrival]').input_value())
    pg.locator('.fare-search [name=origin]').fill('Tóquio'); pg.wait_for_timeout(300)
    opts=pg.eval_on_selector_all('#fare-airports option','els=>els.map(e=>e.value).slice(0,4)'); print('sugestões "Tóquio":', opts)
    pg.screenshot(path='/tmp/tex-shots/passagens.png', full_page=False)
    print('erros JS:', errs)
    b.close()
