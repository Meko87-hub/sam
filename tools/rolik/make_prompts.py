import textwrap
ST=("Cinematic film still, horizontal 16:9, photorealistic, shot on a 35mm lens. Bright, airy and joyful: clear sunlight, rich clean colors, warm golden highlights, a few deep blue accents, soft depth of field, natural skin, honest everyday emotion, no posing. Not dark, not gloomy. "
"Keep the main subject in the center third of the frame. No text, no letters, no numbers, no logos, no brand names, no license plates, no watermarks. Fictional people only, not celebrities. Adults only.")
DOOR="a tall elegant arched double door painted glossy deep blue with polished brass handles, set in a light cream stone facade with pots of fresh flowers on both sides"
LEA="a fictional woman, 27 years old, dark brown hair in a low bun, small gold earrings, light linen shirt and a dark blue apron"
MAX="a fictional man, 45 years old, short dark hair with grey temples, short beard, dark jacket over a white shirt"
DIR="a fictional woman, 50 years old, short silver hair, navy business suit"
DRV="a fictional man, 40 years old, light brown beard, checked shirt and a dark work vest"
MAS="a fictional man, 35 years old, black curly hair, grey work overalls with a tool belt"
B=[
("1. ДВЕРЬ","0–7 с","Представьте дверь, за которой есть каждый, кто вам нужен.","Откройте дверь, за которой есть всё",
 "логотип и дверь с сайта",[
 ("Рука толкает синюю дверь","Close-up from behind the shoulder: a hand pushing open "+DOOR+". A bright beam of warm sunlight bursts through the opening toward the camera. Sunny morning, sense of anticipation."),
 ("За дверью целый мир","View straight through "+DOOR+", now wide open. Behind it a magical sunny world in one panorama: a lively street market with fruit and flowers, a cafe terrace with people, a red car, a new house, hot air balloons, green mountains and the blue sea on the horizon. Wonder and joy, very colorful, bright sunlight."),
 ("Живой солнечный город сверху","Aerial view of a beautiful lively city square on a sunny morning, many adults walking, talking, shopping at market stalls, cafe terraces, trees, bicycles, light buildings, clear blue sky.")]),
("2. НАЧАЛА С НУЛЯ","7–20 с","Она пекла торты по вечерам на своей кухне. Сфотографировала один, ответила на несколько вопросов, и объявление готово. Так начинается своё дело.","Свой бизнес с нуля. Нужны только телефон и ваше умение",
 "подача объявления с картинками, голосовой помощник, страница мастера, сообщение о заказе",[
 ("Лея украшает торт","In a small cozy bright home kitchen, golden sunset light through the window, "+LEA+", carefully decorating a white cake with berries, flour on the table, colorful berries in bowls."),
 ("Фотографирует торт телефоном","Close-up of the hands of "+LEA+", taking a photo of a white cake with berries using a smartphone, the cake is in focus. The phone is seen from behind."),
 ("Увидела первый заказ","Close portrait of "+LEA+", in a small bright home kitchen, looking at a smartphone in her hand, surprised and happy, sunny window behind her. The phone is seen from behind."),
 ("Отдаёт коробку с тортом","At the doorway of a home, "+LEA+", handing a plain white cake box to a smiling couple in their late twenties, warm light behind her.")]),
("3. ПРАЗДНИК","20–30 с","Торт заказали на свадьбу. Там же нашли зал, ведущего, музыкантов и фотографа. Одна заявка, и заведение само пишет, свободен ли день.","Зал, ведущий, музыка, торт: всё в одном месте",
 "заявка на мероприятие, календарь свободных дней, ответ заведения, открытки",[
 ("Пара выбирает зал","A couple in their late twenties sitting close together on a light sofa in a sunny living room, looking at one smartphone and laughing. The phone is seen from behind."),
 ("Готовый банкетный зал","A large elegant banquet hall prepared for a wedding, crystal chandeliers, round tables with white tablecloths, candles and fresh flowers, sunlight through tall windows, no people."),
 ("Ведущий и музыканты","A host with a microphone and two musicians, violin and guitar, on a small stage in a banquet hall, golden stage light, guests blurred in the foreground."),
 ("Свадьба и тот самый торт","A bride and groom cutting a white cake with berries, happy adult guests around them blurred, golden bokeh lights."),
 ("Флорист собирает букет","A fictional woman, 38 years old, florist, tying a large bouquet of white and dark red flowers in a small colorful flower shop full of morning sunlight.")]),
("4. ДЕЛО УЖЕ ЕСТЬ","30–41 с","У ресторана заказов стало больше. Брони, записи и переписка теперь в одном пульте. Команда видит всё сразу и никого не забывает.","У вас уже есть бизнес? Все заказы на одном экране",
 "пульт заказов, календарь, сотрудники, меню, бронь столика, QR-код, оценки",[
 ("Хозяин ресторана с планшетом","In a stylish restaurant before opening, "+MAX+", standing with a tablet in his hands and looking around his dining room with quiet pride. The tablet is seen from behind."),
 ("Полный зал вечером","A busy restaurant in the evening, every table is taken by adults talking and laughing, waiters moving, warm golden light, view from the entrance."),
 ("Повар у плиты","A fictional chef, man, 36 years old, black jacket, cooking in a professional kitchen, flame under the pan, steam lit by golden light."),
 ("Мастер в салоне красоты","A fictional woman, 32 years old, hairdresser, styling the hair of an adult client in a modern salon, both smiling in the mirror, warm lights around the mirror."),
 ("Команда","A team of five adults of different ages and nationalities, restaurant and salon staff in dark aprons, standing together in a doorway with warm light behind them, relaxed and friendly.")]),
("5. КРУПНЫЕ КОМПАНИИ","41–52 с","Ресторану понадобилось новое оборудование. Он написал прямо на завод. Завод нашёл перевозчика. Покупатель, производитель и партнёр договорились без лишних звеньев.","Компаниям: прямой контакт с клиентами и партнёрами",
 "раздел «Услуги для дела», оборудование и опт, поиск перевозчика, звонок с видео",[
 ("Цех завода","A clean modern factory hall producing stainless steel kitchen equipment, long production line, two engineers in dark blue uniforms, sunlight from high windows."),
 ("Директор у окна","In a high office at dawn, "+DIR+", standing at a panoramic window above a city, thoughtful and confident, tablet under her arm."),
 ("Рукопожатие партнёров","A firm handshake between "+DIR+", and "+MAX+", in a bright warehouse, stacks of plain cardboard boxes behind them."),
 ("Большой склад","A huge warehouse aisle with high shelves full of plain boxes, a forklift with a driver in the center, golden light at the far end."),
 ("Фуры на горной дороге","Three cargo trucks without any markings driving along a highway at sunrise, green hills and mountains around, clear sky."),
 ("Порт с контейнерами","A cargo port on a sunny morning, rows of colorful plain containers without markings, tall cranes, a ship at the pier, sparkling blue sea.")]),
("6. ЛЮБАЯ ПРОФЕССИЯ","52–62 с","Водитель, электрик, врач, учитель, программист, швея. Каждому делу есть место, и для каждого умения найдётся тот, кому оно нужно.","Больше 250 профессий. Найдите свою",
 "анкета работы, «Подходит: совпало 8 из 8», вакансии в других странах, запись по времени",[
 ("Водитель фуры","In the cabin of a truck at sunset, "+DRV+", hands on the wheel, calm smile, golden light on his face."),
 ("Электрик за работой","In a half-renovated apartment, "+MAS+", connecting a beautiful glowing lamp under the ceiling, standing on a ladder."),
 ("Строитель","A fictional man, 48 years old, builder in a hard hat and dark work jacket, on an upper floor of a building under construction at sunset, city below."),
 ("Врач","A fictional woman, 41 years old, doctor in a white coat, listening attentively to an adult patient in a calm modern office."),
 ("Учитель языка","A fictional man, 55 years old, language teacher with glasses, talking with two adult students at a table with open books in a sunny room, all laughing. Pages are blurred."),
 ("Программист","A fictional woman, 29 years old, programmer, working at a desk in a bright modern loft with plants, two monitors that show only soft blurred light, sunny city in the window."),
 ("Швея","A fictional woman, 58 years old, seamstress, sewing dark red fabric on a sewing machine in a small bright workshop with colorful spools of thread."),
 ("Фермер на рынке","A fictional man, 60 years old, farmer, behind a market stall full of fresh vegetables and fruit, handing a paper bag to a customer, early morning golden light.")]),
("7. ВСЯ ЖИЗНЬ","62–71 с","Купить машину. Снять квартиру. Починить кран. Продать то, что не нужно. Поехать туда, где ещё не были.","22 раздела для жизни каждый день",
 "плитки разделов, авто, недвижимость, техника, карта, лента и чаты",[
 ("Ключи от машины","Close-up of a hand giving car keys to another hand, a shiny red car without any badges blurred behind them, sunny street."),
 ("Новая квартира","A couple in their thirties standing in an empty new apartment with a few plain moving boxes, sunlight from a big window, happy."),
 ("Техника на столе","A used photo camera, a laptop, headphones and a smartphone with dark screens, neatly placed on a light wooden table, bright morning light, no badges on the devices."),
 ("Мастер чинит кран","In a home kitchen, "+MAS+", kneeling and fixing a pipe under the sink, the owner of the apartment stands next to him with a cup of tea, relaxed."),
 ("Хозяйка с собакой","A fictional woman, 45 years old, hugging a happy golden retriever in a park at sunset."),
 ("Путешественник в горах","A traveler with a backpack seen from behind, standing on a mountain ridge at sunrise, sea of clouds below, golden light.")]),
("8. ДВЕРЬ ОТКРЫТА ДЛЯ ВСЕХ","71–80 с","А та первая кухня стала кондитерской. ДайФу. Напрямую к нужному человеку. Зарегистрируйтесь бесплатно.","ДайФу. Напрямую к нужному человеку. daifu.one",
 "логотип, адрес сайта и кнопка",[
 ("Лея в своей кондитерской","In her own small elegant pastry shop, "+LEA+", standing behind a glass counter full of cakes, proud and happy, bright morning sunlight from the street, the sign above is plain and empty."),
 ("Все герои у двери","A group of ten adults of different ages, nationalities and professions: a pastry chef in an apron, a chef, a doctor, a builder in a hard hat, a truck driver, a businesswoman in a suit, a seamstress, a farmer, a traveler with a backpack, a programmer. They stand together and laugh in front of "+DOOR+", wide open with golden light inside, sunny morning, wide shot."),
 ("Открытая дверь, место под логотип","Very wide shot of "+DOOR+", standing wide open on a sunny empty city square, golden light pouring out, a lot of clean clear blue sky above the building, nobody around.")]),
]
n=sum(len(b[5]) for b in B); o=[]; w=o.append
w("РОЛИК ДАЙФУ «ОДНА ЦЕПОЧКА»\nСценарий, текст диктора и промпты\nДлина: 80 секунд. Картинок: %d. Формат: горизонтальный 16:9 (1920×1080 или больше).\n"%n)
w("""ИДЕЯ
Один человек помогает другому, и получается цепочка. Лея печёт торт дома, торт покупают на свадьбу, свадьбу
проводят в ресторане, ресторан покупает оборудование у завода, завод нанимает перевозчика и так далее.
В конце Лея стоит уже в своей кондитерской. Зритель запоминает историю, а по пути видит все возможности ДайФу.

КАК ДЕЛАТЬ
1. Сначала только ПРОБА: картинки 01, 02, 04, 06, 13. Пришлите их, я проверю стиль и лица.
2. Копируйте промпт целиком. Сохраняйте под его номером: 01.jpg, 02.jpg ... %d.jpg.
   Синяя дверь есть в 01, 02, 39 и 40. Делайте её тоже по образцу: Same door as in the attached image.
3. Лея есть в кадрах 04–07 и 38, хозяин ресторана в 13 и 20, директор в 19 и 20, мастер в 25 и 35.
   Чтобы лицо не менялось, делайте их в одном чате. Приложите первую удачную картинку героя и допишите в начало:
   Use the attached image as reference. Same person, same face, same hair.
4. Проверьте: нет букв, цифр, логотипов, лишних пальцев. Если есть, сгенерируйте ещё раз.
5. Экраны телефонов оставляйте пустыми. Настоящие экраны ДайФу я покажу отдельными кадрами.
6. Не просите «как у такого-то актёра» и не добавляйте имена настоящих людей.
"""%n)
i=0; T=[]
for name,t,voice,cap,scr,sh in B:
    w("\n"+"="*60+"\n%s   (%s)\n"%(name,t)+"="*60)
    w("ДИКТОР: "+voice+"\nНАДПИСЬ НА ЭКРАНЕ: "+cap+"\nЭКРАНЫ ДАЙФУ (снимаю я): "+scr+"\n"); T.append((name,t,voice))
    for ru,en in sh:
        i+=1; w("%02d. %s\n%s %s\n"%(i,ru,en if en.endswith('.') else en+'.',ST))
