from playwright.sync_api import sync_playwright
import subprocess, time
FAKE=open('sam/tests/server/fake_supabase.js',encoding='utf-8').read()
srv=subprocess.Popen(['python3','-m','http.server','8843','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
U='http://localhost:8843/index.html'; bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,i)
REC="""(()=>{window.__recs=[];
function R(){var s=this;s.continuous=false;s.start=function(){window.__recs.push(s);setTimeout(function(){s.onstart&&s.onstart();},10);};
 s.stop=s.abort=function(){var i=window.__recs.indexOf(s);if(i>=0)window.__recs.splice(i,1);setTimeout(function(){s.onend&&s.onend();},10);};}
window.SpeechRecognition=window.webkitSpeechRecognition=R;
window.__say=function(alts){var s=window.__recs[window.__recs.length-1];if(!s)return 'нет слушателя';
 var res=alts.map(function(t){return {transcript:t};});res.isFinal=true;
 s.onresult&&s.onresult({resultIndex:0,results:[res]});
 if(!s.continuous){var i=window.__recs.indexOf(s);window.__recs.splice(i,1);setTimeout(function(){s.onend&&s.onend();},10);} return 'ok';};
Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:(u)=>{setTimeout(()=>{u.onend&&u.onend()},5)},cancel:()=>{},addEventListener:()=>{}},configurable:true});
window.SpeechSynthesisUtterance=function(t){this.text=t;};})();"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    ctx=b.new_context(viewport={'width':390,'height':844},has_touch=True)
    ctx.route('**/js/vendor/supabase.js*',lambda r:r.fulfill(body=FAKE,content_type='application/javascript'))
    pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e))); pg.add_init_script(REC)
    pg.goto(U); pg.wait_for_timeout(200); pg.evaluate("localStorage.setItem('orb.told','true'); localStorage.setItem('sam.wake','true')"); pg.reload(); pg.wait_for_timeout(1200)
    W=lambda t: pg.evaluate("t=>APP_SAM._wake(t)",t)
    for t in ['Привет, ДайФу','привет дай фу','привет тайфун','эй дайву','окей тофу','ДайФу найди пиццу','привет дай фу открой чаты','hey daifu','дай фу найди пиццу']:
        ok('зовёт: '+t, W(t) is not None, W(t))
    for t in ['спасибо всем','дай мне воды','тайфун идёт','привет давай встретимся','привет как дела','дай пять','фу как некрасиво']:
        ok('не зовёт: '+t, W(t) is None, W(t))
    pg.mouse.click(200,400); pg.wait_for_timeout(300)
    ok('дежурный слушатель запущен', pg.evaluate("window.__recs.length")>=1)
    pg.evaluate("window.__say(['привет всех','привет дайфу'])"); pg.wait_for_timeout(800)
    ok('«ДайФу» во втором варианте → открылся', pg.is_visible('#assistant') and 'слушаю' in pg.inner_text('#log'))
    pg.evaluate("document.getElementById('closeAssistant').click()"); pg.wait_for_timeout(800)
    pg.evaluate("window.__say(['привет тайфун найди пиццу'])"); pg.wait_for_timeout(1200)
    ok('«привет тайфун найди пиццу» → полка', pg.is_visible('#comm') and pg.inner_text('#cmTitle')=='Пицца и бургеры', pg.inner_text('#cmTitle') if pg.is_visible('#comm') else '')
    # обучение
    pg.evaluate("APP_FEED.go('feed'); APP_SAM.voice()"); pg.wait_for_timeout(500)
    ok('кнопка обучения видна', pg.is_visible('#wakeTeach')); pg.screenshot(path='shots/wake_teach.png')
    pg.click('#wakeTeach'); pg.wait_for_timeout(600)
    for i in range(3):
        ok('раунд %d: просит сказать'%(i+1), ('%d из 3'%(i+1)) in pg.inner_text('#wakeTeachMsg'), pg.inner_text('#wakeTeachMsg'))
        pg.evaluate("window.__say(['привет сосед','привет соседу'])"); pg.wait_for_timeout(1200)
    ok('готово', 'Готово' in pg.inner_text('#wakeTeachMsg'), pg.inner_text('#wakeTeachMsg'))
    ok('выучено «привет сосед»', 'привет сосед' in pg.inner_text('#wakeLearned'), pg.inner_text('#wakeLearned')); pg.screenshot(path='shots/wake_learned.png')
    ok('теперь зовёт', W('привет сосед') is not None)
    pg.click('#wakeForget'); pg.wait_for_timeout(200); ok('забыть', W('привет сосед') is None and pg.inner_text('#wakeLearned')=='')
    b.close()
finally:
    srv.terminate()
print('ошибки страницы:',errs); print('ИТОГ:', 'BAD '+str(bad) if bad else 'всё ok')
