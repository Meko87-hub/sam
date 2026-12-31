/* Вопросы объявлений. У каждой полки свой короткий опросник: человек отвечает касаниями, а не печатает.
   Виды вопросов: pick — выбор из списка; pick + dep — список зависит от прошлого ответа (марка → модель);
   year — год; color — цвет; num — число с единицей; price — цена с валютой; place — район с подсказками; city — город.
   Чтобы добавить опросник: запись в FORMS и строка в BY (название сообщества → опросник). */
(function () {
  'use strict';
  /* Марки и модели легковых и внедорожников. Первые двенадцать марок — ходовые: их показываем кнопками сразу, остальные дописываются по буквам. */
  var CARS = {
    'Toyota': ['Camry', 'Corolla', 'Land Cruiser', 'Land Cruiser Prado', 'Highlander', 'RAV4', 'Avalon', 'Hilux', 'Fortuner', 'Yaris', 'Prius', 'Sienna', 'Sequoia', 'Tundra', '4Runner', 'Venza', 'Alphard', 'Hiace', 'C-HR', 'Crown', 'Tacoma', 'FJ Cruiser', 'Mark II', 'Rush', 'Corolla Cross'],
    'Hyundai': ['Elantra', 'Sonata', 'Accent', 'Tucson', 'Santa Fe', 'Creta', 'Palisade', 'Grandeur', 'Starex', 'Porter', 'Solaris', 'Kona', 'Venue', 'Azera', 'i30', 'Staria', 'Ioniq'],
    'Kia': ['Rio', 'Cerato', 'K5', 'Optima', 'Sportage', 'Sorento', 'Seltos', 'Carnival', 'Mohave', 'Picanto', 'Soul', 'K7', 'K8', 'K9', 'Stinger', 'Telluride', 'Bongo'],
    'Lexus': ['ES', 'IS', 'GS', 'LS', 'RX', 'NX', 'GX', 'LX', 'UX', 'RC', 'LC'],
    'Nissan': ['Altima', 'Sunny', 'Maxima', 'X-Trail', 'Patrol', 'Qashqai', 'Juke', 'Pathfinder', 'Navara', 'Teana', 'Sentra', 'Tiida', 'Almera', 'Murano', 'Rogue', 'Armada', 'Kicks', 'Note', 'Leaf'],
    'Mercedes-Benz': ['C-Класс', 'E-Класс', 'S-Класс', 'A-Класс', 'CLA', 'CLS', 'GLA', 'GLB', 'GLC', 'GLE', 'GLS', 'G-Класс', 'ML', 'GL', 'V-Класс', 'Vito', 'Sprinter', 'Maybach'],
    'BMW': ['1 серии', '2 серии', '3 серии', '4 серии', '5 серии', '6 серии', '7 серии', '8 серии', 'X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7', 'M3', 'M5', 'i3', 'iX'],
    'Chevrolet': ['Cobalt', 'Lacetti', 'Malibu', 'Captiva', 'Tahoe', 'Spark', 'Nexia', 'Onix', 'Tracker', 'Cruze', 'Aveo', 'Equinox', 'Traverse', 'Suburban', 'Camaro', 'Niva', 'Damas', 'Labo', 'Gentra', 'Matiz'],
    'Mitsubishi': ['Lancer', 'Pajero', 'Pajero Sport', 'Outlander', 'L200', 'ASX', 'Galant', 'Eclipse Cross', 'Montero', 'Delica'],
    'Honda': ['Accord', 'Civic', 'CR-V', 'HR-V', 'Pilot', 'Odyssey', 'Fit', 'City', 'Insight', 'Ridgeline'],
    'Volkswagen': ['Polo', 'Jetta', 'Passat', 'Tiguan', 'Touareg', 'Golf', 'Transporter', 'Caddy', 'Teramont', 'Arteon', 'Bora', 'Multivan', 'ID.4', 'ID.6'],
    'Lada': ['2101–2106', '2107', '2109', '21099', '2110', '2112', '2114', '2115', 'Priora', 'Kalina', 'Granta', 'Vesta', 'Largus', 'XRAY', 'Niva', 'Niva Travel'],
    'Audi': ['A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'Q3', 'Q5', 'Q7', 'Q8', 'TT', 'e-tron'],
    'Mazda': ['2', '3', '6', 'CX-3', 'CX-30', 'CX-5', 'CX-7', 'CX-9', 'CX-90', 'MX-5', 'BT-50'],
    'Ford': ['Focus', 'Fusion', 'Mondeo', 'Fiesta', 'Explorer', 'Escape', 'Edge', 'Expedition', 'Kuga', 'F-150', 'Ranger', 'Transit', 'Mustang', 'Bronco'],
    'Opel': ['Astra', 'Vectra', 'Insignia', 'Zafira', 'Corsa', 'Omega', 'Mokka', 'Meriva', 'Vivaro'],
    'Daewoo': ['Nexia', 'Matiz', 'Gentra', 'Lacetti', 'Damas', 'Tico', 'Espero', 'Leganza'],
    'Ravon': ['Nexia R3', 'R2', 'R4', 'Gentra', 'Matiz'],
    'Infiniti': ['Q50', 'Q60', 'Q70', 'QX50', 'QX55', 'QX56', 'QX60', 'QX70', 'QX80', 'FX35', 'G35'],
    'Land Rover': ['Range Rover', 'Range Rover Sport', 'Range Rover Velar', 'Range Rover Evoque', 'Discovery', 'Discovery Sport', 'Defender', 'Freelander'],
    'Porsche': ['Cayenne', 'Macan', 'Panamera', '911', 'Taycan', 'Cayman', 'Boxster'],
    'Subaru': ['Forester', 'Outback', 'Legacy', 'Impreza', 'XV', 'WRX', 'Tribeca'],
    'Suzuki': ['Vitara', 'Grand Vitara', 'Swift', 'Jimny', 'SX4', 'Baleno', 'Ertiga', 'Alto'],
    'Skoda': ['Octavia', 'Rapid', 'Superb', 'Fabia', 'Kodiaq', 'Karoq', 'Yeti'],
    'Volvo': ['S60', 'S80', 'S90', 'XC40', 'XC60', 'XC70', 'XC90', 'V40'],
    'Renault': ['Logan', 'Sandero', 'Duster', 'Megane', 'Fluence', 'Kaptur', 'Arkana', 'Koleos', 'Symbol'],
    'Peugeot': ['206', '207', '301', '307', '308', '406', '407', '408', '508', '2008', '3008', '5008', 'Partner'],
    'Cadillac': ['Escalade', 'CTS', 'ATS', 'XT5', 'XT6', 'SRX', 'CT5'],
    'Genesis': ['G70', 'G80', 'G90', 'GV70', 'GV80'],
    'Jaguar': ['XE', 'XF', 'XJ', 'F-Pace', 'E-Pace', 'F-Type'],
    'Dodge': ['Charger', 'Challenger', 'Durango', 'Ram', 'Journey', 'Caravan'],
    'Jeep': ['Grand Cherokee', 'Cherokee', 'Wrangler', 'Compass', 'Renegade', 'Gladiator'],
    'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck'],
    'Geely': ['Coolray', 'Atlas', 'Atlas Pro', 'Monjaro', 'Tugella', 'Emgrand', 'Okavango', 'Preface'],
    'Chery': ['Tiggo 2', 'Tiggo 4', 'Tiggo 7', 'Tiggo 7 Pro', 'Tiggo 8', 'Tiggo 8 Pro', 'Arrizo 5', 'Arrizo 6', 'Arrizo 8'],
    'Haval': ['Jolion', 'F7', 'F7x', 'H2', 'H5', 'H6', 'H9', 'M6', 'Dargo'],
    'BYD': ['Song Plus', 'Song Pro', 'Han', 'Tang', 'Qin Plus', 'Yuan Plus', 'Seal', 'Dolphin', 'Destroyer 05', 'Chazor'],
    'Changan': ['CS35 Plus', 'CS55 Plus', 'CS75 Plus', 'CS85', 'CS95', 'Alsvin', 'Eado', 'UNI-K', 'UNI-T', 'UNI-V'],
    'JAC': ['J7', 'JS4', 'JS6', 'S3', 'S5', 'T6', 'T8'],
    'Great Wall': ['Hover', 'Wingle', 'Poer', 'Safe'],
    'Hongqi': ['H5', 'H9', 'HS5', 'HS7', 'E-HS9'],
    'Exeed': ['LX', 'TXL', 'VX', 'RX'],
    'Jetour': ['X70', 'X70 Plus', 'X90', 'Dashing', 'T2'],
    'Zeekr': ['001', '007', '009', 'X'],
    'Li Auto': ['L6', 'L7', 'L8', 'L9', 'Mega'],
    'УАЗ': ['Patriot', 'Hunter', 'Pickup', '469', 'Буханка'],
    'ГАЗ': ['Волга 2410', 'Волга 3102', 'Волга 3110', 'Волга 31105', 'Соболь', 'Газель'],
    'Isuzu': ['D-Max', 'MU-X', 'Trooper', 'Rodeo'],
    'Fiat': ['Albea', 'Doblo', 'Punto', 'Linea', '500', 'Ducato'],
    'Citroen': ['C3', 'C4', 'C5', 'C-Elysee', 'Berlingo'],
    'Bentley': ['Continental', 'Bentayga', 'Flying Spur'],
    'Москвич': ['412', '2140', '2141', '3'],
    /* Германия, Италия, Британия, Франция, Швеция, Чехия, Испания */
    'Mini': ['Cooper', 'Countryman', 'Clubman'], 'Smart': ['Fortwo', 'Forfour', '#1'], 'Alfa Romeo': ['Giulia', 'Stelvio', '159', 'Giulietta'], 'Ferrari': ['488', 'F8', 'Roma', 'Portofino', 'SF90', 'Purosangue'], 'Lamborghini': ['Urus', 'Huracan', 'Aventador'], 'Maserati': ['Ghibli', 'Levante', 'Quattroporte', 'Grecale'],
    'Rolls-Royce': ['Ghost', 'Phantom', 'Cullinan', 'Wraith'], 'Aston Martin': ['DB11', 'DBX', 'Vantage'], 'McLaren': [], 'Seat': ['Leon', 'Ibiza', 'Ateca'], 'Saab': ['9-3', '9-5'], 'Dacia': ['Logan', 'Duster', 'Sandero'],
    /* США */
    'GMC': ['Yukon', 'Sierra', 'Terrain', 'Acadia'], 'Lincoln': ['Navigator', 'Aviator', 'MKZ', 'Continental'], 'Chrysler': ['300C', 'Pacifica', 'Voyager'], 'Buick': ['Enclave', 'Encore', 'Regal', 'LaCrosse'], 'Hummer': ['H2', 'H3', 'EV'], 'Pontiac': ['Vibe', 'G6'], 'Acura': ['MDX', 'RDX', 'TLX', 'ILX'], 'Ram': ['1500', '2500'],
    /* Япония и Южная Корея */
    'Daihatsu': ['Terios', 'Mira', 'Move'], 'Datsun': ['on-DO', 'mi-DO'], 'Scion': ['tC', 'xB'], 'SsangYong': ['Actyon', 'Kyron', 'Rexton', 'Korando', 'Tivoli', 'Musso'], 'Renault Samsung': ['SM3', 'SM5', 'SM6', 'QM5', 'QM6'],
    /* Китай */
    'Tank': ['300', '400', '500', '700'], 'Omoda': ['C5', 'S5'], 'Jaecoo': ['J7', 'J8'], 'Kaiyi': ['E5', 'X3', 'X7'], 'GAC': ['GS3', 'GS4', 'GS8', 'GN8', 'Empow'], 'BAIC': ['X35', 'X55', 'X7', 'BJ40', 'U5'], 'Dongfeng': ['AX7', '580', 'Shine', 'Aeolus'], 'FAW': ['Bestune T77', 'Bestune B70', 'Besturn X80', 'V5'], 'Lifan': ['Solano', 'X50', 'X60', 'X70', 'Smily'], 'MG': ['ZS', 'HS', '5', '6', 'RX5'], 'Lynk & Co': ['01', '03', '05', '09'],
    'Voyah': ['Free', 'Dream', 'Passion'], 'Nio': ['ES6', 'ES8', 'ET5', 'ET7'], 'Xpeng': ['P7', 'G6', 'G9'], 'Avatr': ['11', '12'], 'Aito': ['M5', 'M7', 'M9'], 'Denza': ['D9', 'N7'], 'Leapmotor': ['C01', 'C11', 'T03'], 'Wuling': ['Hongguang Mini', 'Almaz'], 'Xiaomi': ['SU7'], 'Haima': ['M3', 'S5', '7'], 'Zotye': ['T600', 'Z300'], 'Brilliance': ['V5', 'H530'], 'Roewe': ['RX5', 'i5'],
    /* СНГ */
    'ЗАЗ': ['968 Запорожец', 'Таврия', 'Sens', 'Chance'], 'Иж': ['2125', '2126 Ода', '2717']
  };
  /* Марки и модели для остальных полок продажи: ключ — название полки. Модели есть не у всех: тогда модель пишут сами. */
  var MAKES = {
    'Грузовые и автобусы': { 'КамАЗ': ['4308', '43118', '5320', '53212', '5410', '5490', '5511', '55111', '6520', '65115', '65116', '65117'], 'МАЗ': ['4370', '5336', '5340', '5440', '5516', '5551', '6312', '6430', '6501'], 'ГАЗ': ['Газель', 'Газель Next', 'Газель Бизнес', 'Соболь', 'Валдай', 'Газон Next', '3307', '3309', '53'], 'ЗИЛ': ['130', '131', '4331', '5301 Бычок'], 'Урал': ['4320', '5557', 'Next'],
      'MAN': ['TGA', 'TGS', 'TGX', 'TGL', 'TGM'], 'Mercedes-Benz': ['Actros', 'Axor', 'Atego', 'Arocs', 'Sprinter', 'Vito'], 'Volvo': ['FH', 'FM', 'FL', 'FMX'], 'Scania': ['P', 'G', 'R', 'S'], 'DAF': ['XF', 'CF', 'LF'], 'Iveco': ['Daily', 'Eurocargo', 'Stralis', 'Trakker'], 'Renault': ['Premium', 'Magnum', 'Kerax', 'Master'],
      'Howo': ['A7', 'T5G', 'TX', 'ZZ3257', 'ZZ3327', 'ZZ4257'], 'Shacman': ['F2000', 'F3000', 'X3000', 'X5000'], 'FAW': ['J5', 'J6', 'J7', 'Tiger V'], 'Dongfeng': ['DFL', 'KC', 'Captain'], 'Foton': ['Auman', 'Aumark', 'Ollin', 'Tunland'], 'JAC': ['N56', 'N75', 'N120', 'Sunray'],
      'Isuzu': ['ELF', 'NPR', 'NQR', 'FVR', 'Forward', 'Giga'], 'Hino': ['300', '500', '700'], 'Hyundai': ['Porter', 'HD65', 'HD72', 'HD78', 'HD120', 'County', 'Universe', 'Starex'], 'Kia': ['Bongo', 'Granbird'], 'Toyota': ['Hiace', 'Coaster', 'Dyna', 'Hilux'], 'Ford': ['Transit', 'Cargo'], 'Volkswagen': ['Transporter', 'Crafter', 'Caravelle'], 'Yutong': [], 'ПАЗ': ['3205', '4234', 'Vector'], 'Mitsubishi': ['Canter', 'Fuso'] },
    'Мото и вело': { 'Honda': [], 'Yamaha': [], 'Suzuki': [], 'Kawasaki': [], 'BMW': [], 'Harley-Davidson': [], 'Ducati': [], 'KTM': [], 'Bajaj': [], 'Lifan': [], 'Zongshen': [], 'Racer': [], 'ИЖ': ['Планета', 'Юпитер'], 'Минск': [], 'Урал': [], 'Восход': [], 'Stels': [], 'Forward': [], 'Giant': [], 'Merida': [], 'Trek': [], 'Kugoo': [], 'Xiaomi': [], 'Ninebot': [] },
    'Спецтехника': { 'Caterpillar': [], 'Komatsu': [], 'JCB': [], 'Hitachi': [], 'XCMG': [], 'Sany': [], 'Zoomlion': [], 'Hyundai': [], 'Volvo': [], 'Liebherr': [], 'Doosan': [], 'Bobcat': [], 'SDLG': [], 'LiuGong': [], 'Shantui': [], 'МТЗ': ['80', '82', '892', '1221', '1523'], 'ЮМЗ': [], 'John Deere': [], 'New Holland': [], 'Case': [], 'Claas': [], 'КамАЗ': [], 'ЧТЗ': [] },
    'Прицепы': { 'Schmitz': [], 'Krone': [], 'Kögel': [], 'Wielton': [], 'Kässbohrer': [], 'МАЗ': [], 'НефАЗ': [], 'Тонар': [], 'СЗАП': [], 'ОдАЗ': [], 'Курганские прицепы': [] },
    'Электромобили': { 'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X'], 'BYD': ['Song Plus', 'Han', 'Tang', 'Qin Plus', 'Yuan Plus', 'Seal', 'Dolphin'], 'Zeekr': ['001', '007', '009', 'X'], 'Li Auto': ['L6', 'L7', 'L8', 'L9'], 'Toyota': ['Prius', 'bZ4X', 'Camry Hybrid', 'RAV4 Hybrid'], 'Lexus': ['RX Hybrid', 'NX Hybrid', 'ES Hybrid', 'UX 300e'], 'Hyundai': ['Ioniq 5', 'Ioniq 6', 'Kona Electric', 'Sonata Hybrid'], 'Kia': ['EV6', 'EV9', 'Niro'], 'Nissan': ['Leaf', 'Ariya'], 'Volkswagen': ['ID.3', 'ID.4', 'ID.6'], 'Mercedes-Benz': ['EQC', 'EQE', 'EQS'], 'BMW': ['i3', 'i4', 'iX', 'iX3'], 'Audi': ['e-tron', 'Q4 e-tron'], 'Changan': ['Deepal', 'Lumin'], 'Geely': ['Geometry C', 'Galaxy'], 'Hongqi': ['E-HS9', 'E-QM5'], 'Xiaomi': ['SU7'], 'Nio': [], 'Xpeng': [], 'Avatr': [], 'Voyah': [], 'Chery': ['eQ', 'Tiggo 8 Pro e+'] }
  };
  var CUR = ['TMT', 'USD', 'EUR', 'RUB', 'KZT', 'UZS', 'AZN', 'TRY', 'CNY', 'AED', 'KGS', 'TJS', 'BYN', 'AMD', 'GEL'];
  var COLORS = [['Белый', '#F8FAFC'], ['Чёрный', '#111827'], ['Серебристый', '#C0C7D1'], ['Серый', '#6B7280'], ['Синий', '#2563EB'], ['Голубой', '#7DD3FC'], ['Красный', '#DC2626'], ['Бордовый', '#7F1D1D'], ['Зелёный', '#16A34A'], ['Бежевый', '#E7D7B9'], ['Коричневый', '#7C4A21'], ['Золотистый', '#D4AF37'], ['Жёлтый', '#FACC15'], ['Оранжевый', '#F97316'], ['Фиолетовый', '#7C3AED'], ['Розовый', '#F472B6']];
  var CITIES = ['Ашхабад', 'Аркадаг', 'Мары', 'Туркменабат', 'Дашогуз', 'Балканабат', 'Туркменбаши', 'Аваза', 'Теджен', 'Байрамали', 'Сердар', 'Керки', 'Бюзмеин'];
  var COND = ['Новое', 'Как новое', 'Хорошее', 'Требует ремонта'], REPAIR = ['Евроремонт', 'Хороший ремонт', 'Обычный', 'Без ремонта'], OWNER = { k: 'Кто вы', q: 'Кто подаёт объявление?', t: 'pick', i: 'user', o: ['Хозяин', 'Родственник хозяина'], hint: 'Здесь объявления только напрямую от хозяев. Посредников участники отмечают, и такие объявления скрываются.' };
  /* Обмен и рассрочка — то, о чём покупатель машины спрашивает первым делом. Деньги идут напрямую между людьми, приложение в них не участвует. */
  var SWAP = { k: 'Обмен', q: 'Рассматриваете обмен?', t: 'pick', i: 'coin', o: ['Без обмена', 'Обмен возможен', 'Обмен с моей доплатой', 'Обмен с вашей доплатой', 'Только обмен'], hint: 'Обмен — когда вместо денег или вместе с ними вы готовы взять другой автомобиль.' };
  var LOAN = { k: 'Кредит', q: 'Продаёте в кредит или рассрочку?', t: 'pick', i: 'coin', o: ['Только полная оплата', 'Возможна рассрочка', 'Возможен кредит'], hint: 'Условия вы обсуждаете с покупателем напрямую. Приложение денег не принимает и кредитов не выдаёт.' };
  function P(q, unit) { return { k: 'Цена', q: q || 'Какая цена?', t: 'price', i: 'coin', unit: unit || '' }; }
  var AREA = { k: 'Район', q: 'В каком районе?', t: 'place', i: 'pin' };
  var FORMS = {
    car: { head: function (a) { return [a['Марка'], a['Модель']].filter(Boolean).join(' ') + (a['Год'] ? ', ' + a['Год'] : ''); }, q: [
      { k: 'Кузов', q: 'Какой кузов?', t: 'pick', i: 'car', o: ['Седан', 'Внедорожник', 'Кроссовер', 'Хэтчбек', 'Универсал', 'Минивэн', 'Пикап', 'Купе'] },
      { k: 'Марка', q: 'Какая марка?', t: 'pick', i: 'tag', o: Object.keys(CARS), other: 1 },
      { k: 'Модель', q: 'Какая модель?', t: 'pick', i: 'tag', dep: 'Марка', map: CARS, other: 1 },
      { k: 'Год', q: 'Какой год выпуска?', t: 'year', i: 'cal' },
      { k: 'Цвет', q: 'Какой цвет?', t: 'color', i: 'drop' },
      { k: 'Пробег', q: 'Какой пробег?', t: 'num', i: 'gauge', units: ['км', 'миль'], ph: 'Например: 120000' },
      { k: 'Коробка', q: 'Какая коробка передач?', t: 'pick', i: 'gear', o: ['Автомат', 'Механика', 'Вариатор', 'Робот'] },
      { k: 'Топливо', q: 'На чём ездит?', t: 'pick', i: 'fuel', o: ['Бензин', 'Дизель', 'Газ', 'Гибрид', 'Электро'] },
      { k: 'Состояние', q: 'В каком состоянии?', t: 'pick', i: 'check', o: ['Отличное', 'Хорошее', 'Требует ремонта', 'После аварии'] },
      { k: 'Торг', q: 'Торг возможен?', t: 'pick', i: 'coin', o: ['Торг возможен', 'Без торга'] }, SWAP, LOAN,
      P('За сколько продаёте?') ] },
    vehicle: { head: function (a) { return [a['Марка'], a['Год']].filter(Boolean).join(', '); }, q: [
      { k: 'Марка', q: 'Какая марка?', t: 'pick', i: 'tag', o: Object.keys(MAKES['Грузовые и автобусы']), other: 1 }, { k: 'Модель', q: 'Какая модель?', t: 'pick', i: 'tag', dep: 'Марка', map: MAKES['Грузовые и автобусы'], other: 1 },
      { k: 'Год', q: 'Какой год выпуска?', t: 'year', i: 'cal' },
      { k: 'Пробег', q: 'Какой пробег?', t: 'num', i: 'gauge', units: ['км', 'миль'] },
      { k: 'Состояние', q: 'В каком состоянии?', t: 'pick', i: 'check', o: ['Отличное', 'Хорошее', 'Требует ремонта'] }, P('За сколько продаёте?') ] },
    flat: { head: function (a) { return (a['Комнат'] ? a['Комнат'] + '-комн. ' : '') + 'квартира' + (a['Площадь'] ? ', ' + a['Площадь'] : ''); }, q: [
      OWNER, { k: 'Комнат', q: 'Сколько комнат?', t: 'pick', i: 'home', o: ['1', '2', '3', '4', '5 и больше'] },
      { k: 'Площадь', q: 'Какая площадь?', t: 'num', i: 'ruler', units: ['м²'] }, { k: 'Этаж', q: 'Какой этаж?', t: 'pick', i: 'stairs', o: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', 'Выше 12'] },
      { k: 'Ремонт', q: 'Какой ремонт?', t: 'pick', i: 'brush', o: REPAIR }, { k: 'Мебель', q: 'С мебелью?', t: 'pick', i: 'sofa', o: ['С мебелью', 'Частично', 'Без мебели'] }, AREA, P('За сколько продаёте?') ] },
    house: { head: function (a) { return 'Дом' + (a['Комнат'] ? ', ' + a['Комнат'] + ' комн.' : '') + (a['Участок'] ? ', участок ' + a['Участок'] : ''); }, q: [
      OWNER, { k: 'Комнат', q: 'Сколько комнат?', t: 'pick', i: 'home', o: ['2', '3', '4', '5', '6', '7 и больше'] }, { k: 'Площадь', q: 'Площадь дома?', t: 'num', i: 'ruler', units: ['м²'] },
      { k: 'Участок', q: 'Какой участок?', t: 'num', i: 'ruler', units: ['соток', 'м²'] }, { k: 'Ремонт', q: 'Какой ремонт?', t: 'pick', i: 'brush', o: REPAIR }, AREA, P('За сколько продаёте?') ] },
    land: { head: function (a) { return 'Участок' + (a['Площадь'] ? ' ' + a['Площадь'] : ''); }, q: [
      OWNER, { k: 'Площадь', q: 'Какая площадь?', t: 'num', i: 'ruler', units: ['соток', 'га', 'м²'] }, { k: 'Назначение', q: 'Для чего участок?', t: 'pick', i: 'check', o: ['Под дом', 'Под дачу', 'Под сад и огород', 'Под дело'] }, AREA, P('За сколько продаёте?') ] },
    commerce: { head: function (a) { return (a['Вид'] || 'Помещение') + (a['Площадь'] ? ', ' + a['Площадь'] : ''); }, q: [
      OWNER, { k: 'Вид', q: 'Что за помещение?', t: 'pick', i: 'home', o: ['Магазин', 'Офис', 'Склад', 'Кафе', 'Цех', 'Салон', 'Другое'] }, { k: 'Площадь', q: 'Какая площадь?', t: 'num', i: 'ruler', units: ['м²'] }, AREA, P() ] },
    rent: { head: function (a) { return (a['Что сдаёте'] || 'Жильё') + (a['Комнат'] ? ', ' + a['Комнат'] + ' комн.' : '') + (a['Срок'] ? ', ' + a['Срок'].toLowerCase() : ''); }, q: [
      OWNER, { k: 'Что сдаёте', q: 'Что сдаёте?', t: 'pick', i: 'home', o: ['Квартира', 'Дом', 'Комната', 'Офис', 'Магазин'] }, { k: 'Комнат', q: 'Сколько комнат?', t: 'pick', i: 'home', o: ['1', '2', '3', '4', '5 и больше'] },
      { k: 'Срок', q: 'На какой срок?', t: 'pick', i: 'cal', o: ['Надолго', 'На несколько месяцев', 'Посуточно'] }, { k: 'Мебель', q: 'С мебелью?', t: 'pick', i: 'sofa', o: ['С мебелью', 'Частично', 'Без мебели'] },
      { k: 'Для кого', q: 'Кому сдаёте?', t: 'pick', i: 'user', o: ['Семье', 'Студентам', 'Командировочным', 'Всем'] }, AREA, P('Сколько стоит?') ] },
    wanthome: { head: function (a) { return (a['Нужно'] || 'Ищу жильё') + (a['Что ищу'] ? ': ' + a['Что ищу'].toLowerCase() : ''); }, q: [
      { k: 'Нужно', q: 'Что нужно?', t: 'pick', i: 'check', o: ['Куплю', 'Сниму надолго', 'Сниму посуточно'] }, { k: 'Что ищу', q: 'Что ищете?', t: 'pick', i: 'home', o: ['Квартиру', 'Дом', 'Комнату', 'Участок', 'Помещение'] },
      { k: 'Комнат', q: 'Сколько комнат?', t: 'pick', i: 'home', o: ['1', '2', '3', '4 и больше', 'Не важно'] }, AREA, P('Какой у вас бюджет?') ] },
    ride: { head: function (a) { return [a['Откуда'], a['Куда']].filter(Boolean).map(function (v) { return String(v).split(',').pop().trim(); }).join(' → ') + (a['Когда'] ? ', ' + a['Когда'].toLowerCase() : ''); }, q: [
      { k: 'Я', q: 'Вы водитель или пассажир?', t: 'pick', i: 'user', o: ['Водитель: есть места', 'Пассажир: ищу место'] },
      { k: 'Откуда', q: 'Откуда едете?', t: 'point', i: 'pin' }, { k: 'Куда', q: 'Куда едете?', t: 'point', i: 'pin' },
      { k: 'Когда', q: 'Когда?', t: 'pick', i: 'cal', o: ['Сегодня', 'Завтра', 'Послезавтра', 'В выходные', 'Каждый день', 'По договорённости'] }, { k: 'Время', q: 'В какое время?', t: 'pick', i: 'clock', o: ['Рано утром', 'Утром', 'Днём', 'Вечером', 'Ночью', 'Любое'] },
      { k: 'Мест', q: 'Сколько мест?', t: 'pick', i: 'user', o: ['1', '2', '3', '4'] }, { k: 'Багаж', q: 'Багаж?', t: 'pick', i: 'bag', o: ['Без багажа', 'Небольшая сумка', 'Большой багаж'] }, P('Сколько с человека на бензин?', 'с человека') ] },
    jobseek: { head: function (a, s) { var p = String(a['Профессии'] || '').split(', ').filter(Boolean); return 'Ищу работу: ' + (p.length ? p.slice(0, 2).join(', ').toLowerCase() + (p.length > 2 ? ' и ещё ' + (p.length - 2) : '') : s.toLowerCase()); }, q: [
      { k: 'Профессии', q: 'Кем вы можете работать?', t: 'profs', i: 'user', max: 10, main: 3, hint: 'До 10 профессий. Первые три — основные: по ним вас найдут в первую очередь.' },
      { k: 'Опыт', q: 'Какой у вас опыт?', t: 'pick', i: 'check', o: ['Без опыта', 'До 1 года', '1–3 года', '3–5 лет', 'Больше 5 лет'] }, { k: 'График', q: 'Какой график подходит?', t: 'pick', i: 'clock', o: ['Полный день', 'Неполный день', 'Сменный', 'Удалённо', 'Разовая работа'] },
      { k: 'Образование', q: 'Образование?', t: 'pick', i: 'cap', o: ['Среднее', 'Среднее специальное', 'Высшее', 'Учусь'] }, AREA, P('Какую зарплату хотите?', 'в месяц') ] },
    joboffer: { head: function (a, s) { return (a['Кто нужен'] || 'Нужен сотрудник') + ' · ' + s.toLowerCase(); }, q: [
      { k: 'Кто нужен', q: 'Кого ищете?', t: 'profs', i: 'user', max: 1, hint: 'Одна вакансия — одна профессия. Для другой профессии подайте отдельное объявление.' }, { k: 'Опыт', q: 'Какой нужен опыт?', t: 'pick', i: 'check', o: ['Можно без опыта', 'От 1 года', 'От 3 лет', 'От 5 лет'] },
      { k: 'График', q: 'Какой график?', t: 'pick', i: 'clock', o: ['Полный день', 'Неполный день', 'Сменный', 'Удалённо', 'Разовая работа'] }, AREA, P('Какая зарплата?', 'в месяц') ] },
    phone: { head: function (a) { return [a['Марка'], a['Модель']].filter(Boolean).join(' ') || 'Телефон'; }, q: [
      { k: 'Марка', q: 'Какая марка?', t: 'pick', i: 'tag', o: ['Apple', 'Samsung', 'Xiaomi', 'Huawei', 'Honor', 'Oppo', 'Realme', 'Vivo', 'Tecno', 'Infinix', 'Google', 'Nokia'], other: 1 }, { k: 'Модель', q: 'Какая модель?', t: 'text', i: 'tag', ph: 'Например: iPhone 13' },
      { k: 'Память', q: 'Сколько памяти?', t: 'pick', i: 'chip', o: ['32 ГБ', '64 ГБ', '128 ГБ', '256 ГБ', '512 ГБ', '1 ТБ'] }, { k: 'Состояние', q: 'В каком состоянии?', t: 'pick', i: 'check', o: COND }, { k: 'Цвет', q: 'Какой цвет?', t: 'color', i: 'drop' }, P('За сколько продаёте?') ] },
    clothes: { head: function (a, s) { return (a['Что'] || s) + (a['Размер'] ? ', ' + a['Размер'] : ''); }, q: [
      { k: 'Что', q: 'Что продаёте?', t: 'text', i: 'tag', ph: 'Например: зимняя куртка' }, { k: 'Размер', q: 'Какой размер?', t: 'pick', i: 'ruler', o: ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'Детский', 'Обувь 35–38', 'Обувь 39–42', 'Обувь 43–46'], other: 1 },
      { k: 'Состояние', q: 'В каком состоянии?', t: 'pick', i: 'check', o: ['Новое с биркой', 'Как новое', 'Носили'] }, { k: 'Цвет', q: 'Какой цвет?', t: 'color', i: 'drop' }, P('За сколько продаёте?') ] },
    goods: { head: function (a, s) { return a['Что'] || s; }, q: [
      { k: 'Я', q: 'Вы продаёте или ищете?', t: 'pick', i: 'check', o: ['Продаю', 'Куплю'] }, { k: 'Что', q: 'Что именно?', t: 'text', i: 'tag', ph: 'Коротко: название товара' },
      { k: 'Состояние', q: 'В каком состоянии?', t: 'pick', i: 'check', o: COND }, { k: 'Доставка', q: 'Как забрать?', t: 'pick', i: 'bag', o: ['Самовывоз', 'Есть доставка', 'Отправлю в другой город'] }, { k: 'Торг', q: 'Торг возможен?', t: 'pick', i: 'coin', o: ['Торг возможен', 'Без торга'] }, AREA, P() ] },
    service: { head: function (a, s) { return a['Что'] || s; }, q: [
      { k: 'Я', q: 'Вы предлагаете услугу или ищете?', t: 'pick', i: 'check', o: ['Предлагаю услугу', 'Ищу мастера'] }, { k: 'Что', q: 'Какая услуга?', t: 'text', i: 'tag', ph: 'Коротко: что нужно сделать или что делаете' },
      { k: 'Где', q: 'Где?', t: 'pick', i: 'pin', o: ['Выезд к клиенту', 'У мастера', 'И так, и так'] }, { k: 'Когда', q: 'Когда?', t: 'pick', i: 'cal', o: ['Сегодня', 'Завтра', 'На этой неделе', 'По договорённости'] }, AREA, P('Какая цена?', 'от') ] },
    give: { head: function (a, s) { return a['Что'] || s; }, q: [
      { k: 'Что', q: 'Что именно?', t: 'text', i: 'tag', ph: 'Коротко: что отдаёте или что нужно' }, { k: 'Состояние', q: 'В каком состоянии?', t: 'pick', i: 'check', o: ['Хорошее', 'Рабочее', 'Требует ремонта', 'Не важно'] }, AREA ] },
    pet: { head: function (a) { return [a['Кто'], a['Что']].filter(Boolean).join(': ') || 'Питомец'; }, q: [
      { k: 'Что', q: 'Что нужно?', t: 'pick', i: 'check', o: ['Отдам в добрые руки', 'Возьму', 'Потерялся', 'Найден'] }, { k: 'Кто', q: 'Кто это?', t: 'pick', i: 'paw', o: ['Кошка', 'Собака', 'Птица', 'Рыбки', 'Грызун'], other: 1 },
      { k: 'Возраст', q: 'Какой возраст?', t: 'pick', i: 'cal', o: ['До 3 месяцев', 'До года', '1–3 года', 'Старше 3 лет'] }, AREA ] },
    talk: { head: function (a, s) { return a['Что'] || s; }, q: [{ k: 'Что', q: 'О чём объявление?', t: 'text', i: 'tag', ph: 'Коротко, одной строкой' }, AREA] }
  };
  /* название сообщества → опросник; для остальных выбирается по группе */
  var BY = { 'Продажа автомобилей': 'car', 'Продажа от хозяев': 'flat', 'Аренда от хозяев': 'rent', 'Ищу жильё': 'wanthome', 'Попутчики': 'ride', 'Ищу работу': 'jobseek', 'Ищу сотрудников': 'joboffer',
    'Смартфоны и гаджеты': 'phone', 'Женская одежда': 'clothes', 'Мужская одежда': 'clothes', 'Детская одежда': 'clothes', 'Обувь и сумки': 'clothes', 'Спортивная одежда': 'clothes',
    'Отдам даром и помощь': 'give', 'Забота о питомцах': 'pet', 'Свои сообщества': 'talk', 'Игры и команды': 'talk', 'Афиша города': 'talk', 'Такси': 'service', 'Грузоперевозки': 'service', 'Автосервис': 'service', 'Автошколы': 'service' };
  var BYSUB = { 'Дома и коттеджи': 'house', 'Участки': 'land', 'Коммерческая недвижимость': 'commerce', 'Офисы и магазины': 'rent', 'Грузовые и автобусы': 'vehicle', 'Мото и вело': 'vehicle' };
  var SERVICE = { masters: 1, beauty: 1, health: 1, services: 1, biz: 1, kids: 1, sport: 1, fun: 1, travel: 1, food: 1 };
  /* Сначала своя полка из js/shelves.js (у каждого подраздела свои вопросы), потом общие опросники. */
  function pick(topic, comm, sub) {
    var own = window.APP_SHELVES && window.APP_SHELVES.forms[comm + ' › ' + sub];
    if (own) { return typeof own === 'string' ? FORMS[own] : own; }
    return FORMS[BYSUB[sub] || BY[comm] || (SERVICE[topic] ? 'service' : 'goods')];
  }
  window.APP_FORMS = { pick: pick, currencies: CUR, colors: COLORS, forms: FORMS, cars: CARS, makes: MAKES, swap: SWAP, loan: LOAN };
}());
