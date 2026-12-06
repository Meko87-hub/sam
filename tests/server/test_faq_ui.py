from playwright.sync_api import sync_playwright
import re, subprocess, time, json
MOCK=re.search(r'MOCK = """(.*?)"""',open('scripts/test_voice.py',encoding='utf-8').read(),re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
FAKE=open('scripts/fake_supabase.js',encoding='utf-8').read()
cards=json.loads(subprocess.check_output(['node','-e',"var f=require('./sam/js/faq.js');console.log(JSON.stringify(f.FAQ.map(e=>({id:e.id,q:e.q,ask:e.ask,say:e.say||e.a}))))"]))
srv=subprocess.Popen(['python3','-m','http.server','8767','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c)
    if not c or i=='show': print('ok ' if c else 'BAD',n,i)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844}); ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('http://localhost:8767/index.html'); pg.wait_for_timeout(300)
    pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(200)
    def ask(t):
        pg.fill('#q',t); pg.press('#q','Enter'); pg.wait_for_timeout(120)
        return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();const q=m.querySelector('.q');return [q?q.textContent:'', m.textContent]})()")
    n=0
    for c in cards:
        for a in c['ask']:
            n+=1; got=ask(a)
            ok(f"[{c['id']}] «{a}»", got[0]==c['q'], '-> '+(got[0] or got[1][:70]))
            if got[1].endswith('Сохранить?') or 'В каком районе' in got[1] or 'Когда нужно' in got[1] or 'Что нужно сделать' in got[1]: ask('отмена')
    print('фраз через приложение:',n)
    spoken=pg.evaluate("(window.__spoken||[]).slice(-1)[0]||''"); 
    # нет ответа и уточнение
    got=ask('какая завтра погода'); ok('нет ответа', 'пока нет ответа' in got[1], got[1][:50])
    got=ask('позвони на 8 900 123 45 67 моему брату'); 
    got=ask('отменить отзыв'); sg=pg.locator('#suggest button').all_inner_texts(); ok('переспрашивает при двух подходящих', got[1].startswith('Уточните') and sg==['Как отменить заказ?','Как работают оценки?'], got[1][:40]+str(sg)); pg.screenshot(path='shots/clarify.png')
    pg.wait_for_timeout(600)
    d=json.loads(pg.evaluate("localStorage.getItem('fake.db')") or '{}'); ms=d.get('misses',[])
    ok('журнал: записан вопрос без ответа', any(m['text']=='какая завтра погода' and m['kind']=='none' and m['region']=='tm' for m in ms), str(ms)[:200])
    ok('журнал: без номера человека и без телефона', all('user_id' not in m for m in ms) and not any(re.search(r'\d{5,}|900',m['text']) for m in ms), str([m['text'] for m in ms]))
    ok('журнал: служебные фразы не попали', not any(m['text'] in ('отмена',) for m in ms))
    # оператор видит журнал
    op=ctx.new_page(); op.goto('http://localhost:8767/operator.html'); op.fill('#email','op@test'); op.fill('#pass','pw'); op.click('#enter'); op.wait_for_timeout(500)
    op.click('[data-f=misses]'); op.wait_for_timeout(500); ok('оператор видит журнал', 'какая завтра погода' in op.inner_text('#list'), op.inner_text('#list')[:120]); op.screenshot(path='shots/op_misses.png')
    b.close()
finally: srv.terminate()
print('bad:',bad,'errors:',errs)
