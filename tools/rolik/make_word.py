import json
src=open('make_prompts.py',encoding='utf8').read(); src=src[:src.index('n=sum(len(b[5])')]; ns={}; exec(src,ns); B,LEA,MAX,DIR,MAS,DOOR=[ns[k] for k in('B','LEA','MAX','DIR','MAS','DOOR')]
ST="Photorealistic cinematic film still, horizontal 16:9, 35mm lens. Bright, airy, joyful, rich clean colors, warm sunlight, natural skin, honest emotion, no posing. Not dark, not gloomy. Main subject in the center. No text, no letters, no numbers, no logos, no brand names, no license plates, no watermarks. Fictional adults only, not celebrities."
R="Use the attached image as reference. "
SAME=R+"Same woman, same face, same hair, same clothes. "
OVER={1:(R+"Same door. Close-up from behind the shoulder: a hand pushing this blue door open, a bright beam of warm sunlight bursts through the opening toward the camera.","02"),
5:(SAME+"Same kitchen, same cake. Close-up of her hands taking a photo of the cake with a smartphone, the cake with berries is in sharp focus. The phone is seen from behind, plain, without any logo.","04"),
6:(SAME+"Same kitchen. Close portrait, she is looking at a smartphone in her hand, surprised and very happy, sunny window behind her. The phone is seen from behind, plain, without any logo.","04"),
7:(SAME+"She stands in the sunny doorway of her home and hands a plain white cake box to a smiling couple in their late twenties. All three are happy.","04"),
20:("Use both attached images as reference. Same man and same woman, same faces, same clothes. They firmly shake hands and smile in a bright warehouse, stacks of plain cardboard boxes behind them.","13 и 19"),
35:(R+"Same man, same face, same clothes. In a bright home kitchen he is kneeling and fixing a pipe under the sink, the owner of the apartment stands next to him with a cup of tea, relaxed.","25"),
38:(SAME+"Now she is in her own small elegant pastry shop, standing behind a glass counter full of cakes, proud and happy, morning sunlight from the street. The sign above is plain and empty.","04"),
39:(R+"Same blue door, wide open with golden light inside. In front of it stands a group of ten adults of different ages, nationalities and professions: a pastry chef in an apron, a chef, a doctor, a builder in a hard hat, a truck driver, a businesswoman in a suit, a seamstress, a farmer, a traveler with a backpack, a programmer. They laugh together. Sunny morning, wide shot.","02"),
40:(R+"Same blue door, very wide shot. It stands wide open on a sunny empty city square, golden light pouring out, a lot of clean clear blue sky above the building, nobody around.","02")}
OK={2,4}
MINE={"1. ДВЕРЬ":"Зритель входит в мир ДайФу.","2. НАЧАЛА С НУЛЯ":"Лея печёт дома и получает первый заказ.","3. ПРАЗДНИК":"Торт купили на свадьбу. Нашли зал, ведущего, музыку, цветы.","4. ДЕЛО УЖЕ ЕСТЬ":"Ресторан и салон: заказов больше, порядок в одном пульте.","5. КРУПНЫЕ КОМПАНИИ":"Завод, склад, перевозчик: клиенты и партнёры напрямую.","6. ЛЮБАЯ ПРОФЕССИЯ":"Каждый находит своё место.","7. ВСЯ ЖИЗНЬ":"Машина, квартира, техника, ремонт, путешествия.","8. ДВЕРЬ ОТКРЫТА ДЛЯ ВСЕХ":"Лея уже в своей кондитерской. Все герои у двери."}
out=[];i=0
def item(ru,en,ref=''):
    global i; i+=1; en=en.strip(); return {'n':'%02d'%i,'ru':ru,'ref':ref,'ok':i in OK,'en':(en if en[-1]=='.' else en+'.')+' '+ST}
for name,t,v,c,sc,sh in B:
    L=[]
    for ru,en in sh:
        o=OVER.get(i+1); L.append(item(ru,o[0] if o else en,o[1] if o else ''))
    out.append({'part':1,'name':name.split('. ',1)[1],'note':MINE[name],'items':L})
