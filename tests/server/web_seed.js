(()=>{var d=JSON.parse(localStorage.getItem('fake.db')||'{}'),t=Date.now(),now=new Date().toISOString();d.people=d.people||[];d.posts=d.posts||[];
function hx(n){return ('0'.repeat(31)+n.toString(16)).slice(-32)}
[['p2','lea','Лея Морозова'],['p3','kerim','Керим'],['p4','anna_foto','Анна Светлова'],['p5','master_ivan','Иван, мастер']].forEach(function(a,i){d.people.push({id:a[0],handle:a[1],name:a[2],city:'Алматы',about:'',photo:'',tags:[],seen_at:now,created_at:now})});
function ad(id,who,topic,sub,title,price,facts,min){d.posts.push({id:id,author:who,created_at:new Date(t-min*60000).toISOString(),hidden:false,person:who,shop:null,topic:topic,body:'Состояние отличное, отвечу на вопросы в чате.',city:'Алматы',photo:hx(min)+'_1600x900.jpg',pics:[],sub:sub,title:title,facts:facts||[],price:price,cur:price===null?'':'KZT'});}
ad('g0','p2','food','Кафе и рестораны › Кондитерские','Торт с ягодами на заказ',18000,[['Я','Продаю']],4);
ad('g1','p4','tech','Фото и видео › Фотоаппараты','Фотоаппарат, два объектива',240000,[['Я','Продаю']],34);
ad('g2','p5','masters','Мастера по дому › Электрики','Электрик, выезд в день заявки',9000,[],25);
ad('g3','p3','auto','Продажа автомобилей › Легковые','Toyota Camry, 2015',5200000,[],32);
ad('g4','p4','realty','Продажа жилья › Квартиры','Квартира, 2 комнаты',21000000,[],33);
ad('g5','p5','masters','Мастера по дому › Сантехники','Сантехник, ремонт и замена',7000,[],35);
ad('g6','p2','gifts','Цветы › Букеты','Букеты на свадьбу',15000,[],12);
var u=(JSON.parse(localStorage.getItem('sam.session')||'null')||{}).id;
d.chats=d.chats||[];d.messages=d.messages||[];if(u){[['p2','Добрый день! Торт на субботу возможен?','Да, на субботу свободно. Сколько гостей?'],['p5','Когда сможете приехать?','Сегодня после 17:00.'],['p4','Фотоаппарат ещё продаётся?','Да, могу показать завтра.']].forEach(function(x,i){var id='chat'+i,at=new Date(t-(i*50+3)*60000).toISOString();d.chats.push({id:id,a:u<x[0]?u:x[0],b:u<x[0]?x[0]:u,created_at:at,last_at:at,last_text:x[2],last_sender:x[0]});d.messages.push({id:9000+i*2,chat_id:id,sender:u,created_at:new Date(t-(i*50+9)*60000).toISOString(),text:x[1],read_at:at,kind:'text',meta:null},{id:9001+i*2,chat_id:id,sender:x[0],created_at:at,text:x[2],read_at:i?at:null,kind:'text',meta:null})});localStorage.setItem('fake.seq','9100')}
localStorage.setItem('fake.db',JSON.stringify(d));localStorage.setItem('orb.told','true');localStorage.setItem('me.place',JSON.stringify({country:'Казахстан',region:'',city:'Алматы'}));localStorage.setItem('me.profile',JSON.stringify({handle:'meko_dad',name:'Меко',city:'Алматы',photo:'',tags:[],synced:''}));return [d.posts.length,u,Object.keys(localStorage).filter(function(k){return /^fake/.test(k)}).join()].join('|')})()
