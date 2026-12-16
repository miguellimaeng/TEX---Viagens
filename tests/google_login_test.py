"""Teste do botão "Entrar com Google" contra o servidor simulado.
Uso: python3 tests/google_login_test.py [url]   (padrão http://localhost:8790)"""
import sys, urllib.request
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8790'
def ctl(path): urllib.request.urlopen(BASE + path).read()

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errors = []
    def page_new():
        ctx = browser.new_context(viewport={'width': 390, 'height': 844})
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); return pg

    # 1. Google desligado no Supabase: o botão não aparece.
    ctl('/__test/google?on=0'); ctl('/__test/google-cancel?on=0')
    a = page_new(); a.goto(BASE + '/')
    expect(a.locator('#login')).to_be_visible()
    a.wait_for_timeout(800)
    assert not a.locator('.google-btn').is_visible(), 'botão apareceu com Google desligado'

    # 2. Google ligado: o botão aparece, entra e abre "Minhas viagens".
    ctl('/__test/google?on=1')
    b = page_new(); b.goto(BASE + '/')
    expect(b.locator('.google-btn')).to_be_visible()
    b.click('.google-btn')
    b.wait_for_function("() => typeof accountUser!=='undefined' && accountUser && accountUser.email==='ana@teste.dev'", timeout=10000)
    expect(b.locator('#login')).to_have_count(0)
    assert 'access_token' not in b.url, 'token ficou no endereço: ' + b.url
    expect(b.locator('h1', has_text='Minhas viagens')).to_be_visible()
    expect(b.locator('.account-chip')).to_be_visible()
    b.screenshot(path='/tmp/tex-shots/google-in.png')
    # Recarregar mantém a sessão.
    b.reload(); b.wait_for_function("() => accountUser && accountUser.id==='u-ana'", timeout=8000)

    # 3. Pessoa cancela no Google: volta para o login com aviso.
    ctl('/__test/google-cancel?on=1')
    c = page_new(); c.goto(BASE + '/')
    expect(c.locator('.google-btn')).to_be_visible(); c.click('.google-btn')
    expect(c.locator('.login-error')).to_have_text('Entrada com Google cancelada.')
    assert '#error' not in c.url
    c.screenshot(path='/tmp/tex-shots/google-cancel.png')
    ctl('/__test/google-cancel?on=0'); ctl('/__test/google?on=0')

    assert not errors, errors
    print('OK Google login')
    browser.close()
