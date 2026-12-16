"""Modo offline: instala o service worker, corta a internet e recarrega."""
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True); pg=ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.goto(BASE); pg.wait_for_function("navigator.serviceWorker && navigator.serviceWorker.controller!==null || (location.reload(),false)", timeout=15000) if False else None
    pg.evaluate("navigator.serviceWorker.ready"); pg.reload(); pg.wait_for_function("navigator.serviceWorker.controller!==null",timeout=15000)
    pg.fill('#query','Lisboa'); pg.click('#results .card >> nth=0'); pg.click('#newtrip .btn')
    pg.fill('#add [name=place]','Praça do Comércio'); pg.click('#add button'); pg.fill('#add [name=place]','Rossio'); pg.click('#add button')
    expect(pg.locator('#offline-status')).to_contain_text('App guardado neste aparelho')
    expect(pg.locator('#offline-status')).to_contain_text('0 de 1 trechos')
    print('manifesto:', pg.evaluate("fetch('manifest.webmanifest').then(r=>r.json()).then(j=>j.name)"))
    ctx.set_offline(True); pg.reload()
    expect(pg.locator('#panel h1')).to_be_visible(); pg.click('#saved'); expect(pg.locator('#panel .card')).to_have_count(1)
    print('offline: app abriu e mostrou', pg.locator('#panel .card').count(), 'viagem')
    pg.screenshot(path='/tmp/tex-shots/offline.png')
    print('erros JS:', errs)
    b.close()
