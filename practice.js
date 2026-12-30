'use strict';
// Each saved position belongs to exactly one recording and timing sheet.
let pins=[],previousMap=null,capture=null;
function readPins(s,p){
  capture=null;previousMap=null;
  const data=store.get('points:'+videoKey(s,p),[]);
  pins=[];
  if(Array.isArray(data))for(const item of data.slice(0,12)){
    if(!Array.isArray(item)||item.length!==2||!item.every(Number.isFinite))continue;
    const [a,b]=item,last=pins.at(-1);
    if(a>=0&&b>=0&&Math.abs(a-b)<=120&&(!last||last[0]<a&&last[1]<b))pins.push([a,b]);
  }
}
function remap(t,reverse){
  if(!pins.length)return t+(reverse?-sync:sync);
  const u=reverse?1:0,v=1-u;
  const right=pins.findIndex(point=>point[u]>=t);
  if(right<=0){const p=right<0?pins.at(-1):pins[0];return t+p[v]-p[u]}
  const a=pins[right-1],b=pins[right];
  return a[v]+(t-a[u])*(b[v]-a[v])/(b[u]-a[u]);
}
const videoTime=t=>remap(t,false),lyricTime=t=>remap(t,true);
function openAlignment(freeze=false){
  if(!player||player.readOnly||song.approx)return;
  if(game)return toast('Спершу заверши гру');
  if(player.yt&&!player.ready)return toast('Запис ще завантажується');
  const point=player.time(),index=nowLine();
  capture=freeze?{point,wasPlaying:player.playing,player}:null;
  if(freeze){stopLineTimer();player.pause();setPlayIcon()}
  const pick=$('#pickLine');
  pick.replaceChildren(...song.lines.map((l,i)=>new Option(fmt(l.t)+' · '+l.en,String(i))));
  pick.value=String(index);
  $('#anchorTitle').textContent=freeze?'Який рядок почався на '+fmt(point)+'?':'Вибери рядок і натисни кнопку, коли він почнеться.';
  $('#timeTip').textContent=freeze?'Час зафіксовано. Обери рядок, який щойно прозвучав.':'Уже є мітки? Можна уточнити синхронізацію далі у пісні.';
  $('#syncLine').textContent=freeze?'Прив’язати до '+fmt(point):'Синхронізувати зараз';
  $('#pinChoice').hidden=!pins.length;
  $('#keepPins').checked=!!pins.length;
  $('#undoPoint').hidden=!previousMap;
  show($('#linePicker'));show($('#more'));pick.focus({preventScroll:true});
  $('#linePicker').scrollIntoView({block:'nearest'});
}
function closeAlignment(resume=true){
  const old=capture;capture=null;show($('#linePicker'),false);
  if(resume&&old?.wasPlaying&&player===old.player&&!player.playing)player.play();
}
function saveAlignment(){
  if(!player||player.readOnly||game||!visible($('#linePicker')))return;
  const line=song.lines[+$('#pickLine').value];if(!line)return;
  const a=line.t,b=Math.round((capture?.point??player.time())*100)/100;
  if(Math.abs(b-a)>120)return toast('Перевір рядок. Зсув перевищує дві хвилини.');
  const points=$('#keepPins').checked?pins.filter(p=>p[0]!==a):[];
  points.push([a,b]);points.sort((p,q)=>p[0]-q[0]);
  if(points.length>12)return toast('Можна поставити до 12 міток. Зніми позначку збереження для нового початку.');
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],slope=(points[i][1]-y)/(points[i][0]-x);
    if(slope<.5||slope>2){$('#timeTip').textContent='Мітки не збігаються. Обери інший рядок або зніми позначку збереження попередніх міток.';return}
  }
  previousMap={pins,sync};stopLineTimer();pins=points;sync=+(points[0][1]-points[0][0]).toFixed(3);
  rememberShift();cur=-2;updateSync();show($('#more'),false);closeAlignment();
  toast(points.length>1?'Синхронізацію уточнено за мітками':'Рядок синхронізовано');
}
$('#undoPoint').onclick=()=>{
  if(!previousMap)return;
  pins=previousMap.pins;sync=previousMap.sync;previousMap=null;rememberShift();cur=-2;
  updateSync();show($('#more'),false);closeAlignment();toast('Попередній час відновлено');
};
$('#introSkip').onclick=()=>{if(player&&!game)jumpLine(0)};
function refreshIntro(raw){
  const target=song&&!song.approx&&song.lines.length?videoTime(song.lines[0].t):0;
  const button=$('#introSkip');
  const skip=player?.yt&&player.ready&&target>6&&target-raw>2&&!game&&!player.readOnly;
  if(skip===button.hidden)button.hidden=!skip;
  if(skip&&button.dataset.start!==String(target)){
    button.textContent='Пропустити вступ · '+fmt(target);button.dataset.start=target;
  }
}

