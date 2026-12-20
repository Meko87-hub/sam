from playwright.sync_api import sync_playwright
import subprocess,time
srv=subprocess.Popen(['python3','-m','http.server','8796','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); pg=b.new_page(viewport={'width':800,'height':1280}); pg.goto('http://localhost:8796/index.html'); pg.wait_for_timeout(1500)
    r=pg.evaluate("""(()=>{var out=[];document.querySelectorAll('.page, .assistant').forEach(function(pgn){var wasP=pgn.hidden;pgn.hidden=false;
      Array.prototype.forEach.call(pgn.children,function(c){var was=c.hidden;c.hidden=false;var cs=getComputedStyle(c);
        if((cs.position==='absolute'||cs.position==='fixed')&&cs.display!=='none'){var r=c.getBoundingClientRect();out.push([pgn.id,c.id||c.className,cs.position,cs.maxWidth,cs.alignSelf,Math.round(r.width),Math.round(r.height),cs.top+'/'+cs.bottom+'/'+cs.left+'/'+cs.right].join(' | '));}
        c.hidden=was;});pgn.hidden=wasP;});return out;})()""")
    bad=[x for x in r if ('0px/0px/0px/0px' in x) and (' | 800 | 1280 | ' not in x)]
    print('окон поверх страницы:',len(r)); [print('BAD сжато на планшете:',x) for x in bad]; print('ИТОГ:', 'всё ok' if not bad else 'есть ошибки')
finally: srv.terminate()
