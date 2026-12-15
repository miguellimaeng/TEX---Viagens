"""Testes de login e sincronização do TEX Viagens contra o servidor simulado.
Uso: python3 tests/login_test.py [url]   (padrão http://localhost:8790)"""
import json, sys, time, urllib.request
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8790'
SHOTS = '/tmp/tex-shots'
results = []

def ctl(path):
    return json.loads(urllib.request.urlopen(BASE + path).read() or 'null')

def check(name, fn):
    try:
        fn(); results.append((name, 'OK', ''))
    except Exception as e:
        results.append((name, 'FALHOU', str(e).splitlines()[0][:200]))

def login(page, email, password, remember=True):
    page.fill('#login [name=email]', email)
    page.fill('#login [name=password]', password)
    box = page.locator('#login [name=remember]')
    if box.is_checked() != remember: box.click()
    page.click('#login .login-submit')

def wait_synced(page):
    page.wait_for_function("() => typeof syncState!=='undefined' && syncState.status==='ok' && !syncTimer && !syncRunning", timeout=10000)

import os; os.makedirs(SHOTS, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    errors = []
    def new_device(**kw):
        ctx = browser.new_context(**kw)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        return ctx, page

    # Aparelho 1: computador. Viagem antiga salva antes do login.
    pc, a = new_device(viewport={'width': 1280, 'height': 800})
    a.goto(BASE)
    a.evaluate("""localStorage.setItem('tex-viagens.v1', JSON.stringify([{id:'antiga1',city:'rio',title:'Viagem antiga ao Rio',stops:['Praça Mauá'],goal:0,funds:0}]))""")
    a.reload()

    check('Tela de login aparece primeiro e esconde o app', lambda: (
        expect(a.locator('#login h1')).to_have_text('Boas-vindas de volta'),
        expect(a.locator('header')).to_be_hidden()))
    a.screenshot(path=SHOTS + '/1-login-desktop.png')

    def wrong_password():
        login(a, 'ana@teste.dev', 'errada')
        expect(a.locator('.login-error')).to_have_text('E-mail ou senha incorretos. Confira e tente novamente.')
        expect(a.locator('#login [name=password]')).to_have_value('')
    check('Senha incorreta mostra mensagem clara', wrong_password)
    a.screenshot(path=SHOTS + '/2-senha-incorreta.png')

    def no_connection():
        ctl('/__test/offline?on=1')
        login(a, 'ana@teste.dev', 'senha-ana-123')
        expect(a.locator('.login-error')).to_contain_text('Sem conexão com o servidor')
        ctl('/__test/offline?on=0')
    check('Falha de conexão mostra mensagem clara', no_connection)

    def login_ok():
        login(a, 'ana@teste.dev', 'senha-ana-123', remember=True)
        expect(a.locator('#panel h1')).to_have_text('Minhas viagens')
        expect(a.locator('#login')).to_have_count(0)
        expect(a.locator('.account-chip')).to_be_visible()
    check('Login correto leva direto a Minhas viagens', login_ok)

    def legacy_import():
        expect(a.locator('.legacy-import')).to_contain_text('Viagem antiga ao Rio')
        a.click('.import-legacy')
        expect(a.locator('#panel .card')).to_contain_text(['Viagem antiga ao Rio'])
        wait_synced(a)
        rows = ctl('/__test/rows')
        assert any(r['id'] == 'antiga1' and r['owner_id'] == 'u-ana' for r in rows), rows
    check('Viagens antigas do aparelho são trazidas para a conta', legacy_import)

    def create_trip():
        a.fill('#query', 'Tokyo')
        a.click('#results .card >> nth=0')
        expect(a.locator('#panel h1')).to_have_text('Tóquio')
        a.click('#newtrip .btn')
        a.fill('#add [name=place]', 'Templo Senso-ji'); a.click('#add button')
        a.fill('#add [name=place]', 'Shibuya'); a.click('#add button')
        wait_synced(a)
        rows = [r for r in ctl('/__test/rows') if r['owner_id'] == 'u-ana' and r['trip']['title'] == 'Viagem a Tóquio']
        assert rows and rows[0]['trip']['stops'] == ['Templo Senso-ji', 'Shibuya'], rows
        assert rows[0]['trip']['geo'][5] == 'Asia/Tokyo'
        expect(a.locator('.sync-state').first).to_contain_text('Sincronizado com sua conta')
    check('Viagem nova sincroniza sozinha com coordenadas e fuso', create_trip)
    a.screenshot(path=SHOTS + '/3-editor-sincronizado.png', full_page=False)

    def reload_keeps():
        a.reload()
        expect(a.locator('#login')).to_have_count(0)
        expect(a.locator('#panel .card')).to_have_count(2)
    check('Recarregar a página mantém a sessão lembrada', reload_keeps)

    # Aparelho 2: celular, mesma conta
    phone, b = new_device(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    b.goto(BASE)
    b.screenshot(path=SHOTS + '/4-login-celular.png')
    def other_device():
        login(b, 'ana@teste.dev', 'senha-ana-123')
        expect(b.locator('#panel .card')).to_have_count(2)
        b.click('#panel .card:has-text("Viagem a Tóquio")')
        expect(b.locator('#stops .line')).to_have_count(2)
        b.fill('#add [name=place]', 'Torre de Tóquio'); b.click('#add button')
        wait_synced(b)
    check('Outro aparelho abre a viagem e edita', other_device)

    def back_to_first():
        a.reload()
        a.click('#panel .card:has-text("Viagem a Tóquio")')
        expect(a.locator('#stops .line')).to_have_count(3)
        rows = [r for r in ctl('/__test/rows') if r['trip']['title'] == 'Viagem a Tóquio']
        assert len(rows) == 1, 'viagem duplicada'
    check('Computador reabre com a edição do celular, sem duplicar', back_to_first)

    def conflict():
        # Os dois aparelhos editam a mesma viagem; vale a alteração mais recente, sem perder a viagem.
        b.reload(); b.click('#panel .card:has-text("Viagem a Tóquio")')
        a.fill('#add [name=place]', 'Akihabara'); a.click('#add button'); wait_synced(a)
        b.fill('#add [name=place]', 'Ueno'); b.click('#add button'); wait_synced(b)
        rows = [r for r in ctl('/__test/rows') if r['trip']['title'] == 'Viagem a Tóquio']
        assert len(rows) == 1 and rows[0]['trip']['stops'][-1] == 'Ueno', rows
    check('Edição simultânea mantém uma única viagem (última alteração vale)', conflict)

    def refresh_token():
        ctl('/__test/expire')  # só os tokens de acesso
        a.fill('#add [name=place]', 'Ginza'); a.click('#add button')
        wait_synced(a)
        expect(a.locator('#login')).to_have_count(0)
    check('Token vencido é renovado sem pedir login', refresh_token)

    def logout_switch():
        a.once('dialog', lambda d: d.accept())
        a.click('.account-chip')
        expect(a.locator('#login h1')).to_be_visible()
        expect(a.locator('#login [name=email]')).to_have_value('ana@teste.dev')
        login(a, 'bruno@teste.dev', 'senha-bruno-456')
        expect(a.locator('#panel h1')).to_have_text('Minhas viagens')
        expect(a.locator('#panel .card')).to_have_count(0)
        wait_synced(a)
        stored = a.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('tex-viagens.v1:'))")
        assert set(stored) == {'tex-viagens.v1:u-ana', 'tex-viagens.v1:u-bruno'} or 'tex-viagens.v1:u-ana' in stored, stored
        assert a.evaluate("trips.length") == 0
    check('Sair e entrar com outra conta: Bruno não vê as viagens da Ana', logout_switch)

    def not_remembered():
        a.once('dialog', lambda d: d.accept()); a.click('.account-chip')
        login(a, 'bruno@teste.dev', 'senha-bruno-456', remember=False)
        expect(a.locator('#panel h1')).to_have_text('Minhas viagens')
        fresh = pc.new_page(); fresh.goto(BASE)
        expect(fresh.locator('#login')).to_be_visible()
        fresh.close()
    check('Sem "Lembrar", outra aba/aparelho pede login de novo', not_remembered)

    def expired():
        ctl('/__test/expire?refresh=1')
        a.evaluate("localStorage.setItem('x','1')")
        a.evaluate("syncAll({pull:true})")
        expect(a.locator('#login .login-error')).to_contain_text('Sua sessão expirou')
    check('Sessão expirada volta ao login com aviso', expired)
    a.screenshot(path=SHOTS + '/5-sessao-expirada.png')

    check('Sem erros de JavaScript na página', lambda: (_ for _ in ()).throw(AssertionError('; '.join(errors[:3]))) if errors else None)
    browser.close()

for name, status, info in results:
    print(f'{status:7} {name}' + (f' — {info}' if info else ''))
print(f"\n{sum(1 for r in results if r[1]=='OK')}/{len(results)} passaram")
