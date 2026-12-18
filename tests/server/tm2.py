from playwright.sync_api import sync_playwright
import re
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('Microsoft Svetlana Online (Natural) - Russian (Russia)','svetlana',false),mk('Microsoft Dmitry Online (Natural) - Russian (Russia)','dmitry',false)]"
REC="""
window.__next={text:'',error:''};
window.SpeechRecognition=window.webkitSpeechRecognition=function(){ var me=this; this.start=function(){ var n=window.__next; setTimeout(function(){me.onstart&&me.onstart();},5);
  setTimeout(function(){ if(n.error){me.onerror&&me.onerror({error:n.error});} else if(n.text){ me.onresult&&me.onresult({results:[Object.assign([{transcript:n.text}],{isFinal:true})]}); } me.onend&&me.onend(); }, n.hold||60); };
  this.stop=function(){}; this.abort=function(){ me.onerror&&me.onerror({error:'aborted'}); me.onend&&me.onend(); }; };
"""
errs=[]; bad=0
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html')
    pg.evaluate("document.getElementById('openAssistant').click()"); pg.click('#vsDone'); pg.wait_for_timeout(200)
    def hear(text='',error='',expect='',hold=60):
        global bad
        pg.evaluate("(a)=>{window.__next=a}",{'text':text,'error':error,'hold':hold}); pg.click('#micBtn'); pg.wait_for_timeout(hold+120)
        got=last(pg) if not pg.is_hidden('#assistant') else '(панель закрыта)'
        ok=expect in got; bad+= (not ok)
        print('OK ' if ok else 'BAD', repr(text or error),'->',got[:70].replace('\n',' '))
    hear('Привет сам',expect='Чем помочь')
    hear('Здравствуйте',expect='Чем помочь')
    hear('привет Сэм как найти мастера',expect='Как найти мастера')
    hear('как найти мастера сам',expect='Как найти мастера')
    hear('спасибо',expect='Пожалуйста')
    hear('как дела',expect='хорошо')
    hear('я сам не могу уснуть',expect='сн')
    hear('Сэм, как найти мастера?',expect='Как найти мастера')
    hear('Сколько это стоит',expect='')
    hear('повтори',expect='Повторяю')
    hear('Мужской голос',expect='мужской голос'); print('   voice:',pg.evaluate('window.__spoken.slice(-1)[0].v'), pg.get_attribute('#vsM','aria-pressed'))
    hear('Говори медленнее.',expect='медленнее'); print('   rate:',pg.evaluate("JSON.parse(localStorage.getItem('sam.voice')).rate"))
    hear('говори медленнее',expect='уже не получится')
    hear('как быстрее найти мастера',expect='мастер')
    hear('Сэм',expect='Слушаю вас')
    hear('что ты умеешь',expect='команды')
    hear('стоп',expect='Молчу')
    hear(error='not-allowed',expect='Микрофон закрыт')
    hear(error='network',expect='нужен интернет')
    hear(error='no-speech',expect='Ничего не слышно')
    hear('выключи звук',expect='Голос выключен'); print('   sound:',pg.get_attribute('#soundBtn','aria-pressed'))
    hear('включи звук',expect='Голос включён')
    # состояние записи
    pg.evaluate("()=>{window.__next={text:'мне одиноко',hold:600}}"); pg.click('#micBtn'); pg.wait_for_timeout(200)
    print('listening class:',pg.evaluate("document.getElementById('micBtn').className"),'|',pg.inner_text('#aStatus')); pg.screenshot(path='shots/mic_listening.png'); pg.wait_for_timeout(600)
    print('after:',last(pg)[:50].replace('\n',' '))
    hear('закрой',expect='(панель закрыта)')
    over=pg.evaluate("document.documentElement.scrollWidth>innerWidth")
    b.close()
print('bad:',bad,'errors:',errs,'hscroll:',over)
