'use strict';
const DAY=86400000, STEPS=[0,1,2,4,7,15,30];
const uid=()=>crypto.randomUUID?.()||String(Date.now()+Math.random());
const field=(v,max=4000)=>typeof v==='string'?v.trim().slice(0,max):'';
function entry(x,i){
  if(!x||!field(x.phrase))return null;
  return {id:String(x.id??('old-'+i+'-'+x.at)),phrase:field(x.phrase),mean:field(x.mean),line:field(x.line),tr:field(x.tr),
    song:field(x.song,500),star:!!x.star,at:Number(x.at)||0,due:clamp(Number(x.due)||0,0,1e14),box:clamp(Math.floor(+x.box||0),0,STEPS.length-1)};
}
function dict(){
  const d=store.get('dict',[]);
  return Array.isArray(d)?d.map(entry).filter(Boolean):[];
}
function saveDict(d){
  if(!store.set('dict',d)){toast('Не вдалося зберегти картки. Перевір вільне місце в браузері.');return false}
  updDue();return true;
}
const cardKey=x=>wordsKey(x.phrase)+'\n'+wordsKey(x.song||'');
const meaning=x=>x.mean||(!x.line||wordsKey(x.line)===wordsKey(x.phrase)?x.tr:'');
const due=x=>!!meaning(x)&&x.due<=Date.now();
function updDue(){const n=dict().filter(due).length;$('#dueBadge').textContent=n||''}
async function addToDict(o){
  const s=song,items=dict(),item=entry({...o,id:uid(),at:Date.now(),song:s?s.artist+' — '+s.title:''});
  if(!item)return false;
  const existing=items.find(x=>cardKey(x)===cardKey(item));
  if(existing){
    if(!meaning(existing)&&item.mean){existing.mean=item.mean;saveDict(items)}
    toast('Уже є у словнику');return true;
  }
  if(!saveDict([item,...items]))return false;
  toast('Додано у словник');
  if(!meaning(item)&&item.phrase.split(/\s+/).length<=4){
    const m=await wordTr(item.phrase,s);
    if(m){const d=dict(),it=d.find(x=>x.id===item.id);
      if(it&&!it.mean&&it.phrase===item.phrase){it.mean=m;saveDict(d);if(visible($('#dictView')))renderDict()}}
  }
  return true;
}
const dateLabel=t=>new Date(t).toLocaleDateString('uk-UA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const dFilter=$('#dFilter'),dSearch=$('#dSearch'),dSort=$('#dSort');
function renderDict(){
  const d=dict(),q=wordsKey(dSearch.value),ready=d.filter(due).length,missing=d.filter(x=>!meaning(x)).length;
  const next=d.filter(x=>meaning(x)&&!due(x)).sort((a,b)=>a.due-b.due)[0];
  $('#dCount').textContent=d.length||'';
  const rev=$('#revCard');
  const heading=ready?'Повторити сьогодні · '+ready:missing?'Додай переклад':next?'На сьогодні все!':'Збережи перше слово';
  const hint=ready?'Перевір себе на картках зі своїх пісень.':missing?'Відредагуй картки, щоб почати повторення.':next?'Наступне повторення — '+dateLabel(next.due):'Відкрий «Розбір» під час пісні або додай слово вручну.';
  rev.innerHTML=`<span><b>${heading}</b><small>${hint}</small></span><i>${icon(ready?'play':'arrow')}</i>`;
  rev.disabled=!!next&&!ready&&!missing;
  rev.onclick=ready?startReview:missing?()=>{dFilter.value='empty';dSearch.value='';renderDict()}:()=>homeView('songs');
  const predicates={all:()=>true,due,empty:x=>!meaning(x),star:x=>x.star,phrase:x=>/\s/.test(x.phrase),word:x=>!/\s/.test(x.phrase),learned:x=>x.box>=5};
  const list=d.filter(x=>predicates[dFilter.value](x)&&wordsKey([x.phrase,x.mean,x.song,x.line,x.tr].join(' ')).includes(q));
  if(dSort.value==='az')list.sort((a,b)=>a.phrase.localeCompare(b.phrase,'en'));
  else if(dSort.value==='box')list.sort((a,b)=>a.box-b.box||a.due-b.due);
  else list.sort((a,b)=>b.at-a.at);
  const root=$('#dList');root.replaceChildren();
  if(d.length&&!list.length)root.innerHTML='<p class="empty">Нічого не знайдено. Спробуй інший запит або фільтр.</p>';
  for(const x of list){
    const card=document.createElement('article');card.className='di';
    const context=x.line&&wordsKey(x.line)!==wordsKey(x.phrase);
    const progress=!meaning(x)?'Без перекладу':due(x)?'Час повторити':dateLabel(x.due);
    card.innerHTML=`<div class="dihead"><b>${esc(x.phrase)}</b><button aria-label="Вимова">${icon('sound')}</button>
      <button aria-pressed="${x.star}" aria-label="Зірочка">${icon('star')}</button><button aria-label="Редагувати">${icon('edit')}</button></div>
      <div class="meaning">${esc(meaning(x)||'Додай переклад')}</div>
      ${context?`<p>${esc(x.line)}</p><p>${esc(x.tr)}</p>`:''}<small>${esc(x.song)}</small>
      <div class="level"><span aria-label="Рівень ${x.box} із 6">${STEPS.slice(1).map((_,i)=>`<i class="${x.box>i?'on':''}"></i>`).join('')}</span>${progress}</div>`;
    const [voice,star,edit]=card.querySelectorAll('button');
    voice.onclick=()=>say(x.phrase);
    star.onclick=()=>{const entries=dict(),it=entries.find(y=>y.id===x.id);if(it){it.star=!it.star;saveDict(entries);renderDict()}};
    edit.onclick=()=>editWord(x);root.appendChild(card);
  }
  $('#export').disabled=!d.length;
}
function editWord(x={}){
  dialog(x.id?'Редагувати картку':'Нова картка',`<form id="edit">
    <label>Слово або вираз<input id="term" required maxlength="4000" value="${esc(x.phrase)}" placeholder="Наприклад, turn it up"></label>
    <label>Переклад<input id="translation" required maxlength="4000" value="${esc(meaning(x))}" placeholder="Зроби гучніше"></label>
    <label>Приклад у контексті<input id="example" maxlength="4000" value="${esc(x.line)}"></label>
    <label>Переклад прикладу<input id="exampleTr" maxlength="4000" value="${esc(x.tr)}"></label>
    <div class="error" role="alert"></div>
    <div class="actions">${x.id?'<button class="danger" type="button" id="delete">Видалити</button>':''}<button class="solid">Зберегти</button></div></form>`);
  $('#term').focus();
  $('#edit').onsubmit=e=>{
    e.preventDefault();
    const d=dict(),item=entry({...x,id:x.id||uid(),at:x.at||Date.now(),phrase:$('#term').value,mean:$('#translation').value,line:$('#example').value,tr:$('#exampleTr').value});
    if(!item?.mean)return $('.error').textContent='Заповни слово й переклад.';
    if(d.some(y=>y.id!==item.id&&cardKey(y)===cardKey(item)))return $('.error').textContent='Така картка вже є.';
    if(x.id&&wordsKey(item.phrase)!==wordsKey(x.phrase)){item.due=0;item.box=0}
    if(saveDict(x.id?d.map(y=>y.id===x.id?item:y):[item,...d])){
      modal.close();if(!x.id){dSearch.value='';dFilter.value='all'}renderDict();
    }else $('.error').textContent='Недостатньо місця в браузері.';
  };
  if(x.id)$('#delete').onclick=e=>{
    if(!e.target.dataset.again){e.target.textContent='Точно видалити?';e.target.dataset.again='1';return}
    if(saveDict(dict().filter(y=>y.id!==x.id))){modal.close();renderDict()}
  };
}
$('#newWord').onclick=()=>editWord();
dSearch.oninput=dFilter.onchange=dSort.onchange=renderDict;
$('#export').onclick=()=>{
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,cards:dict()},null,2)],{type:'application/json'}));
  a.download='Singlish-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
};
$('#import').onclick=()=>$('#backup').click();
$('#backup').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value='';
  try{
    if(f.size>6000000)throw Error();
    const data=JSON.parse(await f.text()),cards=Array.isArray(data)?data:data.cards;
    if(!Array.isArray(cards)||cards.length>15000)throw Error();
    const d=dict(),seen=new Set(d.map(cardKey)),newCards=[];
    for(const card of cards){
      const x=entry(card);
      if(x&&!seen.has(cardKey(x))){seen.add(cardKey(x));x.id=uid();newCards.push(x)}
    }
    if(!newCards.length)return toast('Немає нових карток для імпорту');
    if(saveDict([...newCards,...d])){dSearch.value='';dFilter.value='all';renderDict();toast('Додано карток · '+newCards.length)}
  }catch{toast('Потрібна резервна копія Singlish у форматі JSON до 6 МБ.')}
};
let rq=null;
function startReview(){
  const q=dict().filter(due).sort((a,b)=>a.due-b.due).slice(0,20);
  if(!q.length)return renderDict();
  rq={q,total:q.length,done:0,known:0};show($('#review'));$('#home').inert=true;showCard();
}
function finishReview(){
  rq=null;show($('#review'),false);$('#home').inert=false;renderDict();$('#revCard').focus();
}
function showCard(){
  const r=$('#review'),x=rq.q.shift();
  if(!x){
    const n=dict().filter(due).length;
    r.innerHTML=`<div class="rv"><div class="rvcard"><div class="p">Готово!</div><p>Карток у сесії · ${rq.total}</p><p>Згадано · ${rq.known}</p><p>${n?'Ще на повторення · '+n:'На сьогодні все.'}</p><div class="rvbtns"><button id="rvEnd">До словника</button></div></div></div>`;
    $('#rvEnd').onclick=finishReview;$('#rvEnd').focus();return;
  }
  const next=STEPS[Math.min(STEPS.length-1,x.box+1)];
  r.innerHTML=`<div class="rv"><div class="rvbar"><i style="width:${100*rq.done/rq.total}%"></i></div><div class="rvcard">
    <small>${x.again?'Ще одна спроба':'Картка '+(rq.done+1)+' з '+rq.total}</small>
    <div class="p">${esc(x.phrase)} <button id="rvSay" aria-label="Вимова">${icon('sound')}</button></div>
    ${x.line&&x.line!==x.phrase?`<div class="ctx">${esc(x.line)}</div>`:''}<div class="src">${esc(x.song)}</div>
    <div class="ans hidden" id="rvAns"><b>${esc(meaning(x))}</b>${x.tr&&x.tr!==meaning(x)?`<div class="ctx">${esc(x.tr)}</div>`:''}</div>
    <div class="rvbtns"><button id="rvShow">Показати переклад</button></div>
    <div class="rvbtns hidden" id="grades"><button class="no" id="rvNo">Повторити<br><small>${x.again?'через 10 хв':'у цій сесії'}</small></button>
    <button id="rvYes">Пам’ятаю<br><small>через ${next} дн.</small></button></div></div><button class="rvx" id="rvQuit">Завершити</button></div>`;
  $('#rvSay').onclick=()=>say(x.phrase);
  $('#rvShow').onclick=()=>{show($('#rvAns'));show($('#rvShow').parentElement,false);show($('#grades'));$('#rvYes').focus()};
  function grade(ok){
    const d=dict(),it=d.find(y=>y.id===x.id);
    if(it){
      it.box=ok?Math.min(STEPS.length-1,it.box+1):0;
      it.due=Date.now()+(ok?STEPS[it.box]*DAY:x.again?600000:0);
      if(!saveDict(d))return;
    }
    if(!ok&&!x.again)rq.q.push({...x,box:0,again:true});
    else{rq.done++;if(ok)rq.known++}
    showCard();
  }
  $('#rvYes').onclick=()=>grade(true);$('#rvNo').onclick=()=>grade(false);$('#rvQuit').onclick=finishReview;$('#rvShow').focus();
}
window.addEventListener('storage',e=>{if(e.key==='singlish.dict'){updDue();if(visible($('#dictView')))renderDict()}});
window.addEventListener('focus',()=>{updDue();if(visible($('#dictView'))&&!modal.open&&!rq)renderDict()});
updDue();
