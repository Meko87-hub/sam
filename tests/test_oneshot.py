from playwright.sync_api import sync_playwright
import re, json
src=open('scripts/test_voice.py',encoding='utf-8').read()
MOCK=re.search(r'MOCK = """(.*?)"""',src,re.S).group(1) % "[mk('русский Россия','ru-RU-language',true)]"
REC=re.search(r'REC="""(.*?)"""',open('scripts/tm2.py',encoding='utf-8').read(),re.S).group(1)
bad=0; errs=[]
def last(pg): return pg.evaluate("(()=>{const m=[...document.querySelectorAll('#log .msg.bot')].pop();return m?m.textContent:''})()")
CASES=[
 ('Сэм мне нужен парикмахер завтра в 16:00 в районе МИР 2 с хорошим рейтингом', 'Парикмахер. Завтра в 16:00, в районе МИР 2. Подберу мастеров с лучшим рейтингом. Сохранить?'),
 ('нужен сантехник сегодня к 9 утра на улице Ленина 5 подешевле', 'Сантехник. Сегодня к 9:00, на улице Ленина 5. Подберу тех, кто дешевле. Сохранить?'),
 ('мне нужен электрик завтра в 4 часа дня в районе Чиланзар', 'Электрик. Завтра в 16:00, в районе Чиланзар. Сохранить?'),
 ('нужен парикмахер в районе Мир 2 завтра после 18:30', 'Парикмахер. Завтра после 18:30, в районе Мир 2. Сохранить?'),
 ('течёт кран на кухне, нужно завтра', None),
 ('нужен юрист в районе 30 микрорайон завтра', 'Юрист. Завтра, в районе 30 микрорайон. Сохранить?'),
]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--no-sandbox','--allow-file-access-from-files'])
    for text,want in CASES:
        pg=b.new_page(viewport={'width':390,'height':844}); pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.add_init_script(MOCK); pg.add_init_script(REC); pg.goto('file:///home/claude/sam/index.html?demo'); pg.wait_for_timeout(300)
        pg.evaluate("document.getElementById('openAssistant').click()"); pg.wait_for_timeout(300); pg.fill('#q',text); pg.press('#q','Enter'); pg.wait_for_timeout(500)
        got=last(pg)
        if want is None:
            good='Когда нужно' not in got and ('В каком районе' in got); print('ok ' if good else 'BAD', text,'->',got[:90]); bad+=(not good); pg.close(); continue
        good = got==want; bad+=(not good); print('ok ' if good else 'BAD', text,'\n      ->',got)
        if text.startswith('Сэм'):
            pg.fill('#q','да'); pg.press('#q','Enter'); pg.wait_for_timeout(4500); pg.click('#toast'); pg.wait_for_timeout(300)
            r=json.loads(pg.evaluate("localStorage.getItem('deals.requests')"))[0]
            names=pg.locator('.offer strong').all_inner_texts(); best=pg.inner_text('.offer-best'); headt=pg.inner_text('#fSub')
            g=r['time']=='в 16:00' and r['wish']=='rating' and r['place']=='в районе МИР 2' and r['when']=='Завтра' and names[0]=='Мердан' and 'как вы просили' in best and '16:00' in headt
            bad+=(not g); print('ok ' if g else 'BAD','  запрос:',r['cat'],r['when'],r['time'],r['place'],r['wish'],names,best,'|',headt)
            pg.click('#fClose'); pg.wait_for_timeout(300); print('     карточка:',pg.inner_text('.d-card small')); pg.screenshot(path='shots/one_list.png')
        if 'подешевле' in text:
            pg.fill('#q','да'); pg.press('#q','Enter'); pg.wait_for_timeout(4500); pg.click('#toast'); pg.wait_for_timeout(300)
            names=pg.locator('.offer strong').all_inner_texts(); g=names[0]=='Сергей' and 'низкая цена' in pg.inner_text('.offer-best'); bad+=(not g); print('ok ' if g else 'BAD','  дешевле первым:',names)
        pg.close()
    b.close()
print('bad:',bad,'errors:',errs)
