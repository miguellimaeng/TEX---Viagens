"""Excluir viagem: some neste aparelho e, com login, também no outro após sincronizar."""
import sys
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
def login(page,email,pw):
    page.fill('#login [name=email]',email); page.fill('#login [name=password]',pw); page.click('#login .login-submit')
def synced(page):
    page.wait_for_function("() => syncState.status==='ok' && !syncTimer && !syncRunning",timeout=10000)
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); errs=[]
    def dev():
        c=br.new_context(viewport={'width':1280,'height':850}); pg=c.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:d.accept()); return pg
    a=dev(); a.goto(BASE); login(a,'bruno@teste.dev','senha-bruno-456'); a.wait_for_function("() => typeof accountUser!=='undefined' && accountUser"); synced(a)
    for city,title in [('Tokyo','Apagar depois'),('Lisbon','Fica')]:
        a.click('#home') if a.locator('#home').count() else None
        a.fill('#query',city); a.click('#results .card >> nth=0'); a.fill('#newtrip [name=title]',title) if a.locator('#newtrip [name=title]').count() else None; a.click('#newtrip .btn')
        a.fill('#add [name=place]','Parada '+city); a.click('#add button')
    synced(a)
    b=dev(); b.goto(BASE); login(b,'bruno@teste.dev','senha-bruno-456'); b.wait_for_function("() => typeof accountUser!=='undefined' && accountUser"); synced(b)
    b.click('#saved'); expect(b.locator('#panel .card')).to_have_count(2)
    b.locator('#panel .card', has_text='Apagar depois').click()
    b.click('#panel .delete-trip'); expect(b.locator('#panel h1')).to_have_text('Minhas viagens')
    expect(b.locator('#panel .card')).to_have_count(1); synced(b)
    a.reload(); a.wait_for_selector('#query'); synced(a); a.click('#saved')
    expect(a.locator('#panel .card')).to_have_count(1); expect(a.locator('#panel')).not_to_contain_text('Apagar depois')
    b.reload(); b.wait_for_selector('#query'); b.click('#saved'); expect(b.locator('#panel .card')).to_have_count(1)
    print('OK exclusão sincronizada; erros JS:',errs); br.close()
