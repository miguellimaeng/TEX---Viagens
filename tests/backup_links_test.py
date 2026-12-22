"""Backup em arquivo (baixar, restaurar, recusar arquivo inválido) e links diretos quando a busca responde 401."""
import json
from urllib.parse import unquote
from playwright.sync_api import sync_playwright, expect
BASE='http://localhost:8790'
deny=lambda r:r.fulfill(status=401,content_type='application/json',body=json.dumps({'error':'Entre na sua conta para buscar passagens.'}))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); errs=[]
    def dev(**k):
        pg=b.new_context(viewport={'width':1280,'height':900},accept_downloads=True,service_workers='block',**k).new_page()
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('dialog',lambda d:(msgs.append(d.message),d.accept())); pg.goto(BASE); return pg
    msgs=[]
    a=dev(); a.route('**/api/voos',deny); a.route('**/api/hoteis',deny)
    a.click('#saved'); expect(a.locator('.backup-save')).to_be_disabled()
    a.click('#explore'); a.fill('#query','Florianópolis'); a.click('#results .card >> nth=0'); a.click('#newtrip .btn')
    a.fill('#add [name=place]','Mercado Público'); a.click('#add button')
    a.click('#tab-reservas'); a.fill('.fare-search [name=outbound]','2027-03-10'); a.fill('.fare-search [name=inbound]','2027-03-14'); a.fill('.fare-search [name=adults]','2'); a.click('.fare-search .btn')
    expect(a.locator('.fare-search .source-note')).to_contain_text('pausados enquanto o login está desligado')
    legs=[unquote(x.get_attribute('href')) for x in a.locator('.fare-search .outside').all()]; print(legs)
    assert len(legs)==2 and 'Flights to FLN from GIG on 2027-03-10 oneway' in legs[0] and 'Flights to GIG from FLN on 2027-03-14 oneway' in legs[1]
    a.click('.hotel-search > .btn'); expect(a.locator('.hotel-search .outside')).to_have_count(2)
    href=a.locator('.hotel-search .outside').first.get_attribute('href'); assert 'checkin=2027-03-10&checkout=2027-03-14&group_adults=2' in href, href
    a.locator('#passagens').screenshot(path='/tmp/tex-shots/links.png')
    a.click('#saved'); expect(a.locator('#trip-count')).to_have_text('1 viagem neste aparelho')
    with a.expect_download() as d: a.click('.backup-save')
    path='/tmp/tex-shots/backup.json'; d.value.save_as(path); data=json.load(open(path)); assert data['trips'][0]['stops']==['Mercado Público']
    a.screenshot(path='/tmp/tex-shots/backup.png')
    # outro aparelho, tela de celular
    c=dev(is_mobile=False); c.set_viewport_size({'width':390,'height':844}); c.click('#saved'); c.set_input_files('#backup input',path)
    expect(c.locator('.backup-status')).to_have_text('Backup restaurado: 1 viagem adicionada.'); expect(c.locator('#panel .card')).to_have_count(1)
    assert c.evaluate('document.documentElement.scrollWidth<=innerWidth'); c.screenshot(path='/tmp/tex-shots/backup-celular.png',full_page=True)
    c.set_input_files('#backup input',path); expect(c.locator('.backup-status')).to_contain_text('1 já em dia'); expect(c.locator('#panel .card')).to_have_count(1)
    c.reload(); c.click('#saved'); expect(c.locator('#panel .card')).to_have_count(1)
    # viagem mais nova neste aparelho não é sobrescrita; arquivos ruins não alteram nada
    bad=dict(data); bad['trips']=[dict(data['trips'][0],id='x" onclick="alert(1)'),dict(data['trips'][0],id='ok1',stops='x')]; json.dump(bad,open('/tmp/bad.json','w')); open('/tmp/nada.json','w').write('oi')
    c.set_input_files('#backup input','/tmp/bad.json'); expect(c.locator('.backup-status')).to_contain_text('2 ignorada'); expect(c.locator('#panel .card')).to_have_count(1)
    c.set_input_files('#backup input','/tmp/nada.json'); expect(c.locator('.backup-status')).to_contain_text('não é um backup')
    c.click('#panel .card >> nth=0'); c.click('.delete-trip'); assert 'não pode ser recuperada sem um backup' in msgs[-1], msgs
    c.set_input_files('#backup input',path); expect(c.locator('#panel .card')).to_have_count(1)
    assert not errs, errs; print('OK backup e links; erros JS:',errs); b.close()
