from playwright.sync_api import sync_playwright
import subprocess, time, json
srv=subprocess.Popen(['python3','-m','http.server','8894','--directory','sam'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(0.8)
bad=0; errs=[]
def ok(n,c,i=''):
    global bad; bad+=(not c); print('ok ' if c else 'BAD',n,'' if c else i)
STUB = r"""
(function(){
  var posts=[{id:'p1',at:'2026-12-29T01:00:00Z',title:'Диван угловой',topic:'food',sub:'Кафе и рестораны › Семейные кафе',owner:'@meret_v',city:'Ашхабад',reports:2,hidden:false,moved:false},
             {id:'p2',at:'2026-12-29T00:00:00Z',title:'Сумка женская',topic:'clothes',sub:'Обувь и сумки › Сумки и аксессуары',owner:'@ayna_v',city:'Ашхабад',reports:0,hidden:false,moved:false}];
  window.__calls=[];
  function q(rows){ var o={select:function(){return o},eq:function(){return o},order:function(){return o},limit:function(){return o},in:function(){return o},then:function(a,b){return Promise.resolve({data:rows,error:null}).then(a,b)}}; return o; }
  window.OPERATOR_DB={ auth:{ getSession:function(){return Promise.resolve({data:{session:{user:{id:'op'}}}})}, onAuthStateChange:function(){return {data:{subscription:{unsubscribe:function(){}}}}}, signOut:function(){return Promise.resolve({})}, signInWithPassword:function(){return Promise.resolve({data:{user:{id:'op'}},error:null})} },
    from:function(t){ return q(t==='profiles'?[{role:'operator'}]:[]); },
    rpc:function(n,a){ window.__calls.push([n,a]); if(n==='op_posts'){ var s=(a.pq||'').toLowerCase(); return Promise.resolve({data:posts.filter(function(p){return !s||p.title.toLowerCase().indexOf(s)>=0}),error:null}); }
      if(n==='post_move'){ var p=posts.filter(function(x){return x.id===a.ppost})[0]; p.topic=a.ptopic; p.sub=a.psub; p.moved=true; return Promise.resolve({data:null,error:null}); }
      return Promise.resolve({data:[],error:null}); } };
}());
"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox']); ctx=b.new_context(viewport={'width':1100,'height':800}); pg=ctx.new_page(); pg.on('pageerror',lambda e:errs.append(str(e)))
    pg.add_init_script(STUB); pg.goto('http://localhost:8894/operator.html'); pg.wait_for_timeout(1200)
    ok('оператор вошёл, есть вкладка «Объявления: полки»', pg.is_visible('#work') and pg.locator('[data-f="shelves"]').count()==1, pg.inner_text('body')[:200])
    pg.click('[data-f="shelves"]'); pg.wait_for_timeout(700)
    cards=pg.locator('#list .card[data-post]')
    ok('список объявлений: два, первым — с жалобами', cards.count()==2 and 'Диван угловой' in cards.nth(0).inner_text() and 'жалоб: 2' in cards.nth(0).inner_text(), pg.inner_text('#list')[:300])
    c1=pg.locator('#list .card[data-post="p1"]'); c2=pg.locator('#list .card[data-post="p2"]')
    ok('диван в кафе: словарь подсказывает «Мягкая мебель»', 'Похоже на' in c1.inner_text() and 'Мягкая мебель' in c1.locator('.sh-go').first.inner_text(), c1.inner_text())
    ok('сумка на полке сумок: подсказки переноса нет', c2.locator('.sh-go').count()==0, c2.inner_text())
    pg.screenshot(path='wip/s86_op.png')
    c1.locator('.sh-go').first.click(); pg.wait_for_timeout(200)
    ok('первое нажатие только спрашивает', 'Точно перенести' in c1.locator('.sh-go').first.inner_text() and not [c for c in pg.evaluate("window.__calls") if c[0]=='post_move'])
    c1.locator('.sh-go').first.click(); pg.wait_for_timeout(700)
    mv=[c for c in pg.evaluate("window.__calls") if c[0]=='post_move']
    ok('второе нажатие переносит: раздел и полка верные', len(mv)==1 and mv[0][1]=={'ppost':'p1','ptopic':'home','psub':'Мебель › Мягкая мебель'}, str(mv))
    ok('сообщение оператору и отметка «уже переносили»', 'Автор увидит сообщение' in pg.inner_text('#msg') and 'уже переносили' in pg.locator('#list .card[data-post="p1"]').inner_text())
    c2=pg.locator('#list .card[data-post="p2"]'); c2.locator('.sh-in').fill('сумка для тенниса'); pg.wait_for_timeout(300)
    ok('другая полка по словам оператора', c2.locator('.sh-go').count()==1 and 'Тренажёры и инвентарь' in c2.locator('.sh-go').first.inner_text(), c2.inner_text())
    pg.fill('#shQ','сумка'); pg.keyboard.press('Enter'); pg.wait_for_timeout(600)
    ok('поиск по названию', pg.locator('#list .card[data-post]').count()==1)
    ok('ошибок в консоли нет', not errs, str(errs[:3]))
finally:
    srv.terminate()
print('плохих:',bad)
