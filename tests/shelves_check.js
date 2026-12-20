const fs=require('fs'),vm=require('vm');
const win={location:{search:''},localStorage:{getItem(){return null},setItem(){}}}; win.window=win;
const ctx=vm.createContext({window:win,document:{getElementById(){return null},createElement(){return {}}},console});
for(const f of ['js/forms.js','js/shelves.js']) vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
let src=fs.readFileSync('js/comm.js','utf8'); const i=src.indexOf('var G = ['), j=src.indexOf("var shops = []");
vm.runInContext('(function(){function I(d){return d}'+src.slice(i,j)+'; window.G=G;}())',ctx);
const G=win.G,F=win.APP_FORMS,S=win.APP_SHELVES.forms; let leaves=0,own=0,bad=0,comms=0; const seen={};
G.forEach(g=>{g.s.forEach(c=>{comms++; const names={}; c.u.forEach(u=>{leaves++; if(names[u.n]){bad++;console.log('ДУБЛЬ',c.n,u.n)} names[u.n]=1; const key=c.n+' › '+u.n; seen[key]=1; const f=F.pick(g.id,c.n,u.n);
  if(S[key]) own++; else {bad++; console.log('НЕТ СВОЕЙ ПОЛКИ:',g.n,'/',key)}
  if(!f||!f.q||!f.q.length||typeof f.head!=='function'){bad++;console.log('ПЛОХОЙ ОПРОСНИК',key);return}
  const ks={}; f.q.forEach(q=>{ if(!q||!q.k||!q.q||!q.t){bad++;console.log('ПУСТОЙ ВОПРОС',key,JSON.stringify(q));return} if(ks[q.k]){bad++;console.log('ПОВТОР КЛЮЧА',key,q.k)} ks[q.k]=1;
    if(q.t==='pick'&&!q.dep){ if(!q.o||q.o.length<2){bad++;console.log('МАЛО ВАРИАНТОВ',key,q.k)} q.o.forEach(o=>{if(!o.trim()||o!==o.trim()){bad++;console.log('ПРОБЕЛ В ВАРИАНТЕ',key,q.k,JSON.stringify(o))}}); if(new Set(q.o).size!==q.o.length){bad++;console.log('ПОВТОР ВАРИАНТА',key,q.k)} }
    if(q.t==='num'&&(!q.units||!q.units.length)){bad++;console.log('НЕТ ЕДИНИЦ',key,q.k)}
    if(!/\?$/.test(q.q)&&q.t!=='text'){bad++;console.log('ВОПРОС БЕЗ ЗНАКА',key,q.q)} });
  const n=f.q.length; if(n<3||n>11){bad++;console.log('ЧИСЛО ВОПРОСОВ',key,n)}
  try{const a={}; f.q.forEach(q=>{a[q.k]=q.o?q.o[0]:'5'}); const t=f.head(a,u.n); if(!t||/undefined|null/.test(t)){bad++;console.log('ЗАГОЛОВОК',key,t)}; const t2=f.head({},u.n); if(/undefined|null/.test(String(t2))){bad++;console.log('ЗАГОЛОВОК ПУСТОЙ',key,t2)}}catch(e){bad++;console.log('ОШИБКА ЗАГОЛОВКА',key,e.message)}
})})});
Object.keys(S).forEach(k=>{if(!seen[k]){ if(!/^Ищу (работу|сотрудников) › (Без опыта и подработка|Разовая работа)$/.test(k)){bad++;console.log('ПОЛКА БЕЗ ПОДРАЗДЕЛА:',k)}}});
console.log('разделов',G.length,'сообществ',comms,'подразделов',leaves,'своих опросников',own,'ошибок',bad);
