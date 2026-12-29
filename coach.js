'use strict';
const canSend=s=>!!s?.meta&&navigator.onLine;
const glossary=new Map();
const notes=[
  ['cut','вирізати','Після cut можна назвати предмет, а out of підказує, з чого його вирізають. Тут учорашній день уявляють аркушем паперу.'],
  ['glue','приклеювати','Them замінює letters з попереднього рядка. У конструкції glue something on спочатку називають предмет, а потім поверхню.'],
  ["couldn't",'не міг / не могла','Couldn’t скорочує could not. Після модального дієслова вживай say без to.'],
  ['gonna','збираюся','Розмовна форма going to перед дієсловом. Anyway показує рішучість, попри труднощі.'],
  ['turn it up','зроби гучніше','Займенник it ставимо між turn і up. Тут ідеться про гучність звуку.'],
  ['falling down','падають','Are + дієслово з -ing описує те, що відбувається зараз. Down додає напрямок руху.'],
  ['right now','просто зараз','Right підсилює now. Героїня поки не знає слів, але це може змінитися.'],
  ['learning','вчуся','How замінює довшу думку про те, як співати пісню. Решту легко зрозуміти з контексту.'],
  ['half past three','пів на четверту','Англійською називають годину, від якої вже минуло пів години. Це 3:30.'],
  ["song's",'пісня є','Тут ’s означає is. Після every вживаємо іменник в однині.'],
  ['line by line','рядок за рядком','Повтор іменника з by передає поступовість. Так само можна сказати step by step.'],
  ['used to','колись, раніше','Used to + дієслово описує минулу звичку або стан, який змінився. Than вводить порівняння.']
];
const localWords={
  ...DEMO.gloss, the:'означений артикль',a:'неозначений артикль',them:'їх, їм',on:'на',out:'назовні',of:'з, від',it:'це, його, її',
  "i'm":'я є (I am)',up:'угору',are:'форма дієслова be',down:'вниз',right:'правильно, правий, саме',but:'але',
  "it's":'це є (it is)',"song's":'пісня є (song is)',to:'до',me:'мене, мені',by:'біля, за',be:'бути',than:'ніж',
  go:'іти',make:'робити, створювати',take:'брати',love:'любити, кохання',night:'ніч',heart:'серце',eyes:'очі',feel:'відчувати',
  want:'хотіти',need:'потребувати',never:'ніколи',always:'завжди',away:'геть, далеко',dream:'мрія, сон',world:'світ',again:'знову',
  time:'час',home:'дім, додому',life:'життя',stay:'залишатися',you:'ти, ви',my:'мій',your:'твій, ваш',and:'і, та'
};
const extra={
  'turn it up':'зробити гучніше','line by line':'рядок за рядком','half past':'пів години після','falling down':'падають',
  'right now':'просто зараз','figure out':'зрозуміти, з’ясувати','bring back':'повертати, нагадувати','run into':'випадково зустріти',
  'take it easy':'не переймайся','reach out':'звернутися по допомогу, зв’язатися','look forward to':'з нетерпінням чекати',
  'get along':'ладнати','get away':'втекти, вирватися','walk away':'піти, залишити позаду','let me down':'підвести мене',
  'cheer up':'підбадьоритися','slow down':'сповільнитися','show up':'з’явитися','break down':'зламатися, втратити самовладання',
  'run out of':'вичерпати запас','fall apart':'розвалитися на частини','hang on':'зачекати, триматися','at all':'взагалі',
  'over and over':'знову й знову','in the end':'зрештою','give it a try':'спробувати','as long as':'доки, за умови що'
};
for(const [p,m] of Object.entries(extra)){
  if(!PHRASES.some(x=>x.p===p))PHRASES.push({p,m,re:new RegExp('(^|[^a-z])('+p.replaceAll(' ','[\\s,]+')+')(?![a-z])','i')});
}
PHRASES.sort((a,b)=>b.p.length-a.p.length);
async function wordTr(w,s=song){
  const key=wordsKey(w),phrase=PHRASES.find(x=>x.p===key);
  if(s?.id==='demo'&&localWords[key])return localWords[key];
  if(phrase)return phrase.m;
  const offline=localWords[key]||'';
  if(!canSend(s))return offline;
  if(glossary.has(key))return glossary.get(key);
  try{
    const data=await gtx(key,'&dt=bd');
    const val=(data[1]||[]).slice(0,2).map(p=>p[1].slice(0,3).join(', ')).join(' · ')||data[0].map(x=>x[0]).join('');
    if(val&&wordsKey(val)!==key){glossary.set(key,val);return val}
  }catch{}
  return offline;
}
function refreshText(s){
  if(song!==s)return;
  if(lang!=='off')setLang(lang);
  if(mode==='study')document.querySelectorAll('.sl .uk').forEach((e,i)=>e.textContent=s.lines[i].tr?.uk||'');
}
async function translateSong(s){
  const ref=s.lines,key='tr2:'+(s.timing||s.meta?.id), cache=s.meta?store.get(key,[]):[];
  if(Array.isArray(cache)&&cache.length===s.lines.length)s.lines.forEach((l,i)=>{if(typeof cache[i]==='string')l.tr={uk:cache[i]}});
  refreshText(s);
  const unique=[...new Set(s.lines.filter(l=>!l.tr?.uk).map(l=>l.en))];
  if(!unique.length)return;
  const batches=[];let batch=[],size=0;
  for(const line of unique){
    if(batch.length&&(size+line.length>900||batch.length>=15)){batches.push(batch);batch=[];size=0}
    batch.push(line);size+=line.length;
  }
  if(batch.length)batches.push(batch);
  async function translate(lines,depth=0){
    if(song!==s||!canSend(s))return;
    const result=await gtxVia(lines.map(clean).join('\n'));
    if(s!==song||s.lines!==ref)return;
    const parts=result[0].map(x=>x[0]).join('').trim().split('\n');
    if(parts.length!==lines.length){
      if(depth<3&&lines.length>1){
        const mid=Math.ceil(lines.length/2);
        await translate(lines.slice(0,mid),depth+1);await translate(lines.slice(mid),depth+1);
      }
      return;
    }
    const pairs=new Map(lines.map((en,i)=>[en,parts[i].trim()]));
    s.lines.forEach(l=>{if(pairs.get(l.en))l.tr={uk:pairs.get(l.en)}});refreshText(s);
  }
  for(const b of batches){if(s!==song||s.lines!==ref)return;try{await translate(b)}catch{break}}
  if(s.lines!==ref||s!==song)return;
  if(s.meta)store.set(key,s.lines.map(l=>l.tr?.uk||''));
  if(song===s&&s.lines.some(l=>!l.tr?.uk)&&lang==='uk'){
    $('#status').innerHTML='Частина перекладу недоступна. <button>Спробувати ще</button>';
    $('#status button').onclick=()=>{setStatus('');translateSong(s)};
  }
}
let ticket=0,activeCall;
const bubble=$('#bubble');
function closeBubble(){
  ++ticket;activeCall?.abort();show(bubble,false);$('#mic').setAttribute('aria-expanded','false');
}
function panel(heading,html,back=true){
  closeBubble();
  bubble.innerHTML=`<div class="coachHead">${back?`<button id="coachBack" aria-label="До меню">${icon('back')}</button>`:icon('spark')}<strong>${heading}</strong><button aria-label="Закрити" id="closeCoach">${icon('x')}</button></div><div id="coachBody">${html}</div>`;
  if(back)$('#coachBack').onclick=menu;
  $('#closeCoach').onclick=closeBubble;show(bubble);bubble.scrollTop=0;$('#mic').setAttribute('aria-expanded','true');return ticket;
}
function menu(){
  const idx=mode==='study'&&studyOpen>=0?studyOpen:nowLine();
  panel('Помічник',`<p class="sample">${esc(song.lines[idx].en)}</p><div class="coachMenu">
    <button id="lineCoach">${icon('spark')} Пояснити цей рядок</button>
    <button id="summary">${icon('music')} Про що пісня?</button>
    <button id="wordList">${icon('book')} Слова та вирази</button>
    <button id="hear">${icon('repeat')} Повторити повільно</button>
    <button id="verse">${icon('play')} Прослухати уривок</button>
    <button id="quiz">${icon('star')} Перевірити себе</button></div>`,false);
  $('#lineCoach').onclick=()=>coachLine(idx);$('#summary').onclick=()=>explainSong();$('#wordList').onclick=()=>showWords();
  $('#hear').onclick=()=>{closeBubble();setRate(.75);playLine(idx,false)};
  $('#verse').onclick=()=>{closeBubble();playLine(idx,false,atLine(idx+3))};
  $('#quiz').onclick=()=>{closeBubble();$('#modes [data-m="game"]').click()};
}
$('#mic').onclick=()=>visible(bubble)?closeBubble():menu();
const validText=v=>typeof v==='string'&&v.trim().length>0&&v.length<2400;
const tokens=v=>wordsKey(v).replace(/[^a-z0-9']+/g,' ').trim();
function findLine(s,w){
  const term=tokens(w);return term?s.lines.findIndex(l=>(' '+tokens(l.en)+' ').includes(' '+term+' ')):-1;
}
const aiMemory=new WeakMap();
async function ai(s,task,subset,id){
  if(!canSend(s))return null;
  const key=task+':'+id;
  if(!aiMemory.has(s))aiMemory.set(s,new Map());
  const memo=aiMemory.get(s);
  if(memo.has(key))return memo.get(key);
  const controller=new AbortController();activeCall=controller;
  const timer=setTimeout(()=>controller.abort(),25000);
  try{
    const title=(id==='song'?'':'Фрагмент пісні · ')+s.artist+' — '+s.title;
    const lines=[...new Set(subset.map(l=>l.en))].slice(0,140);
    const response=await fetch(API+'/ai',{method:'POST',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({task,title,lines})});
    if(!response.ok){if(response.status===403)s.originDenied=true;throw Error()}
    const data=await response.json();
    if(data?.error)throw Error();
    const valid=o=>o&&validText(o.uk)&&validText(o.en)&&findLine({lines:subset},o.en)>=0;
    let result;
    if(task==='explain'&&validText(data?.about)){
      result={about:data.about,mood:validText(data.mood)?data.mood:'',phrases:Array.isArray(data.phrases)?data.phrases.filter(valid).slice(0,8):[]};
    }else if(task==='words'&&Array.isArray(data)){
      result=data.filter(c=>validText(c?.cat)&&Array.isArray(c.words)).slice(0,7).map(c=>({cat:c.cat,words:c.words.filter(w=>valid({...w,en:w?.w})).slice(0,20)})).filter(c=>c.words.length);
      if(!result.length)return null;
    }
    if(result)memo.set(key,result);return result;
  }catch{return null}finally{clearTimeout(timer);if(activeCall===controller)activeCall=null}
}
function saveCoach(button,phrase,mean,line){
  button.onclick=async()=>{
    if(await addToDict({phrase,mean,line:line?.en,tr:line?.tr?.uk})){button.textContent='✓ Збережено';button.disabled=true}
  };
}
function pairList(pairs){
  const seen=new Set();
  for(const {en,uk,note,idx} of pairs){
    if(!en||seen.has(wordsKey(en)))continue;seen.add(wordsKey(en));
    const line=song.lines[idx??findLine(song,en)],el=document.createElement('div');el.className='pair';
    el.innerHTML=`<b>${esc(en)}</b><p>${esc(uk||'')}</p>${validText(note)?`<p>${esc(note)}</p>`:''}<div class="bb"><button>＋ У словник</button><button aria-label="Вимова">${icon('sound')}</button></div>`;
    const [add,voice]=el.querySelectorAll('button');
    saveCoach(add,en,uk||'',line);voice.onclick=()=>say(en);
    $('#coachBody').append(el);
  }
}
const linePairs=(l,i)=>findPhrases(l.en).map(h=>({en:h.p,uk:h.m,idx:i}));
function fallbackLabel(s){return s.id==='demo'?'Розбір демо':s.originDenied?'ШІ доступний на сайті Singlish · локальні підказки':'ШІ недоступний · підказки зі словника'}
async function coachLine(i){
  const s=song,l=s.lines[i],draw=()=>`<p class="sample">${esc(l.en)}</p><p>${esc(l.tr?.uk||'')}</p>`;
  const id=panel('Рядок '+(i+1),draw()+'<small>Готую пояснення…</small>');
  const data=await ai(s,'explain',[l],i);
  if(song!==s||ticket!==id)return;
  const n=s.id==='demo'?notes[i>11?i-8:i]:null;
  $('#coachBody').innerHTML=draw()+`<small>${data?'Пояснення ШІ':fallbackLabel(s)}</small>
    <p>${esc(data?.about||n?.[2]||'Обери слово в режимі «Розбір», щоб подивитися його значення.')}</p>
    <div class="bb"><button id="hearLine">▶ Слухати</button><button id="saveLine">＋ Рядок</button><button id="openStudy">До слів</button></div>`;
  if(player.readOnly||song.approx)$('#hearLine').textContent='Вимова';$('#hearLine').onclick=()=>player.readOnly||song.approx?say(l.en):playLine(i,false);saveCoach($('#saveLine'),l.en,l.tr?.uk,l);
  $('#openStudy').onclick=()=>{closeBubble();studyOpen=i;showMode('study');requestAnimationFrame(()=>$('.sl.open')?.scrollIntoView({block:'nearest'}))};
  pairList([...(n?[{en:n[0],uk:n[1],idx:i}]:[]),...(data?.phrases||[]),...linePairs(l,i)]);
}
async function explainSong(){
  const s=song,id=panel('Про що пісня?','<p>Готую пояснення…</p>');
  const data=await ai(s,'explain',s.lines,'song');
  if(song!==s||id!==ticket)return;
  const about=s.id==='demo'?'Спочатку бракує слів і сміливості, а спів допомагає знайти власний голос. Паперові зірки й літери нагадують про те, як із маленьких фрагментів складається нова мова.':data?.about;
  $('#coachBody').innerHTML=`<small>${data?'Пояснення ШІ':fallbackLabel(s)}</small><p>${esc(about||'Ось фрагмент біля поточного рядка. Прослухай його ще раз і зверни увагу на вирази.')}</p>${data?.mood?`<p>Настрій · ${esc(data.mood)}</p>`:''}`;
  const start=nowLine();
  const pairs=s.lines.flatMap(linePairs);
  if(!about||!pairs.length)pairList(s.lines.slice(start,start+3).map((l,k)=>({en:l.en,uk:l.tr?.uk,idx:k+start})));
  pairList([...(data?.phrases||[]),...pairs.slice(0,7)]);
}
async function showWords(){
  const s=song,id=panel('Слова та вирази','<p>Добираю слова…</p>');
  const data=await ai(s,'words',s.lines,'song');if(song!==s||ticket!==id)return;
  const byWord=new Map();
  for(const [i,l] of s.lines.entries()){
    for(const word of l.en.split(/\s+/)){
      const w=norm(word);if(w.length<2||FILLER.test(w))continue;
      if(!byWord.has(w))byWord.set(w,{w,idx:i,n:0});
      byWord.get(w).n++;
    }
  }
  const groups=data||[];
  const phrases=new Map(s.lines.flatMap(linePairs).map(o=>[o.en,{w:o.en,uk:o.uk,idx:o.idx}]));
  const list=[{cat:'Вирази',words:[...phrases.values()]},...groups,{cat:'Усі слова',words:[...byWord.values()].sort((a,b)=>b.n-a.n)}];
  $('#coachBody').innerHTML=`<small>${data?'Добірка ШІ та словник':fallbackLabel(s)}</small><div id="wcard"></div>`;
  let selection=0;
  for(const group of list){
    if(!group.words.length)continue;
    const el=document.createElement('div');el.className='cat';el.innerHTML=`<h4>${esc(group.cat)} · ${group.words.length}</h4><div class="chips"></div>`;
    for(const w of group.words){
      const b=document.createElement('button');b.textContent=w.w;el.lastChild.appendChild(b);
      b.onclick=async()=>{
        const k=++selection,c=$('#wcard'),line=s.lines[w.idx??findLine(s,w.w)];
        bubble.querySelectorAll('.chips button').forEach(x=>x.classList.toggle('on',x===b));
        c.className='wcard';c.textContent='Шукаю переклад…';bubble.scrollTop=0;
        const m=w.uk||await wordTr(w.w,s);
        if(song!==s||ticket!==id||selection!==k)return;
        c.innerHTML=`<b>${esc(w.w)}</b> · ${esc(m||'Переклад недоступний')}<p>${esc(line?.en)}</p><button>＋ У словник</button> <button aria-label="Вимова">${icon('sound')}</button>`;
        saveCoach(c.querySelector('button'),w.w,m,line);c.lastChild.onclick=()=>say(w.w);
      };
    }
    $('#coachBody').appendChild(el);
  }
}