w("\n"+"="*60+"\nЖИВЫЕ КАДРЫ (по желанию)\n"+"="*60)
w("""Если ваш генератор умеет оживлять фото, сделайте из готовых картинок 6 клипов по 5 секунд.
Сохраните как 02v.mp4, 09v.mp4 и так далее. Без них ролик тоже получится: фото я оживлю движением камеры.

02v. The camera flies forward through the open door into the sunny world, balloons drift slowly, people walk. No other changes.
04v. The woman places one berry on the cake and smiles slightly. The camera moves slowly closer. No other changes.
09v. The camera glides slowly forward between the tables, candle flames flicker. No other changes.
22v. The trucks drive forward, the camera flies slowly beside them. No other changes.
%02dv. Clouds drift slowly below, the traveler's jacket moves in the wind. The camera rises slowly. No other changes.
%02dv. The people stay in place and smile, golden light from the door grows brighter. The camera moves slowly back. No other changes.
"""%(37,39))
w("="*60+"\nТЕКСТ ДИКТОРА ОТДЕЛЬНО (записать 8 файлов: golos1 ... golos8)\n"+"="*60)
w("Читать спокойно, как рассказывают другу. Между фразами пауза. Без «рекламного» голоса.\n")
for name,t,v in T: w("%s (%s)\n%s\n"%(name,t,v))
words=[(a[0],len(a[2].split())) for a in T]; print(n,sum(x for _,x in words),words)
k=0
for b in B:
    for ru,en in b[5]:
        k+=1; print(k,ru,'| LEA' if LEA in en else '','| MAX' if MAX in en else '','| DIR' if DIR in en else '','| MAS' if MAS in en else '')
open('/home/claude/out/Ролик ДайФу - сценарий и промпты.txt','w',encoding='utf-8-sig').write('\n'.join(o))
