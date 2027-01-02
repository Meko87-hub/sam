# Лента на ноутбуке: действия с подписями в панели справа, картинка чистая; имя DaiFu латиницей
exec(open('scripts/shot_ad.py').read().split("if __name__")[0].replace("import sys\n","").replace('8904','8937'))
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox'])
    for w,h in ((1910,880),(1366,625)):
      A=mk(b,w,h); n='%dx%d: '%(w,h); A.click('.wb-i[data-k=feed]'); A.wait_for_timeout(1800)
      C='#fdList > .fd-post'
      r=A.evaluate("(()=>{var c=document.querySelector('#fdList > .fd-post'),s=c.querySelector('.fd-side'),p=c.querySelector('.fd-photo').getBoundingClientRect(),t=c.querySelector('.fd-text').getBoundingClientRect(),q=s.getBoundingClientRect();return {inText:s.parentNode.classList.contains('fd-text'),overPic:q.left<p.right&&q.right>p.left&&q.top<p.bottom&&q.bottom>p.top,inPanel:q.left>=t.left-1&&q.right<=t.right+1&&q.top>=t.top&&q.bottom<=t.bottom+1,labels:[].map.call(s.querySelectorAll('.fd-act'),x=>x.getAttribute('data-t')).join('|'),w:[].map.call(s.children,x=>Math.round(x.getBoundingClientRect().width))}})()")
      ok(n+'действия стоят в панели справа и не закрывают картинку',r['inText'] and r['inPanel'] and not r['overPic'],r)
      ok(n+'у каждого действия подпись','Нравится|Отзывы|Сохранить|Поделиться' in r['labels'] and A.evaluate("document.querySelector('#fdList > .fd-post .fd-avawrap').getAttribute('data-t')")=='Автор',r)
      bt=A.evaluate("(()=>{var c=document.querySelector('#fdList > .fd-post'),m=c.querySelector('.fd-btn.main').getBoundingClientRect(),s=c.querySelector('.fd-side').getBoundingClientRect(),t=c.querySelector('.fd-text').getBoundingClientRect();return [s.bottom<=m.top+2,m.bottom<=t.bottom+1]})()")
      ok(n+'«Написать» видна целиком, действия над ней не обрезаны',all(bt),bt)
      A.locator(C).first.locator('.fd-like').click(); A.wait_for_timeout(500); ok(n+'«Нравится» нажимается',A.evaluate("document.querySelector('#fdList > .fd-post .fd-like').classList.contains('on')"))
      A.locator(C).first.locator('.fd-save').click(); A.wait_for_timeout(500); ok(n+'«Сохранить» нажимается',A.evaluate("document.querySelector('#fdList > .fd-post .fd-save').classList.contains('on')"))
      A.keyboard.press('ArrowDown'); A.wait_for_timeout(1200); ok(n+'стрелка листает, у следующей карточки действия тоже в панели',A.evaluate("[].every.call(document.querySelectorAll('#fdList > .fd-card'),c=>!c.querySelector(':scope > .fd-photo')||!c.querySelector(':scope > .fd-side'))"))
      ok(n+'сфера подписана «Сказать DaiFu»','Сказать DaiFu' in A.inner_text('#webVoice')); ok(n+'ошибок нет',not A.er,A.er)
      if w==1910: A.evaluate("document.getElementById('fdList').scrollTop=0"); A.wait_for_timeout(500); A.screenshot(path='wip/wf_big.png')
    M=mk(b,390,800,True); M.wait_for_timeout(1500); r=M.evaluate("(()=>{var c=document.querySelector('#fdList > .fd-post');var s=c.querySelector('.fd-side');return [s.parentNode===c,s.classList.contains('fdw-acts')]})()")
    ok('телефон: лента не менялась — значки справа на картинке',r==[True,False],r); ok('в приложении не осталось «ДайФу» кириллицей на экране',M.evaluate("!/ДайФу|Дайфу/.test(document.body.innerText)")); ok('телефон: ошибок нет',not M.er,M.er)
    b.close()
finally: srv.terminate()
print('ИТОГО ошибок:',bad)
