/* Страны и города для подсказок при вводе: на русском и на английском.
   Человек печатает «Тур», «turk» или «Ashgabat» — получает одно и то же название из справочника.
   Хранится всегда русское название: по нему работают фильтры и выдаются номера городов.
   Страна выбирается только из списка. Города расписаны для стран из справочника мест (geo.js);
   у остальных стран в подсказках есть столица, а свой город человек может дописать сам.
   Строка страны: «Название|English|Столица|Capital». Строка города: «Название|English». */
(function () {
  'use strict';
  var COUNTRIES = [
    'Туркменистан|Turkmenistan|Ашхабад|Ashgabat', 'Россия|Russia|Москва|Moscow', 'Казахстан|Kazakhstan|Астана|Astana', 'Узбекистан|Uzbekistan|Ташкент|Tashkent',
    'Азербайджан|Azerbaijan|Баку|Baku', 'Турция|Turkey|Анкара|Ankara', 'Кыргызстан|Kyrgyzstan|Бишкек|Bishkek', 'Таджикистан|Tajikistan|Душанбе|Dushanbe',
    'Беларусь|Belarus|Минск|Minsk', 'Армения|Armenia|Ереван|Yerevan', 'Грузия|Georgia|Тбилиси|Tbilisi', 'ОАЭ|United Arab Emirates|Абу-Даби|Abu Dhabi',
    'Молдова|Moldova|Кишинёв|Chisinau', 'Украина|Ukraine|Киев|Kyiv', 'Иран|Iran|Тегеран|Tehran', 'Афганистан|Afghanistan|Кабул|Kabul', 'Китай|China|Пекин|Beijing',
    'Австралия|Australia|Канберра|Canberra', 'Австрия|Austria|Вена|Vienna', 'Албания|Albania|Тирана|Tirana', 'Алжир|Algeria|Алжир|Algiers', 'Ангола|Angola|Луанда|Luanda',
    'Андорра|Andorra|Андорра-ла-Велья|Andorra la Vella', 'Антигуа и Барбуда|Antigua and Barbuda|Сент-Джонс|Saint John\'s', 'Аргентина|Argentina|Буэнос-Айрес|Buenos Aires',
    'Багамы|Bahamas|Нассау|Nassau', 'Бангладеш|Bangladesh|Дакка|Dhaka', 'Барбадос|Barbados|Бриджтаун|Bridgetown', 'Бахрейн|Bahrain|Манама|Manama', 'Белиз|Belize|Бельмопан|Belmopan',
    'Бельгия|Belgium|Брюссель|Brussels', 'Бенин|Benin|Порто-Ново|Porto-Novo', 'Болгария|Bulgaria|София|Sofia', 'Боливия|Bolivia|Сукре|Sucre',
    'Босния и Герцеговина|Bosnia and Herzegovina|Сараево|Sarajevo', 'Ботсвана|Botswana|Габороне|Gaborone', 'Бразилия|Brazil|Бразилиа|Brasilia', 'Бруней|Brunei|Бандар-Сери-Бегаван|Bandar Seri Begawan',
    'Буркина-Фасо|Burkina Faso|Уагадугу|Ouagadougou', 'Бурунди|Burundi|Гитега|Gitega', 'Бутан|Bhutan|Тхимпху|Thimphu', 'Вануату|Vanuatu|Порт-Вила|Port Vila', 'Ватикан|Vatican City|Ватикан|Vatican City',
    'Великобритания|United Kingdom|Лондон|London', 'Венгрия|Hungary|Будапешт|Budapest', 'Венесуэла|Venezuela|Каракас|Caracas', 'Восточный Тимор|Timor-Leste|Дили|Dili', 'Вьетнам|Vietnam|Ханой|Hanoi',
    'Габон|Gabon|Либревиль|Libreville', 'Гаити|Haiti|Порт-о-Пренс|Port-au-Prince', 'Гайана|Guyana|Джорджтаун|Georgetown', 'Гамбия|Gambia|Банжул|Banjul', 'Гана|Ghana|Аккра|Accra',
    'Гватемала|Guatemala|Гватемала|Guatemala City', 'Гвинея|Guinea|Конакри|Conakry', 'Гвинея-Бисау|Guinea-Bissau|Бисау|Bissau', 'Германия|Germany|Берлин|Berlin', 'Гондурас|Honduras|Тегусигальпа|Tegucigalpa',
    'Гренада|Grenada|Сент-Джорджес|Saint George\'s', 'Греция|Greece|Афины|Athens', 'Дания|Denmark|Копенгаген|Copenhagen', 'Джибути|Djibouti|Джибути|Djibouti', 'Доминика|Dominica|Розо|Roseau',
    'Доминиканская Республика|Dominican Republic|Санто-Доминго|Santo Domingo', 'Египет|Egypt|Каир|Cairo', 'Замбия|Zambia|Лусака|Lusaka', 'Зимбабве|Zimbabwe|Хараре|Harare', 'Израиль|Israel|Иерусалим|Jerusalem',
    'Индия|India|Нью-Дели|New Delhi', 'Индонезия|Indonesia|Джакарта|Jakarta', 'Иордания|Jordan|Амман|Amman', 'Ирак|Iraq|Багдад|Baghdad', 'Ирландия|Ireland|Дублин|Dublin', 'Исландия|Iceland|Рейкьявик|Reykjavik',
    'Испания|Spain|Мадрид|Madrid', 'Италия|Italy|Рим|Rome', 'Йемен|Yemen|Сана|Sanaa', 'Кабо-Верде|Cabo Verde|Прая|Praia', 'Камбоджа|Cambodia|Пномпень|Phnom Penh', 'Камерун|Cameroon|Яунде|Yaounde',
    'Канада|Canada|Оттава|Ottawa', 'Катар|Qatar|Доха|Doha', 'Кения|Kenya|Найроби|Nairobi', 'Кипр|Cyprus|Никосия|Nicosia', 'Кирибати|Kiribati|Южная Тарава|South Tarawa', 'Колумбия|Colombia|Богота|Bogota',
    'Коморы|Comoros|Морони|Moroni', 'Конго|Republic of the Congo|Браззавиль|Brazzaville', 'ДР Конго|DR Congo|Киншаса|Kinshasa', 'Северная Корея|North Korea|Пхеньян|Pyongyang', 'Южная Корея|South Korea|Сеул|Seoul',
    'Косово|Kosovo|Приштина|Pristina', 'Коста-Рика|Costa Rica|Сан-Хосе|San Jose', 'Кот-д\'Ивуар|Cote d\'Ivoire|Ямусукро|Yamoussoukro', 'Куба|Cuba|Гавана|Havana', 'Кувейт|Kuwait|Эль-Кувейт|Kuwait City',
    'Лаос|Laos|Вьентьян|Vientiane', 'Латвия|Latvia|Рига|Riga', 'Лесото|Lesotho|Масеру|Maseru', 'Либерия|Liberia|Монровия|Monrovia', 'Ливан|Lebanon|Бейрут|Beirut', 'Ливия|Libya|Триполи|Tripoli',
    'Литва|Lithuania|Вильнюс|Vilnius', 'Лихтенштейн|Liechtenstein|Вадуц|Vaduz', 'Люксембург|Luxembourg|Люксембург|Luxembourg', 'Маврикий|Mauritius|Порт-Луи|Port Louis', 'Мавритания|Mauritania|Нуакшот|Nouakchott',
    'Мадагаскар|Madagascar|Антананариву|Antananarivo', 'Малави|Malawi|Лилонгве|Lilongwe', 'Малайзия|Malaysia|Куала-Лумпур|Kuala Lumpur', 'Мали|Mali|Бамако|Bamako', 'Мальдивы|Maldives|Мале|Male',
    'Мальта|Malta|Валлетта|Valletta', 'Марокко|Morocco|Рабат|Rabat', 'Маршалловы Острова|Marshall Islands|Маджуро|Majuro', 'Мексика|Mexico|Мехико|Mexico City', 'Микронезия|Micronesia|Паликир|Palikir',
    'Мозамбик|Mozambique|Мапуту|Maputo', 'Монако|Monaco|Монако|Monaco', 'Монголия|Mongolia|Улан-Батор|Ulaanbaatar', 'Мьянма|Myanmar|Нейпьидо|Naypyidaw', 'Намибия|Namibia|Виндхук|Windhoek',
    'Науру|Nauru|Ярен|Yaren', 'Непал|Nepal|Катманду|Kathmandu', 'Нигер|Niger|Ниамей|Niamey', 'Нигерия|Nigeria|Абуджа|Abuja', 'Нидерланды|Netherlands|Амстердам|Amsterdam', 'Никарагуа|Nicaragua|Манагуа|Managua',
    'Новая Зеландия|New Zealand|Веллингтон|Wellington', 'Норвегия|Norway|Осло|Oslo', 'Оман|Oman|Маскат|Muscat', 'Пакистан|Pakistan|Исламабад|Islamabad', 'Палау|Palau|Нгерулмуд|Ngerulmud',
    'Палестина|Palestine|Рамалла|Ramallah', 'Панама|Panama|Панама|Panama City', 'Папуа — Новая Гвинея|Papua New Guinea|Порт-Морсби|Port Moresby', 'Парагвай|Paraguay|Асунсьон|Asuncion', 'Перу|Peru|Лима|Lima',
    'Польша|Poland|Варшава|Warsaw', 'Португалия|Portugal|Лиссабон|Lisbon', 'Руанда|Rwanda|Кигали|Kigali', 'Румыния|Romania|Бухарест|Bucharest', 'Сальвадор|El Salvador|Сан-Сальвадор|San Salvador',
    'Самоа|Samoa|Апиа|Apia', 'Сан-Марино|San Marino|Сан-Марино|San Marino', 'Сан-Томе и Принсипи|Sao Tome and Principe|Сан-Томе|Sao Tome', 'Саудовская Аравия|Saudi Arabia|Эр-Рияд|Riyadh',
    'Северная Македония|North Macedonia|Скопье|Skopje', 'Сейшелы|Seychelles|Виктория|Victoria', 'Сенегал|Senegal|Дакар|Dakar', 'Сент-Винсент и Гренадины|Saint Vincent and the Grenadines|Кингстаун|Kingstown',
    'Сент-Китс и Невис|Saint Kitts and Nevis|Бастер|Basseterre', 'Сент-Люсия|Saint Lucia|Кастри|Castries', 'Сербия|Serbia|Белград|Belgrade', 'Сингапур|Singapore|Сингапур|Singapore', 'Сирия|Syria|Дамаск|Damascus',
    'Словакия|Slovakia|Братислава|Bratislava', 'Словения|Slovenia|Любляна|Ljubljana', 'Соломоновы Острова|Solomon Islands|Хониара|Honiara', 'Сомали|Somalia|Могадишо|Mogadishu', 'Судан|Sudan|Хартум|Khartoum',
    'Южный Судан|South Sudan|Джуба|Juba', 'Суринам|Suriname|Парамарибо|Paramaribo', 'США|United States|Вашингтон|Washington', 'Сьерра-Леоне|Sierra Leone|Фритаун|Freetown', 'Таиланд|Thailand|Бангкок|Bangkok',
    'Танзания|Tanzania|Додома|Dodoma', 'Того|Togo|Ломе|Lome', 'Тонга|Tonga|Нукуалофа|Nuku\'alofa', 'Тринидад и Тобаго|Trinidad and Tobago|Порт-оф-Спейн|Port of Spain', 'Тувалу|Tuvalu|Фунафути|Funafuti',
    'Тунис|Tunisia|Тунис|Tunis', 'Уганда|Uganda|Кампала|Kampala', 'Уругвай|Uruguay|Монтевидео|Montevideo', 'Фиджи|Fiji|Сува|Suva', 'Филиппины|Philippines|Манила|Manila', 'Финляндия|Finland|Хельсинки|Helsinki',
    'Франция|France|Париж|Paris', 'Хорватия|Croatia|Загреб|Zagreb', 'ЦАР|Central African Republic|Банги|Bangui', 'Чад|Chad|Нджамена|N\'Djamena', 'Черногория|Montenegro|Подгорица|Podgorica',
    'Чехия|Czechia|Прага|Prague', 'Чили|Chile|Сантьяго|Santiago', 'Швейцария|Switzerland|Берн|Bern', 'Швеция|Sweden|Стокгольм|Stockholm', 'Шри-Ланка|Sri Lanka|Коломбо|Colombo', 'Эквадор|Ecuador|Кито|Quito',
    'Экваториальная Гвинея|Equatorial Guinea|Малабо|Malabo', 'Эритрея|Eritrea|Асмэра|Asmara', 'Эсватини|Eswatini|Мбабане|Mbabane', 'Эстония|Estonia|Таллин|Tallinn', 'Эфиопия|Ethiopia|Аддис-Абеба|Addis Ababa',
    'ЮАР|South Africa|Претория|Pretoria', 'Ямайка|Jamaica|Кингстон|Kingston', 'Япония|Japan|Токио|Tokyo'
  ];
  /* другие названия стран, по которым их тоже ищут */
  var ALSO = { 'ОАЭ': 'эмираты,объединенные арабские эмираты,uae,emirates,dubai', 'США': 'америка,соединенные штаты,usa,us,america', 'Великобритания': 'англия,британия,uk,england,britain,great britain',
    'Турция': 'turkiye,türkiye', 'Беларусь': 'белоруссия,belorussia', 'Кыргызстан': 'киргизия,kirgizia,kyrgyz', 'Молдова': 'молдавия', 'Россия': 'рф,российская федерация,russian federation',
    'Туркменистан': 'туркмения,turkmenia,türkmenistan', 'Южная Корея': 'корея,korea', 'Чехия': 'czech republic', 'ЦАР': 'центральноафриканская республика', 'ЮАР': 'южная африка',
    'Казахстан': 'qazaqstan', 'Узбекистан': 'ozbekiston,o\'zbekiston', 'Нидерланды': 'голландия,holland', 'Китай': 'кнр,prc', 'ДР Конго': 'демократическая республика конго,congo kinshasa' };
  /* английские названия городов из справочника мест */
  var CITY_EN = {
    'Ашхабад': 'Ashgabat', 'Аркадаг': 'Arkadag', 'Анау': 'Anau', 'Теджен': 'Tejen', 'Бахарден': 'Baharden', 'Геоктепе': 'Gokdepe', 'Кака': 'Kaka', 'Сарахс': 'Sarahs', 'Бабадайхан': 'Babadayhan', 'Алтын Асыр': 'Altyn Asyr',
    'Балканабад': 'Balkanabat', 'Туркменбаши': 'Turkmenbashi', 'Берекет': 'Bereket', 'Сердар': 'Serdar', 'Хазар': 'Hazar', 'Гумдаг': 'Gumdag', 'Гарабогаз': 'Garabogaz', 'Эсенгулы': 'Esenguly', 'Этрек': 'Etrek', 'Махтумкули': 'Magtymguly',
    'Дашогуз': 'Dashoguz', 'Кёнеургенч': 'Koneurgench', 'Болдумсаз': 'Boldumsaz', 'Акдепе': 'Akdepe', 'Губадаг': 'Gubadag', 'Рухубелент': 'Ruhubelent',
    'Туркменабат': 'Turkmenabat', 'Керки': 'Kerki', 'Сейди': 'Seydi', 'Магданлы': 'Magdanly', 'Фарап': 'Farap', 'Газоджак': 'Gazojak', 'Дянев': 'Danew', 'Саят': 'Sayat', 'Халач': 'Halach', 'Койтендаг': 'Koytendag', 'Дарганата': 'Darganata',
    'Мары': 'Mary', 'Байрамали': 'Bayramaly', 'Иолотань': 'Yoloten', 'Шатлык': 'Shatlyk', 'Туркменгала': 'Turkmengala', 'Мургап': 'Murgap', 'Сакарчага': 'Sakarchaga', 'Векильбазар': 'Wekilbazar', 'Серхетабат': 'Serhetabat', 'Тагтабазар': 'Tagtabazar',
    'Москва': 'Moscow', 'Санкт-Петербург': 'Saint Petersburg', 'Казань': 'Kazan', 'Новосибирск': 'Novosibirsk', 'Екатеринбург': 'Yekaterinburg', 'Нижний Новгород': 'Nizhny Novgorod', 'Краснодар': 'Krasnodar', 'Ростов-на-Дону': 'Rostov-on-Don', 'Самара': 'Samara', 'Уфа': 'Ufa', 'Астрахань': 'Astrakhan', 'Сочи': 'Sochi',
    'Алматы': 'Almaty', 'Астана': 'Astana', 'Шымкент': 'Shymkent', 'Актау': 'Aktau', 'Атырау': 'Atyrau', 'Караганда': 'Karaganda', 'Актобе': 'Aktobe', 'Тараз': 'Taraz', 'Павлодар': 'Pavlodar', 'Костанай': 'Kostanay',
    'Ташкент': 'Tashkent', 'Самарканд': 'Samarkand', 'Бухара': 'Bukhara', 'Наманган': 'Namangan', 'Андижан': 'Andijan', 'Фергана': 'Fergana', 'Нукус': 'Nukus', 'Ургенч': 'Urgench', 'Хива': 'Khiva', 'Карши': 'Karshi', 'Термез': 'Termez',
    'Баку': 'Baku', 'Гянджа': 'Ganja', 'Сумгаит': 'Sumgait', 'Мингечевир': 'Mingachevir', 'Ленкорань': 'Lankaran', 'Шеки': 'Sheki', 'Нахичевань': 'Nakhchivan',
    'Стамбул': 'Istanbul', 'Анкара': 'Ankara', 'Анталья': 'Antalya', 'Измир': 'Izmir', 'Бурса': 'Bursa', 'Алания': 'Alanya', 'Конья': 'Konya', 'Трабзон': 'Trabzon', 'Мерсин': 'Mersin', 'Газиантеп': 'Gaziantep',
    'Бишкек': 'Bishkek', 'Ош': 'Osh', 'Джалал-Абад': 'Jalal-Abad', 'Каракол': 'Karakol', 'Токмок': 'Tokmok', 'Душанбе': 'Dushanbe', 'Худжанд': 'Khujand', 'Бохтар': 'Bokhtar', 'Куляб': 'Kulob', 'Истаравшан': 'Istaravshan',
    'Минск': 'Minsk', 'Гомель': 'Gomel', 'Могилёв': 'Mogilev', 'Витебск': 'Vitebsk', 'Гродно': 'Grodno', 'Брест': 'Brest', 'Ереван': 'Yerevan', 'Гюмри': 'Gyumri', 'Ванадзор': 'Vanadzor',
    'Тбилиси': 'Tbilisi', 'Батуми': 'Batumi', 'Кутаиси': 'Kutaisi', 'Рустави': 'Rustavi', 'Дубай': 'Dubai', 'Абу-Даби': 'Abu Dhabi', 'Шарджа': 'Sharjah', 'Аджман': 'Ajman'
  };
  function low(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[’'`]/g, '\'').replace(/\s+/g, ' ').trim(); }
  var list = COUNTRIES.map(function (x) { var p = x.split('|'); return { ru: p[0], en: p[1], cap: p[2], capEn: p[3], keys: [low(p[0]), low(p[1])].concat((ALSO[p[0]] || '').split(',').map(low).filter(Boolean)) }; });
  function byName(n) { var q = low(n); if (!q) { return null; } return list.filter(function (c) { return c.keys.indexOf(q) >= 0; })[0] || null; }
  /* подсказки стран: сначала те, что начинаются с набранного, потом те, где оно внутри; свои страны выше остальных */
  function countries(q, n) {
    q = low(q); var a = [], b = [];
    list.forEach(function (c) { if (!q) { a.push(c); return; } var st = c.keys.some(function (k) { return k.indexOf(q) === 0 || k.split(/[ -]/).some(function (w) { return w.indexOf(q) === 0; }); }); if (st) { a.push(c); } else if (q.length >= 3 && c.keys.some(function (k) { return k.indexOf(q) >= 0; })) { b.push(c); } });
    return a.concat(b).slice(0, n || 6).map(function (c) { return { ru: c.ru, en: c.en }; });
  }
  /* города страны: [{ ru, en }] — из справочника мест, а если страны там нет — столица */
  function citiesOf(country) {
    var c = byName(country), P = window.APP_PLACE, out = []; if (!c) { return out; }
    if (P) { var rs = P.regions(c.ru); if (rs.length) { rs.forEach(function (r) { out = out.concat(P.cities(c.ru, r)); }); } else { out = P.cities(c.ru, ''); } }
    if (out.indexOf(c.cap) < 0) { out.unshift(c.cap); }
    return out.map(function (n) { return { ru: n, en: CITY_EN[n] || (n === c.cap ? c.capEn : '') }; });
  }
  function cities(country, q, n) {
    q = low(q); var all = citiesOf(country), a = [], b = [];
    all.forEach(function (c) { var k = [low(c.ru), low(c.en)]; if (!q || k.some(function (x) { return x && x.indexOf(q) === 0; })) { a.push(c); } else if (q.length >= 3 && k.some(function (x) { return x && x.indexOf(q) >= 0; })) { b.push(c); } });
    return a.concat(b).slice(0, n || 6);
  }
  /* набранный город → название из справочника; null, если такого там нет */
  function city(country, name) { var q = low(name); if (!q) { return null; } var hit = citiesOf(country).filter(function (c) { return low(c.ru) === q || (c.en && low(c.en) === q); })[0]; return hit ? hit.ru : null; }
  /* страна по городу: «Mary» или «Мары» → Туркменистан */
  function countryOfCity(name) { var q = low(name), out = ''; if (!q) { return out; } list.some(function (c) { if (citiesOf(c.ru).some(function (x) { return low(x.ru) === q || (x.en && low(x.en) === q); })) { out = c.ru; return true; } return false; }); return out; }
  /* свой город, которого нет в справочнике: без лишних знаков, с большой буквы */
  function tidy(name) { var s = String(name || '').replace(/[^0-9A-Za-zА-Яа-яЁёÀ-ÿĀ-žƏəҚқҒғҮүҰұҺһӨөӘә' .-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40); return s ? s.charAt(0).toUpperCase() + s.slice(1) : ''; }
  window.APP_WORLD = { countries: countries, country: function (n) { var c = byName(n); return c ? c.ru : ''; }, english: function (n) { var c = byName(n); return c ? c.en : ''; }, cities: cities, city: city, cityEn: function (n) { return CITY_EN[n] || ''; }, countryOfCity: countryOfCity, tidy: tidy, total: list.length };
}());
