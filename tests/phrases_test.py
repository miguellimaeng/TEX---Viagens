"""Frases prontas: japonês e árabe aparecem em Tóquio; idioma do país (es) também mostra frases."""
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    pg=b.new_context(viewport={'width':1280,'height':900}).new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.route('https://tile.openstreetmap.org/**',lambda r:r.fulfill(status=200,content_type='image/png',body=open('/tmp/tile.png','rb').read()))
    pg.goto(BASE); pg.evaluate('localStorage.clear()'); pg.reload()
    pg.fill('#query','Tokyo'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
    pg.click('#tab-naviagem'); pg.click('#phrases summary')
    sel=pg.locator('#phrases select.phrase-language')
    assert sel.input_value()=='ja', sel.input_value()
    expect(pg.locator('#phrases .phrase-list')).to_contain_text('駅はどこですか？')
    expect(pg.locator('#phrases .phrase-list article')).to_have_count(6)
    sel.select_option('ar'); expect(pg.locator('#phrases .phrase-list')).to_contain_text('أين المحطة؟')
    assert pg.locator('#phrases .phrase-list h3').first.get_attribute('dir')=='auto'
    labels=pg.locator('#phrases select option').all_inner_texts()
    assert labels.count('Inglês')==1 and labels.count('Espanhol')==1, (labels.count('Inglês'),labels.count('Espanhol'))
    pg.locator('#phrases .phrase-list button[data-save="0"]').click()
    pg.reload(); pg.click('#saved'); pg.click('#panel .card >> nth=0'); pg.click('#tab-naviagem'); pg.click('#phrases summary')
    pg.locator('#phrases select.phrase-language').select_option('ar')
    expect(pg.locator('#phrases .phrase-list button[data-save="0"]')).to_have_text('Retirar do guia')
    print('OK frases ja/ar; erros JS:',errs); b.close()
