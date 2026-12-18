import sys
from playwright.sync_api import sync_playwright
MOCK = """
(() => {
  const mk=(name,uri,local)=>({name,voiceURI:uri,lang:'ru-RU',localService:local,default:false});
  const V = %s;
  const spoken=[]; window.__spoken=spoken;
  const s={getVoices:()=>V, speak:(u)=>{spoken.push({t:u.text,v:u.voice&&u.voice.name,r:u.rate}); setTimeout(()=>{u.onstart&&u.onstart(); u.onend&&u.onend();},5);}, cancel:()=>{}, addEventListener:()=>{}};
  Object.defineProperty(window,'speechSynthesis',{value:s,configurable:true});
  window.SpeechSynthesisUtterance=function(t){this.text=t;};
})();
"""
SETS = {
 'edge': "[mk('Microsoft Irina - Russian (Russia)','irina',true),mk('Microsoft Pavel - Russian (Russia)','pavel',true),mk('Microsoft Svetlana Online (Natural) - Russian (Russia)','svetlana',false),mk('Microsoft Dmitry Online (Natural) - Russian (Russia)','dmitry',false)]",
 'android': "[mk('русский Россия','ru-RU-language',true)]",
 'onlyf': "[mk('Microsoft Irina - Russian (Russia)','irina',true)]",
 'none': "[]",
}
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    for key,vs in SETS.items():
        pg=b.new_page(viewport={'width':390,'height':844})
        pg.on('pageerror',lambda e:errs.append(str(e))); pg.on('console',lambda m: m.type=='error' and errs.append(m.text))
        pg.add_init_script(MOCK % vs)
        pg.goto('file:///home/claude/sam/index.html')
        pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(300)
        assert pg.is_visible('#voiceSheet'), key
        pg.screenshot(path=f'/home/claude/shots/voice_{key}.png')
        note=pg.inner_text('#vsNote') if pg.is_visible('#vsNote') else ''
        picks=pg.locator('.vs-kind .pick')
        if key=='edge':
            picks.nth(1).click(); pg.wait_for_timeout(100)
            pg.click('#vsRate button:nth-child(1)'); pg.wait_for_timeout(100)
            pg.screenshot(path='/home/claude/shots/voice_edge_male.png')
        pg.click('#vsDone'); pg.wait_for_timeout(300)
        assert not pg.is_visible('#voiceSheet')
        pg.fill('#q','как тебя зовут'); pg.press('#q','Enter'); pg.wait_for_timeout(200)
        sp=pg.evaluate('window.__spoken'); prefs=pg.evaluate("localStorage.getItem('sam.voice')")
        print(key,'| note:',note[:60],'| last voice:',sp[-1]['v'] if sp else None, sp[-1]['r'] if sp else None,'| n:',len(sp),'|',prefs)
        # reopen: sheet must not auto-show again
        pg.click('#closeAssistant'); pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(200)
        assert not pg.is_visible('#voiceSheet'), 'sheet reopened '+key
        pg.click('#voiceBtn'); pg.wait_for_timeout(200); assert pg.is_visible('#voiceSheet')
        if key=='edge':
            pg.click('#vsAllBox summary'); pg.wait_for_timeout(200); pg.screenshot(path='/home/claude/shots/voice_edge_all.png')
        over=pg.evaluate("(()=>{const c=document.querySelector('.sheet-card');return [c.scrollWidth>c.clientWidth, [...c.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)]})()")
        print('  overflow:',over)
        pg.close()
    # small screen
    pg=b.new_page(viewport={'width':360,'height':640}); pg.add_init_script(MOCK % SETS['edge']); pg.goto('file:///home/claude/sam/index.html'); pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(300); pg.screenshot(path='/home/claude/shots/voice_small.png'); pg.close()
    b.close()
print('errors:',errs)
