from playwright.sync_api import sync_playwright
import json
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    pg=b.new_page(viewport={'width':1100,'height':900}); pg.on('pageerror',lambda e:errs.append(str(e)))
    # имитация Ollama: отвечает «как правила», но иногда ошибается и один раз отдаёт не JSON
    state={'n':0}
    def tags(route): route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps({'models':[{'name':'проба-4b'},{'name':'проба-1b'}]}))
    def chat(route):
        if route.request.method=='OPTIONS':
            route.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*'}); return
        state['n']+=1; body=json.loads(route.request.post_data); text=body['messages'][-1]['content'][8:-1]
        assert isinstance(body['format'],dict) and len(body['format']['properties']['profession']['enum'])==114 and len(body['messages'])==20 and body['stream'] is False
        ans=pg.evaluate("(t)=>LAB.rules(t)",text)
        content='это не json' if state['n']==5 else json.dumps(ans,ensure_ascii=False)
        route.fulfill(status=200,content_type='application/json',headers={'Access-Control-Allow-Origin':'*'},body=json.dumps({'message':{'content':content},'eval_count':30,'eval_duration':1500000000}))
    pg.route('**/api/tags',tags); pg.route('**/api/chat',chat)
    pg.goto('file:///home/claude/sam/lab.html')
    base=pg.evaluate("LAB.CASES.map(c=>[c[0],LAB.same(LAB.rules(c[0]),c)])"); wrong=[c[0] for c in base if not c[1]]
    print('правила на наборе лаборатории:',len(base)-len(wrong),'из',len(base)); print('  не справились:',wrong)
    pg.click('#check'); pg.wait_for_timeout(300); print('связь:',pg.inner_text('#state'),'| моделей:',pg.locator('#model option').count())
    pg.click('#run'); pg.wait_for_function("document.getElementById('run').disabled===false",timeout=30000)
    print('итог:',pg.inner_text('#state'),'| строк:',pg.locator('#rows tr').count())
    print(pg.input_value('#report')[:330]); pg.screenshot(path='shots/lab.png',full_page=False)
    # нет связи
    pg.unroute('**/api/tags'); pg.route('**/api/tags',lambda r: r.abort()); pg.click('#check'); pg.wait_for_timeout(300); print('без связи:',pg.inner_text('#state'),'| подсказка видна:',pg.is_visible('#help'),'|',pg.inner_text('#cmd'))
    b.close()
print('errors:',errs)