A="A fictional "
X=[("СВОЁ ДЕЛО С НУЛЯ","Показываем: начать может каждый. Быстрые кадры после истории Леи.",[
("Мыло ручной работы",A+"woman, 33 years old, making colorful handmade soap at a table in her bright living room, small plain paper packages beside her."),
("Столяр в гараже",A+"man, 42 years old, sanding a beautiful wooden chair in a sunny home garage, wood shavings in the light."),
("Кофе на колёсах",A+"man, 26 years old, selling coffee from a small blue coffee cart in a green park, handing a plain cup to a smiling customer."),
("Барбер и первое кресло",A+"man, 30 years old, barber, proudly standing next to a single barber chair in his small new bright barbershop."),
("Уроки из дома",A+"woman, 36 years old, teaching a language by video call from a bright home desk with books and plants, laptop seen from behind."),
("Цветочный киоск",A+"woman, 24 years old, opening the shutters of her tiny flower kiosk on a sunny morning street, buckets of colorful flowers.")]),
("КРАСОТА, ОДЕЖДА, ПОДАРКИ","Салоны, магазины, украшения, подарки.",[
("Маникюр","Close-up of a nail master working on a client's hands in a bright beauty salon, both women smiling softly in the background blur."),
("Макияж перед праздником",A+"makeup artist, woman, 35 years old, doing makeup for a bride in a white robe near a big sunny window."),
("Магазин одежды","Two adult friends choosing colorful dresses in a bright clothing store, laughing in front of a mirror."),
("Ателье","A tailor, man, 52 years old, measuring a jacket on an adult client in a bright atelier with rolls of colorful fabric."),
("Ювелир",A+"jeweler, man, 47 years old, holding a sparkling ring with tweezers at a bright workbench, close-up."),
("Подарок","A woman, 40 years old, opening a gift box with a ribbon, happy surprise, friends around her in a sunny room.")]),
("ЕДА, ОТДЫХ, ВСТРЕЧИ","Кафе, доставка, концерты, друзья.",[
("Бариста",A+"barista, woman, 28 years old, pouring latte art in a sunny modern coffee shop."),
("Доставка на велосипеде",A+"courier, man, 25 years old, riding a bicycle with a plain blue delivery bag along a sunny green street, smiling."),
("Большой стол","Ten adults of different ages sharing a festive lunch at a long table in a sunny garden, big dishes with rice, vegetables and bread."),
("Концерт","A happy crowd of adults dancing at an outdoor music festival at golden sunset, singer on the stage, confetti in the air."),
("Боулинг с друзьями","Four adult friends celebrating a strike in a colorful bowling alley, jumping and laughing."),
("Видеозвонок родным",A+"woman, 65 years old, laughing during a video call on a tablet seen from behind, sitting in a cozy sunny kitchen.")]),
("АВТО, ДОМ, РЕМОНТ","Сервис, поездки, жильё, мебель, техника.",[
("Автосервис",A+"mechanic, man, 39 years old, working under the open hood of a car without badges in a clean bright garage."),
("Попутчики","Four adult friends traveling in a car with open windows along a sea road, wind in their hair, laughing."),
("Просмотр дома","A real estate agent, woman, 37 years old, showing a bright new house with a garden to a happy couple, handing them keys."),
("Дизайнер интерьера","An interior designer, man, 34 years old, choosing color samples with a client in a bright half-finished living room."),
("Новая мебель","A couple in their thirties placing a yellow armchair in a bright new living room, laughing."),
("Ремонт телефона","Close-up of a repair master's hands fixing an open smartphone with small tools on a bright clean table."),
("Маляр красит стену",A+"painter, woman, 31 years old, painting a wall sunny yellow with a roller, happy, protective overalls."),
("Свой сад","An adult couple in their fifties planting flowers in the garden of their house on a sunny morning.")]),
("ЗДОРОВЬЕ, СПОРТ, УЧЁБА","Врачи, тренировки, занятия для взрослых.",[
("Аптека",A+"pharmacist, woman, 44 years old, helping an elderly customer in a bright modern pharmacy, plain boxes on shelves."),
("Стоматолог",A+"dentist, man, 38 years old, and a smiling adult patient in a bright modern dental office."),
("Тренер в зале","A fitness coach, woman, 32 years old, supporting an adult man who lifts dumbbells in a sunny gym."),
("Футбол во дворе","A mixed team of adult friends celebrating a goal on a green football field, sunny day."),
("Урок гитары","A guitar teacher, man, 50 years old, and an adult student playing guitars together in a sunny room."),
("Танцы","An adult couple learning to dance in a bright studio with large mirrors, laughing.")]),
("ПУТЕШЕСТВИЯ, ЖИВОТНЫЕ, СОСЕДИ","Дорога, море, питомцы, помощь друг другу.",[
("У моря","A couple in their forties walking barefoot along a sunny turquoise beach, hats in their hands, view from the front."),
("Аэропорт",A+"woman, 35 years old, with a yellow suitcase in a bright airport terminal, looking at a plane through a huge window, excited."),
("Уютная гостиница","The owner of a small hotel, man, 58 years old, warmly welcoming two guests with suitcases at a bright reception."),
("Ветеринар",A+"veterinarian, woman, 36 years old, holding a calm ginger cat in a bright clinic, the owner smiles nearby."),
("Соседи помогают","Two adult neighbors carrying a sofa together into a sunny house entrance, laughing.") ]),
("КОМПАНИИ И ПАРТНЁРЫ","Для крупных компаний и фермеров.",[
("Поле и техника",A+"farmer, man, 48 years old, standing next to a tractor without badges in a golden wheat field, sunny day."),
("Стройматериалы","A manager in a hard hat, woman, 40 years old, checking stacks of bricks and timber in a sunny building supplies yard."),
("Переговоры","Five adults in business clothes of different nationalities having a friendly meeting at a table in a sunny glass office, city outside.")])]
for name,note,L in X: out.append({'part':2,'name':name,'note':note,'items':[item(*q) for q in L]})
print(i,[len(o['items']) for o in out]); json.dump(out,open('word.json','w',encoding='utf8'),ensure_ascii=False)
