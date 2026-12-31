import json
ST="Photorealistic cinematic film still, horizontal 16:9, 35mm lens. One person, waist-up, exactly in the center of the frame, face clearly visible, empty space on the left and right. Bright, airy, joyful, rich clean colors, warm sunlight, natural skin, honest friendly emotion, no posing. Not dark, not gloomy. No text, no letters, no numbers, no logos, no brand names, no license plates, no watermarks. Fictional adult only, not a celebrity."
G=[("Торговля и офис",[
(2,"Кассир","man, 24 years old, Latin American appearance, cashier in a clean shirt at a bright modern checkout, handing a paper bag"),
(3,"Менеджер по продажам","man, 33 years old, Central Asian appearance, sales manager in a light jacket with a tablet in a sunny showroom"),
(22,"Бухгалтер","woman, 43 years old, European appearance, accountant at a tidy sunny desk with a calculator, a laptop and folders"),
(23,"Юрист","woman, 47 years old, Middle Eastern appearance, lawyer in a blue suit with a folder of documents, bright office with bookshelves"),
(24,"Секретарь","man, 26 years old, East Asian appearance, secretary with a headset and a notebook at a bright reception desk"),
(25,"Менеджер по персоналу","woman, 36 years old, Black, HR manager smiling during a job interview in a sunny office, holding a sheet of paper with blurred content"),
(26,"Переводчик","man, 30 years old, South Asian appearance, translator with headphones at a bright desk with a laptop and thick books"),
(78,"Стажёр","woman, 22 years old, Central Asian appearance, intern with a notebook and a laptop, listening with interest in a sunny modern office")]),
("Компьютеры, дизайн, реклама",[
(29,"Системный администратор","man, 35 years old, European appearance, system administrator holding a network cable in a bright clean server room"),
(30,"Графический дизайнер","woman, 29 years old, East Asian appearance, graphic designer drawing on a pen tablet, color swatches on a sunny desk"),
(31,"СММ-специалист","woman, 24 years old, Latin American appearance, social media specialist filming a cup of coffee with a phone on a small tripod in a sunny cafe"),
(32,"Фотограф","man, 31 years old, Black, photographer holding a camera without a logo in a bright photo studio"),
(33,"Специалист по ИИ","woman, 33 years old, Central Asian appearance, AI specialist at a laptop, a soft glowing abstract network of light above it, bright modern office")]),
("Стройка и ремонт",[
(7,"Плиточник","man, 41 years old, Middle Eastern appearance, tiler laying colorful ceramic tiles on a wall in a bright new bathroom"),
(10,"Сварщик","man, 36 years old, European appearance, welder with a protective mask raised on his forehead, thick gloves, sunny workshop"),
(11,"Прораб","woman, 40 years old, Central Asian appearance, site supervisor in a white hard hat with rolled blueprints, a sunny building site behind"),
(40,"Разнорабочий","man, 25 years old, Black, general worker in gloves carrying a toolbox in a sunny yard"),
(41,"Грузчик","man, 28 years old, European appearance, mover carrying a plain cardboard box next to an open van")]),
("Транспорт и перевозки",[
(12,"Водитель легкового автомобиля","man, 45 years old, Central Asian appearance, personal driver in a neat white shirt behind the wheel of a clean car, view through the open side window"),
(13,"Водитель такси","woman, 34 years old, European appearance, taxi driver smiling through the open window of a yellow car, sunny city street"),
(15,"Водитель автобуса","man, 50 years old, South Asian appearance, bus driver in a light blue shirt at the wheel of a bright city bus"),
(16,"Водитель спецтехники","man, 39 years old, Latin American appearance, heavy machinery operator in the cab of a yellow excavator, blue sky"),
(66,"Логист","woman, 32 years old, Middle Eastern appearance, logistics manager at a sunny desk with a small model truck, a map on the wall is softly blurred"),
(67,"Диспетчер","man, 40 years old, European appearance, dispatcher in a headset in a bright control room, screens show only soft blurred colors"),
(68,"Таможенный брокер","man, 44 years old, East Asian appearance, customs broker with a clipboard in front of colorful plain shipping containers, sunny day"),
(69,"Железнодорожник","man, 49 years old, Central Asian appearance, railway worker in an orange vest next to plain freight wagons, sunny morning")]),
("Еда, гостиницы, поездки",[
(18,"Пекарь","man, 46 years old, Middle Eastern appearance, baker in a white apron holding a tray of fresh golden bread near an oven, bright bakery"),
(20,"Официант","woman, 25 years old, European appearance, waitress in a white shirt and blue apron carrying a tray with dishes on a sunny cafe terrace"),
(71,"Горничная","woman, 36 years old, Latin American appearance, hotel room attendant arranging white pillows on a bed in a sunny hotel room"),
(72,"Гид","man, 33 years old, Central Asian appearance, tour guide with a small plain flag telling a story in front of an old stone fortress, blue sky"),
(73,"Бортпроводник","man, 28 years old, Black, flight attendant in a plain navy uniform without any emblem in a bright aircraft aisle")]),
("Здоровье, уход, дом",[
(51,"Медсестра","woman, 28 years old, South Asian appearance, nurse in light blue scrubs with a clipboard in a bright clinic"),
(39,"Массажист","man, 37 years old, East Asian appearance, massage therapist in a clean white uniform next to a massage table with folded towels, bright room"),
(59,"Сиделка","woman, 50 years old, European appearance, caregiver in a simple uniform holding a tray with a cup of tea in a sunny living room"),
(56,"Воспитатель","woman, 30 years old, Central Asian appearance, kindergarten teacher sitting among colorful toys and picture books in a sunny playroom, no children in the frame"),
(58,"Няня","woman, 45 years old, European appearance, nanny holding a soft toy and a picture book in a bright cozy room, no children in the frame"),
(60,"Домработница","woman, 43 years old, East Asian appearance, housekeeper folding clean colorful towels in a tidy sunny living room"),
(43,"Уборщица","woman, 38 years old, European appearance, cleaner in a neat blue uniform with a mop in a bright glass hall, smiling")]),
("Производство, охрана, склад",[
(45,"Оператор станка","woman, 42 years old, Black, machine operator in safety glasses at a clean modern machine in a bright factory"),
(48,"Нефтяник","man, 40 years old, Central Asian appearance, oil field worker in a white helmet and orange overalls, pipes and valves behind, blue sky"),
(49,"Охранник","man, 38 years old, Latin American appearance, security guard in a neat plain dark blue uniform with a radio at a sunny building entrance, friendly"),
(44,"Кладовщик","woman, 39 years old, Middle Eastern appearance, warehouse keeper with a tablet between tall shelves with plain boxes, bright warehouse"),
(76,"Вышивальщица","woman, 52 years old, South Asian appearance, embroiderer stitching a floral ornament by hand on red fabric near a sunny window"),
(77,"Ковровщица","woman, 48 years old, Central Asian appearance, carpet weaver at a wooden loom with a colorful geometric carpet, sunny workshop")]),
("Земля и животные",[
(61,"Садовник","man, 55 years old, East Asian appearance, gardener with pruning shears among blooming rose bushes, sunny morning"),
(62,"Агроном","woman, 34 years old, European appearance, agronomist examining a green plant in a sunny field, tablet in her hand"),
(64,"Чабан","man, 58 years old, Central Asian appearance, shepherd with a wooden staff on a green mountain pasture, a flock of sheep behind, blue sky"),
(65,"Рабочий теплицы","man, 29 years old, Middle Eastern appearance, greenhouse worker holding a crate of ripe red tomatoes in a sunny greenhouse")])]
HAVE=[("Продавец",1,31),("Флорист",4,12),("Строитель",5,26),("Маляр",6,65),("Электрик",8,25),("Сантехник",9,35),("Водитель грузовика",14,24),("Повар",17,15),("Кондитер",19,4),("Бариста",21,53),("Директор",27,19),("Программист",28,29),("Мастер по ремонту телефонов",34,64),("Парикмахер",35,16),("Барбер",36,44),("Мастер маникюра",37,47),("Визажист",38,48),("Курьер",42,54),("Автослесарь",46,59),("Инженер",47,18),("Врач",50,27),("Стоматолог",52,68),("Фармацевт",53,67),("Ветеринар",54,76),("Учитель",55,28),("Тренер",57,69),("Тракторист-машинист",63,78),("Администратор гостиницы",70,75),("Швея",74,30),("Закройщик",75,50)]
P={x[0]:x for x in json.load(open('../wip/profpics.json'))}
n=100;out=[];M=[]
for name,L in G:
    I=[]
    for old,ru,en in L:
        n+=1; assert P[old][2]==ru,(old,ru,P[old]); I.append({'n':str(n),'ru':ru,'en':'A fictional '+en+'. '+ST}); M.append({'file':n,'src':'prof','prof':ru})
    out.append({'name':name,'items':I})
for ru,old,v in HAVE: assert P[old][2]==ru,(ru,P[old]); M.append({'file':v,'src':'video','prof':ru})
assert len({m['prof'] for m in M})==78==len(P)
V={q['n']:q['ru'] for b in json.load(open('word.json')) for q in b['items']}
json.dump({'G':out,'H':[[a,'%02d'%v,V['%02d'%v]] for a,_,v in sorted(HAVE,key=lambda t:t[2])]},open('prof.json','w'),ensure_ascii=False); json.dump(M,open('../wip/profmap.json','w'),ensure_ascii=False); print(n-100,len(HAVE))
