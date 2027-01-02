
from playwright.sync_api import sync_playwright
import re
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC="""
window.__recs=[]; window.__active=0; window.__maxActive=0; window.__next={text:''};
window.SpeechRecognition=window.webkitSpeechRecognition=function(){ var me=this; me.on=false; window.__recs.push(me);
  me.start=function(){ if(me.on) throw new Error('already'); me.on=true; window.__active++; window.__maxActive=Math.max(window.__maxActive,window.__active);
    setTimeout(function(){ me.onstart&&me.onstart(); if(!me.continuous){ var n=window.__next; window.__next={text:''}; setTimeout(function(){ if(!me.on) return; if(n.text){ me.onresult&&me.onresult({resultIndex:0,results:[Object.assign([{transcript:n.text}],{isFinal:true})]}); } me.finish(); }, 80); } },5); };
  me.finish=function(err){ if(!me.on) return; me.on=false; window.__active--; if(err){me.onerror&&me.onerror({error:err});} me.onend&&me.onend(); };
  me.stop=function(){ me.finish(); }; me.abort=function(){ me.finish('aborted'); }; };
window.__say=function(t){ var r=window.__recs.filter(function(x){return x.on&&x.continuous}).pop(); if(!r) return false; r.onresult({resultIndex:0,results:[Object.assign([{transcript:t}],{isFinal:true})]}); return true; };
window.__wakeOn=function(){ return window.__recs.some(function(x){return x.on&&x.continuous}); };
"""
errs=[]; bad=0
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
def check(name,cond,info=''):
    global bad; bad+=(not cond); print('OK ' if cond else 'BAD',name,info)
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':756,'height':1210}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(700)
    check('по умолчанию выключено', not pg.evaluate('__wakeOn()'))
    pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(200); pg.click('#voiceBtn'); pg.wait_for_timeout(200); pg.screenshot(path='shots/wake_sheet.png')
    pg.click('#wakeBtn'); pg.click('#vsDone'); pg.wait_for_timeout(900)
    check('включилось после разрешения', pg.evaluate('__wakeOn()'), pg.get_attribute('#wakeBtn','aria-checked'))
    pg.click('#closeAssistant'); pg.wait_for_timeout(900)
    check('дежурит на первом экране', pg.evaluate('__wakeOn()') and 'armed' in pg.get_attribute('#dockMic','class'))
    pg.screenshot(path='shots/wake_home.png')
    pg.evaluate("__say('я сам не знаю что делать')"); pg.wait_for_timeout(300); check('«сам» в обычной речи не будит', pg.is_hidden('#assistant'))
    pg.evaluate("__say('какая сегодня погода')"); pg.wait_for_timeout(300); check('чужая речь не будит', pg.is_hidden('#assistant'))
    pg.evaluate("()=>{window.__next={text:'как найти мастера'}}")
    pg.evaluate("__say('Привет дай фу')"); pg.wait_for_timeout(300); check('«Привет, DaiFu» открывает', pg.is_visible('#assistant') and 'слушаю' in last(pg).lower(), last(pg)[:30])
    pg.wait_for_timeout(1500); check('после ответа сам слушает вопрос', 'Как найти мастера' in last(pg), last(pg)[:30])
    pg.wait_for_timeout(1200); check('снова дежурит', pg.evaluate('__wakeOn()'))
    for phrase,exp in [('DaiFu ты меня слышишь','слушаю'),('Окей DaiFu мне одиноко','Одиноч'),('хей дайфу повтори','Повторяю'),('дай фу помоги мне','Скажите, что нужно')]:
        pg.evaluate("()=>{window.__next={text:''}}"); pg.evaluate("(t)=>__say(t)",phrase); pg.wait_for_timeout(1400)
        check(phrase, exp.lower() in last(pg).lower(), last(pg)[:40].replace('\n',' '))
        pg.wait_for_timeout(900)
    pg.evaluate("()=>{window.__next={text:''}}"); pg.wait_for_timeout(600)
    pg.evaluate("__say('DaiFu у меня течёт кран на кухне')"); pg.wait_for_timeout(500); check('задача голосом начинает разговор', 'Когда нужно' in last(pg), last(pg)[:40])
    pg.evaluate("()=>{window.__next={text:'завтра'}}"); pg.wait_for_timeout(1700); check('DaiFu сам услышал ответ на вопрос', 'районе' in last(pg), last(pg)[:40])
    pg.evaluate("()=>{window.__next={text:''}}"); pg.fill('#q','отмена'); pg.press('#q','Enter'); pg.wait_for_timeout(1500)
    check('никогда два микрофона сразу', pg.evaluate('__maxActive')==1, pg.evaluate('__maxActive'))
    pg.reload(); pg.wait_for_timeout(900); check('после перезапуска помнит режим', pg.evaluate('__wakeOn()'))
    b.close()
print('bad:',bad,'errors:',errs)
