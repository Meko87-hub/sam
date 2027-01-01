# Шапки разделов: кадры NN.jpeg (16:9) -> img/hero/NN.webp и список готовых номеров в js/heropics.js
# Запуск: python3 tools/hero.py <папка с кадрами>
import sys,os,re,subprocess,json
COM={'food-1':14,'food-2':54,'food-3':53,'food-4':38,'grocery-1':201,'grocery-2':31,'grocery-3':202,'grocery-4':203,'grocery-5':204,'grocery-6':205,'malls-1':206,'malls-2':207,
'clothes-1':49,'clothes-2':50,'clothes-3':208,'clothes-4':209,'clothes-5':210,'clothes-6':30,'clothes-7':211,'beauty-1':16,'beauty-2':212,'beauty-3':213,'beauty-4':48,'beauty-5':214,
'health-1':27,'health-2':67,'home-1':215,'home-2':216,'home-3':63,'home-4':217,'home-5':66,'tech-1':34,'tech-2':218,'tech-3':219,'tech-4':29,'build-1':79,'build-2':62,'build-3':220,'build-4':221,
'masters-1':35,'masters-2':65,'masters-3':64,'masters-4':222,'auto-1':223,'auto-2':60,'auto-3':77,'auto-4':59,'auto-5':224,'auto-6':32,'auto-7':225,'auto-8':226,'auto-9':22,
'realty-1':61,'realty-2':33,'realty-3':227,'realty-4':228,'gifts-1':12,'gifts-2':51,'gifts-3':229,'gifts-4':41,'services-1':230,'services-2':58,'services-3':231,'services-4':232,
'sport-1':69,'sport-2':70,'sport-3':233,'fun-1':57,'fun-2':11,'fun-3':56,'kids-1':28,'kids-2':234,'kids-3':71,'kids-4':45,'jobs-1':17,'jobs-2':20,'travel-1':73,'travel-2':75,
'biz-1':80,'biz-2':235,'biz-3':18,'biz-4':78,'pets-1':76,'pets-2':36,'neighbors-1':55,'neighbors-2':52}
# сферы «Работы»: сначала свой кадр, если его ещё нет — запасной
JOB={'Торговля и продажи':[236,31],'Стройка и ремонт':[26],'Водители':[24],'Кафе и рестораны':[15],'Офис и бухгалтерия':[19],'IT и дизайн':[29],'Красота':[44],'Без опыта и подработка':[54],'Разовая работа':[54],
'Производство и склад':[21],'Охрана':[237],'Медицина':[68],'Образование':[28],'Домашний персонал':[238],'Сельское хозяйство':[78],'Логистика и транспорт':[23],'Гостиницы и туризм':[75],'Швеи и ателье':[30],'Студентам и стажировки':[239]}
# профессии 101–148 (промпты «Промпты - профессии 101-148.docx»): добавляются к сферам, плитки «Работы» чередуют их
JOBX={"Торговля и продажи": [101, 102, 103], "Стройка и ремонт": [104, 105, 106, 107], "Водители": [108, 109, 110], "Кафе и рестораны": [111, 112, 113, 114], "Офис и бухгалтерия": [115, 116, 117], "IT и дизайн": [118, 119, 120], "Красота": [121, 122, 123], "Без опыта и подработка": [124, 125], "Разовая работа": [126, 127], "Производство и склад": [128, 129, 130], "Охрана": [131, 132], "Медицина": [133, 134, 135], "Образование": [136, 137], "Домашний персонал": [138, 139], "Сельское хозяйство": [140, 141, 142], "Логистика и транспорт": [143, 144], "Гостиницы и туризм": [145, 146], "Швеи и ателье": [147], "Студентам и стажировки": [148]}
for _k,_v in JOBX.items(): JOB[_k]=[n for n in JOB.get(_k,[]) if n not in _v]+_v
src=sys.argv[1]; need=set(COM.values())|set(n for v in JOB.values() for n in v); have=[]
for n in sorted(need):
    f=None
    for e in ('jpeg','jpg','png','webp'):
        for name in ('%02d.%s'%(n,e),'%d.%s'%(n,e)):
            if os.path.exists(os.path.join(src,name)): f=os.path.join(src,name)
    out='img/hero/%d.webp'%n
    if f: subprocess.run(['convert',f,'-resize','960x540^','-gravity','center','-extent','960x540','-quality','64',out],check=True)
    if os.path.exists(out): have.append(n)
open('js/heropics.js','w',encoding='utf8').write('/* Шапки разделов: живой кадр над сообществом и над сферой «Работы». Файлы img/hero/<номер кадра>.webp. Собирается tools/hero.py — руками не править. */\nwindow.APP_HERO = '+json.dumps({'com':COM,'job':JOB,'have':have},ensure_ascii=False)+';\n')
print('готово кадров:',len(have),'ждём:',sorted(need-set(have)))