// Local profile. Store elapsed listening time, never the audio, query or song text.
function profileSettings(){
  const p=store.get('preferences',{})||{};
  return {name:field(p.name,32),goal:[5,10,15,20,30].includes(p.goal)?p.goal:10};
}
function dateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function practiceDays(){
  const data=store.get('practiceDays',{});return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
}
let lastSample=null,pendingMs=0,practiceDay=dateKey(),lastBookmark=0;
function flushPractice(){
  if(pendingMs<1)return;
  const days=practiceDays();
  days[practiceDay]=Math.round((Number(days[practiceDay])||0)+pendingMs);
  store.set('practiceDays',Object.fromEntries(Object.keys(days).sort().slice(-366).map(k=>[k,days[k]])));
  pendingMs=0;
}
function bookmark(p,s,t){
  if(!s||!p||p.readOnly||(!s.meta&&s.id!=='demo')||!Number.isFinite(t))return;
  const left=p.duration-t;
  if(t>=4&&left>=4){
    store.set('continueAt',{id:s.meta?.id||'demo',title:s.title,artist:s.artist,
      video:p.list?.[p.k]?.id||'',timing:s.timing||0,at:Math.floor(t),duration:Math.round(p.duration)});
  }else if(left<4&&store.get('continueAt',null)?.id===(s.meta?.id||'demo'))store.set('continueAt',null);
}
function samplePractice(p,s,t,playing){
  const clock=performance.now(),old=lastSample;
  const active=playing&&document.visibilityState==='visible';
  if(!active){if(old)finishPractice();return}
  if(old&&clock-old.clock<300&&old.p===p)return;
  const day=dateKey();
  if(day!==practiceDay){flushPractice();practiceDay=day}
  if(old?.p===p&&old.k===p.k){
    const ms=clock-old.clock,elapsed=(t-old.t)*1000;
    if(ms<1800&&elapsed>0&&elapsed<ms*2.5+150){
      pendingMs+=Math.min(ms,elapsed/Math.max(.5,rate));
      if(pendingMs>=5000)flushPractice();
      if(clock-lastBookmark>4500){bookmark(p,s,t);lastBookmark=clock}
    }
  }
  lastSample={p,s,t,clock,k:p.k};
}
function finishPractice(){
  const prev=lastSample;lastSample=null;
  if(prev&&prev.p===player&&prev.p.k===prev.k){
    const current=prev.p.time();
    bookmark(prev.p,prev.s,Number.isFinite(current)&&current>0?current:prev.t);
  }
  flushPractice();
}
window.addEventListener('pagehide',finishPractice);
document.addEventListener('visibilitychange',()=>{if(document.hidden)finishPractice()});
function restorePosition(p){
  if(!p.resumeAt)return;
  const target=p.resumeAt;p.resumeAt=null;
  if(target.video!==(p.list?.[p.k]?.id||'')||Math.abs(target.duration-p.duration)>3&&(!p.yt||p.p.getDuration()>0)){
    toast('Інша версія запису. Починаємо спочатку.');return;
  }
  const seek=()=>{if(player===p){p.seek(clamp(target.at,0,p.duration-1));cur=-2}};
  if(p.a&&!p.a.readyState)p.a.addEventListener('loadedmetadata',seek,{once:true});else seek();
}
function profileHeader(){
  const name=profileSettings().name,initial=Array.from(name)[0]?.toLocaleUpperCase('uk')||'';
  const button=$('#profileBtn');button.querySelector('svg').style.display=name?'none':'';
  button.querySelector('span')?.remove();
  if(initial){const el=document.createElement('span');el.textContent=initial;button.append(el)}
  $('.pf-face').textContent=initial||'S';
  $('#profileName').textContent=name?'Привіт, '+name+'!':'Мій профіль';
}
function profileEdit(){
  const settings=profileSettings();
  dialog('Мій профіль','<form id="prefs"><label>Ім’я або псевдонім<input type="text" maxlength="32" id="nickname" autocomplete="off" placeholder="Як до тебе звертатись?"></label><label>Хвилин музики на день<select id="dailyGoal"></select></label><p>Дані залишаються в цьому браузері.</p><button class="solid">Зберегти</button></form>');
  $('#nickname').value=settings.name;
  for(const n of [5,10,15,20,30])$('#dailyGoal').add(new Option(n+' хв',String(n),false,n===settings.goal));
  $('#prefs').onsubmit=e=>{
    e.preventDefault();
    const value={name:$('#nickname').value.trim(),goal:+$('#dailyGoal').value};
    if(!store.set('preferences',value))return toast('Браузер не дозволяє зберегти зміни');
    modal.close();renderProfile();
  };
  $('#nickname').focus();
}
function renderProfile(){
  profileHeader();
  const cards=dict(),nReady=cards.filter(due).length,learned=cards.filter(x=>x.box>=5).length;
  const {goal}=profileSettings(),days=practiceDays(),daily=goal*60;
  const week=$('#week');week.replaceChildren();let total=0;
  for(let i=6;i>=0;i--){
    const date=new Date();date.setDate(date.getDate()-i);
    const sec=Math.max(0,Math.floor((Number(days[dateKey(date)])||0)/1000));total+=sec;
    const label=date.toLocaleDateString('uk-UA',{weekday:'short'}),full=date.toLocaleDateString('uk-UA',{day:'numeric',month:'long'});
    const bar=document.createElement('div');bar.setAttribute('role','listitem');bar.setAttribute('aria-label',full+' · '+fmt(sec));
    bar.title=full+' · '+fmt(sec);bar.innerHTML='<i><b></b></i><small>'+label+'</small>';
    bar.style.setProperty('--done',Math.min(100,sec/daily*100)+'%');
    if(!i){
      bar.classList.add('today');
      $('#dailyLabel').textContent='Сьогодні '+fmt(sec)+' із '+goal+' хв'+(sec>=daily?' · Мету досягнуто!':'');
    }
    week.append(bar);
  }
  $('#weeklyLabel').textContent='За 7 днів · '+Math.floor(total/60)+' хв '+total%60+' с прослухано';
  const latest=store.get('continueAt',null),resume=$('#resumeLesson');resume.replaceChildren();
  const active=latest&&latest.at>0&&latest.at<latest.duration&&typeof latest.title==='string';
  const item=document.createElement('button');item.className='lessonLink';
  item.innerHTML='<span class="pfPlay">'+icon('play')+'</span><span><strong></strong><small></small></span>';
  item.querySelector('strong').textContent=active?latest.title:'Обрати пісню';
  item.querySelector('small').textContent=active?latest.artist+' · з '+fmt(latest.at):'Знайди трек для першого заняття';
  item.onclick=()=>{
    if(!active)return profileTab('top');
    if(latest.id==='demo')demo(latest);else openById(latest.id,'',latest);
  };
  resume.append(item);
  const rev=$('#reviewNow');rev.textContent=nReady?'Повторити картки · '+nReady:cards.length?'Переглянути словник':'Додати перше слово';
  rev.onclick=()=>{profileDictionary();if(nReady)startReview();else if(!cards.length)$('#newWord').click()};
  const links=$('#shelfButtons');links.replaceChildren();
  for(const [label,n,key,fn] of [
    ['У словнику',cards.length,'book',()=>profileDictionary()],
    ['Вивчено',learned,'star',()=>profileDictionary('learned')],
    ['В обраному',favs().length,'heart',()=>profileTab('fav')],
    ['Нещодавні',store.get('recent',[]).length,'clock',()=>profileTab('recent')]
  ]){
    const button=document.createElement('button');
    button.innerHTML=icon(key)+'<strong>'+n+'</strong><span>'+label+'</span>';
    button.onclick=fn;links.appendChild(button);
  }
}
function profileTab(target){
  hideSugg();++searchId;sgIn.value='';$('#results').replaceChildren();
  tab=target;store.set('tab',tab);homeView('songs');
  if(target!=='top')$('#tabs').scrollIntoView({block:'start'});
}
function profileDictionary(filter='all'){
  dSearch.value='';dFilter.value=filter;homeView('dict');
}
$('#profileBtn').onclick=()=>homeView(visible($('#profileView'))?'songs':'profile');
$('#editProfile').onclick=profileEdit;
profileHeader();
window.addEventListener('focus',()=>{if(!song&&visible($('#profileView'))&&!modal.open)renderProfile()});
