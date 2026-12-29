'use strict';
const modal = $('#modal'), content = $('#content');
function dialog(title, html){
  $('#heading').textContent=title;
  content.innerHTML=html;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
$('.dismiss').onclick=()=>modal.close();
modal.onclick=e=>{if(e.target===modal&&e.clientX<modal.getBoundingClientRect().left)modal.close()};
modal.onclose=()=>{if(!modal.open)content.replaceChildren()};
let tab=store.get('tab','top'), searchId=0, request=0, lastScroll=0;
const suggestions=IDEAS.map(q=>{const [artist,track]=q.split(' — ');return {artist,track}});
let chart=suggestions;
function homeView(v){
  const dictionary=v==='dict';
  show($('#songs'),!dictionary);show($('#dictView'),dictionary);
  document.querySelectorAll('#hnav button').forEach(b=>{b.classList.toggle('on',b.dataset.v===v);b.setAttribute('aria-pressed',String(b.dataset.v===v))});
  if(dictionary)renderDict();else refreshChips();
  scrollTo(0,0);
}
$('#brand').onclick=()=>homeView('songs');
document.querySelectorAll('#hnav button').forEach(b=>b.onclick=()=>homeView(b.dataset.v));
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.t;store.set('tab',tab);refreshChips()});
function refreshChips(){
  document.querySelectorAll('#tabs button').forEach(b=>{b.classList.toggle('on',b.dataset.t===tab);b.setAttribute('aria-pressed',String(b.dataset.t===tab))});
  const root=$('#tablist');root.replaceChildren();
  const list=tab==='fav'?favs():tab==='recent'?store.get('recent',[]).map(q=>{
    if(typeof q!=='string')return q;
    const [artist,...track]=q.split(' — ');return {artist,track:track.join(' — ')}
  }):chart;
  if(!list.length)root.innerHTML=`<p class="empty">${tab==='fav'?'Натисни ♡ у плеєрі, щоб зберегти пісню тут.':'Тут з’являться пісні, які ти відкриєш.'}</p>`;
  list.slice(0,30).forEach((r,i)=>{
    const item=document.createElement('div');item.className='songrow';
    const art=r.cover&&/^https:\/\//.test(r.cover)?`<img src="${esc(r.cover)}" alt="" loading="lazy">`:'';
    item.innerHTML=`<button class="row"><span class="num">${String(i+1).padStart(2,'0')}</span><span class="art art${i%6}">${art}</span>
      <span class="title"><b>${esc(r.track)}</b><small>${esc(r.artist)}</small></span><i>${icon('play')}</i></button>`;
    const img=item.querySelector('img');if(img)img.onerror=()=>img.remove();
    item.querySelector('button').onclick=()=>r.id==='demo'?demo():r.id?openById(r.id,r.cover):playRec(r);
    if(tab==='fav'){
      const remove=document.createElement('button');remove.innerHTML=icon('heart');remove.className='unfav';remove.setAttribute('aria-label','Прибрати з обраного');
      remove.onclick=()=>{store.set('favs',favs().filter(x=>x.id!==r.id));refreshChips()};item.appendChild(remove);
    }
    root.appendChild(item);
  });
}
refreshChips();
if(navigator.onLine)jsonp(DZ+'/chart/0/tracks?limit=30',5500).then(d=>{
  const list=d.data.filter(t=>t.artist?.name&&t.title).map(t=>({artist:t.artist.name,track:t.title_short||t.title,cover:t.album?.cover_medium}));
  if(list.length){chart=list;if(tab==='top')refreshChips()}
}).catch(()=>{});
sgIn.addEventListener('input',()=>{++searchId;$('#results').replaceChildren()});
$('#results').addEventListener('click',e=>{if(e.target.closest('.clearResults')){sgIn.value='';$('#results').replaceChildren();sgIn.focus()}});
new MutationObserver(()=>{
  const r=$('#results');
  if(!r.childElementCount||r.querySelector('.clearResults'))return;
  const bar=document.createElement('div');bar.className='rhead';
  bar.innerHTML=`<b>Результати пошуку</b><button class="clearResults" aria-label="Очистити пошук">${icon('x')}</button>`;r.prepend(bar);
}).observe($('#results'),{childList:true});
function busy(label){
  $('#loading div').textContent=label;show($('#loading'));return ++request;
}
$('#loading button').onclick=()=>{++request;show($('#loading'),false)};
async function fetchTrack(fn,cover){
  const id=busy('Шукаю текст…');
  try{
    const x=await fn();if(id!==request)return;
    show($('#loading'),false);
    if(!x)return toast('Текст не знайдено. Спробуй пошук за назвою.');
    await playTrack(x,cover);
  }catch{if(id===request){show($('#loading'),false);toast('Не вдалося відкрити пісню. Перевір з’єднання.')}}
}
function openById(id,cover){return fetchTrack(()=>getJSON(LRC+'/get/'+encodeURIComponent(id)),cover)}
function playRec(r){return fetchTrack(async()=>{const list=await searchSongs(r.artist+' — '+r.track);return list.find(x=>x.syncedLyrics)||list.find(x=>x.plainLyrics)},r.cover)}
function plainLines(text,duration){
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  const intro=Math.min(5,duration*.06);
  return lines.map((en,i)=>({en,t:intro+i*(duration-2*intro)/lines.length}));
}
function usable(lines){return lines.filter(l=>l.en&&!/^[♪\s]*$/.test(l.en)&&Number.isFinite(l.t))}
function remember(s){
  if(!s.meta&&s.id!=='demo')return;
  const item=s.meta?{...s.meta,cover:s.cover}:{id:'demo',track:s.title,artist:s.artist};
  const old=store.get('recent',[]).filter(x=>typeof x==='string'?x!==item.artist+' — '+item.track:x.id!==item.id);
  store.set('recent',[item,...old].slice(0,15));refreshChips();
}
function demo(){
  // Use the pre-rendered original so the first tap can start playback on mobile.
  const s={...DEMO,lyrDur:DEMO.duration};
  start(s,new FilePlayer('paper-stars.wav',s.duration,true),true);
}
$('#demo').onclick=demo;
const webPage=location.protocol==='https:'||location.protocol==='http:';
const validVideoId=id=>typeof id==='string'&&/^[\w-]{11}$/.test(id);
function ytId(raw){
  const value=String(raw||'').trim();
  if(validVideoId(value))return value;
  try{
    const u=new URL(/^https?:\/\//i.test(value)?value:'https://'+value);
    if(!/^(?:[a-z0-9-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)$/.test(u.hostname))return null;
    const parts=u.pathname.split('/').filter(Boolean);
    const id=u.hostname.endsWith('youtu.be')?parts[0]:u.searchParams.get('v')||(/^(shorts|live|embed|v)$/.test(parts[0])?parts[1]:null);
    return validVideoId(id)?id:null;
  }catch{return null}
}
function watchLink(id){return 'https://www.youtube.com/watch?v='+encodeURIComponent(id)}
function searchLink(s){return 'https://www.youtube.com/results?search_query='+encodeURIComponent(s.artist+' '+s.title)}
// A normal outbound link lets the listener open the official page even when embedding fails.
function officialLink(s){
  const artist=s.artist.trim().toLowerCase().replace(/!$/,'');
  return artist==='wham'&&/^last christmas$/i.test(s.title.trim())?'https://www.youtube.com/watch?v=E8gmARGvPlI':'';
}
function videoMessage(code){
  return ({
    2:'Перевір посилання на відео.',
    5:'Браузер не зміг відтворити це відео.',
    100:'Відео видалене або приватне.',
    101:'Власник дозволяє дивитися це відео лише на YouTube.',
    150:'Власник заборонив перегляд цього відео у вбудованому плеєрі.',
    153:'YouTube не отримав адресу сайту. Спробуй відкрити Singlish у браузері за вебадресою.',
    timeout:'YouTube не відповів вчасно. Спробуй ще раз або відкрий відео окремо.',
    offline:'Не вдалося підключитися до YouTube. Перевір з’єднання.'
  })[code]||'Це відео недоступне. Спробуй інший запис.';
}
function chooseMedia(s,msg='',candidate=''){
  const id=validVideoId(candidate)?candidate:null;
  const direct=officialLink(s)||(id?watchLink(id):'');
  const hint=webPage?'Встав посилання на відео з YouTube або вибери свій файл.':'Цей HTML відкрито з пристрою. YouTube не отримує адресу сайту й може показати помилку 153. Відкрий відео окремо або вибери свій файл для караоке.';
  dialog('Звук для пісні',`<p class="songInfo">${esc(s.artist)} · ${esc(s.title)} · ${fmt(s.lyrDur)}</p>
    <p>${esc(msg||hint)}</p>
    <div class="sourceLinks">
      ${direct?`<a class="solid" id="watchVideo" rel="noopener" target="_blank" href="${direct}">Відкрити на YouTube ↗</a>`:''}
      <a class="ghost" rel="noopener" target="_blank" href="${searchLink(s)}">${direct?'Інші версії':'Знайти на YouTube'} ↗</a>
    </div>
    ${webPage?`<form id="linkForm"><label>Посилання YouTube<input required id="videoURL" placeholder="https://youtu.be/…" autocomplete="off"></label>
      <button class="solid">Відкрити в Singlish</button></form>`:''}
    <label class="file">Аудіофайл для караоке<input type="file" accept="audio/*" id="attach"></label><div class="error" role="alert"></div>`);
  if(webPage)$('#linkForm').onsubmit=e=>{
    e.preventDefault();const id=ytId($('#videoURL').value.trim());
    if(!id)return $('.error').textContent='Перевір посилання на відео.';
    modal.close();playVideo({...s},[{id}]);
  };
  $('#attach').onchange=()=>{const f=$('#attach').files[0];if(!f)return;modal.close();start({...s},new FilePlayer(URL.createObjectURL(f),s.lyrDur),true)};
}
async function playTrack(x,cover){
  if(!x.syncedLyrics&&!x.plainLyrics)return toast('Для цієї пісні немає тексту');
  const duration=Number(x.duration)||180;
  let lines=usable(parseLRC(x.syncedLyrics||''));
  const approx=!lines.length;
  if(approx)lines=usable(plainLines(x.plainLyrics||'',duration));
  if(!lines.length)return toast('У цьому записі немає рядків для караоке.');
  const s={id:'lrc'+x.id,lyrDur:duration,title:x.trackName,artist:x.artistName,lines,approx,
    langs:[['uk','UA']],meta:{id:x.id,track:x.trackName,artist:x.artistName},cover:cover||''};
  const saved=store.get('video:'+s.id,null);
  if(!webPage)return chooseMedia(s,'',saved);
  const id=busy('Підбираю відео…');
  const list=validVideoId(saved)?[{id:saved}]:await Promise.race([findVideos(s.artist,s.title,duration).catch(()=>[]),new Promise(r=>setTimeout(()=>r([]),6100))]);
  if(request!==id)return;
  const videos=list.filter(v=>validVideoId(v.id));
  if(!videos.length){show($('#loading'),false);return chooseMedia(s)}
  const best=videos.find(v=>v.len&&Math.abs(v.len-duration)<=2&&v.score<videos[0].score+12);
  if(best&&best!==videos[0])videos.unshift(...videos.splice(videos.indexOf(best),1));
  await matchTimings(s,videos[0].len,id);
  if(id===request){show($('#loading'),false);playVideo(s,videos)}
}
// Compare recordings of the same title and artist to avoid a timing outlier.
async function matchTimings(s,length,id){
  if(!length||s.approx||!s.meta)return;
  const cleaned=v=>v.toLowerCase().replace(/\([^)]*\)|\[[^\]]*\]/g,'').replace(/[^\p{L}\d]/gu,'');
  const variant=/\b(live|cover|remix|karaoke|acoustic|instrumental|extended|slowed|sped up)\b/i;
  const sameVariant=v=>(v.match(variant)?.[0]||'').toLowerCase();
  try{
    const query=encodeURIComponent(s.artist+' '+s.title.replace(/\([^)]*\)/g,'').trim());
    const all=await getJSON(LRC+'/search?q='+query,2200);
    if(id!==request)return;
    const versions=[{duration:s.lyrDur,lines:s.lines,id:s.meta.id}];
    for(const x of all){
      if(!x.syncedLyrics||x.id===s.meta.id||Math.abs(x.duration-length)>2||
         cleaned(x.trackName)!==cleaned(s.title)||cleaned(x.artistName)!==cleaned(s.artist)||sameVariant(x.trackName)!==sameVariant(s.title))continue;
      const lines=usable(parseLRC(x.syncedLyrics));
      if(lines.length>=s.lines.length*.65)versions.push({duration:x.duration,lines,id:x.id});
    }
    const best=Math.min(...versions.map(x=>Math.abs(x.duration-length)));
    const matches=versions.filter(x=>Math.abs(x.duration-length)<=best+.6).sort((a,b)=>a.lines[0].t-b.lines[0].t);
    const pick=matches[Math.floor((matches.length-1)/2)];
    if(pick.id!==s.meta.id){s.lines=pick.lines;s.lyrDur=pick.duration;s.id='lrc'+pick.id;s.meta.id=pick.id}
  }catch{/* Keep the selected version if the catalogue is slow or unavailable. */}
}
let ytReady;
function loadYT(){
  if(window.YT?.Player)return Promise.resolve();
  if(!ytReady)ytReady=new Promise((res,rej)=>{
    const script=document.createElement('script');
    const timer=setTimeout(()=>{script.remove();rej(Error('timeout'))},9000);
    window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);res()};
    script.onerror=()=>{clearTimeout(timer);rej(Error('offline'))};
    script.src='https://www.youtube.com/iframe_api';document.head.appendChild(script);
  }).catch(e=>{ytReady=null;throw e});
  return ytReady;
}
class Video{
  constructor(list,duration){this.yt=true;this.list=list;this.fallback=duration;this.k=0}
  async init(){
    await loadYT();if(player!==this)return;
    $('#ytwrap').querySelectorAll('#yt,iframe').forEach(n=>n.remove());
    const mount=document.createElement('div');mount.id='yt';$('#ytwrap').appendChild(mount);
    await new Promise((res,rej)=>{
      this.cancelInit=()=>{clearTimeout(this.timer);rej(Error('closed'))};
      this.timer=setTimeout(()=>{this.failed=true;rej(Error('timeout'))},12000);
      this.p=new YT.Player('yt',{videoId:this.list[0].id,width:480,height:270,playerVars:{playsinline:1,rel:0,controls:1,origin:location.origin},events:{
        onReady:()=>{if(player!==this||this.failed)return;clearTimeout(this.timer);this.ready=true;res()},
        onStateChange:e=>{
          if(player!==this||this.failed)return;
          if(e.data===1){store.set('video:'+song.id,this.list[this.k].id);setRate(rate);setStatus(song.approx?'Приблизний час рядків':'')}
          if(e.data===0)onEnd();
          setPlayIcon();
        },
        onAutoplayBlocked:()=>{if(player===this&&!this.failed)setStatus('Натисни ▶ у вікні YouTube, щоб почати відтворення.')},
        onError:e=>{
          if(player!==this||this.failed)return;
          const code=Number(e.data);
          if(this.ready&&[2,5,100,101,150].includes(code)&&this.k+1<Math.min(this.list.length,4)){
            setStatus('Пробую іншу версію…');this.raw=null;
            this.p.loadVideoById(this.list[++this.k].id);
            return;
          }
          clearTimeout(this.timer);this.failed=true;
          if(!this.ready)rej(Error(String(code)));else mediaError(this,code);
        }
      }});
    });
  }
  get duration(){return (this.ready&&this.p.getDuration())||this.fallback}
  get playing(){return this.ready&&this.p.getPlayerState()===1}
  time(){
    if(!this.ready)return 0;
    const raw=this.p.getCurrentTime()||0,now=performance.now();
    if(this.raw!==raw||!this.playing){this.raw=raw;this.at=now}
    return raw+Math.min(.45,(now-this.at)/1000)*rate;
  }
  play(){if(this.failed)return chooseMedia(song,this.reason,this.list[this.k].id);if(this.ready)this.p.playVideo();else toast('Відео ще завантажується')}
  pause(){if(this.ready)this.p.pauseVideo()}
  seek(t){if(this.ready){this.raw=null;this.p.seekTo(t,true)}}
  destroy(){this.ready=false;this.cancelInit?.();this.p?.destroy?.();this.p=null;$('#yt')?.remove()}
}
function mediaError(p,code){
  if(player!==p)return;
  if(game)quitGame(true);stopLineTimer();
  if([2,100,101,150].includes(+code))store.set('video:'+song.id,null);
  p.failed=true;
  p.reason=(Number.isInteger(+code)?'YouTube · '+code+'. ':'')+videoMessage(code);
  p.destroy();show($('#ytwrap'),false);setPlayIcon();setStatus('');
  show($('#vidBtn').closest('.mrow'),false);
  const videoId=p.list[p.k].id;
  const again=()=>chooseMedia(song,p.reason,videoId);
  const notice=$('#videoNotice');
  notice.innerHTML='<button>Вибрати інше джерело звуку</button>';
  notice.firstChild.onclick=again;show(notice);
  again();
}
async function playVideo(s,ids){
  const p=new Video(ids,s.lyrDur);start(s,p,false);setStatus('Завантажую відео…');
  try{await p.init();if(player!==p||p.failed)return;$('#dur').textContent=fmt(p.duration);setStatus(s.approx?'Приблизний час рядків':'');setRate(rate)}
  catch(error){mediaError(p,error.message)}
}
$('#replaceMedia').onclick=()=>{player.pause();show($('#more'),false);chooseMedia(song,player.reason,player.list?.[player.k]?.id)};
$('#vidBtn').onclick=()=>{
  const small=$('#ytwrap').classList.toggle('compact');$('#vidBtn').textContent=small?'Більший розмір':'Менший розмір';
};
$('#upload').onclick=()=>{
  dialog('Своя пісня',`<p>Аудіо залишається на твоєму пристрої. Для точного караоке завантаж LRC із часом рядків.</p>
  <form id="own"><label>Аудіофайл<input required id="audio" type="file" accept="audio/*"></label>
  <label>Текст пісні · LRC або TXT<input id="textFile" type="file" accept=".lrc,.txt,text/plain"></label>
  <label>Або встав англійський текст<textarea id="lines" rows="4" maxlength="60000" placeholder="Кожен рядок окремо"></textarea></label>
  <label class="check"><input type="checkbox" id="online">Дозволити надсилати текст онлайн для перекладу та розбору з ШІ</label>
  <div class="error" role="alert"></div><button class="solid">Відкрити у плеєрі ${icon('arrow')}</button></form>`);
  let reading=false;
  $('#textFile').onchange=async e=>{
    const f=e.target.files[0],box=$('#lines'),err=$('.error');if(!f)return;
    if(f.size>200000)return err.textContent='Обери текст до 200 КБ.';
    reading=true;try{box.value=await f.text();err.textContent=''}catch{err.textContent='Не вдалося прочитати текст.'}finally{reading=false}
  };
  $('#own').onsubmit=async e=>{
    e.preventDefault();if(reading)return;
    const file=$('#audio').files[0],text=$('#lines').value.trim(),online=$('#online').checked,err=$('.error');
    if(!text||text.length>60000||text.split('\n').length>1200)return err.textContent='Додай текст до 60 000 знаків і 1 200 рядків.';
    const p=new FilePlayer(URL.createObjectURL(file),180);
    const btn=$('#own button');btn.disabled=true;err.textContent='Зчитую аудіо…';
    try{
      await new Promise((res,rej)=>{const t=setTimeout(rej,12000);p.a.onloadedmetadata=()=>{clearTimeout(t);res()};p.a.onerror=()=>{clearTimeout(t);rej()}});
      if(!err.isConnected||!modal.open){p.destroy();return}
      let lines=usable(parseLRC(text));const approx=!lines.length;
      if(approx)lines=usable(plainLines(text,p.duration));
      if(!lines.length||lines.length>1200||lines[0].t>=p.duration)throw Error();
      const s={id:'local:'+file.size+':'+file.lastModified,local:true,online,approx,title:file.name.replace(/\.[^.]+$/,''),artist:'Своя пісня',
        lines,lyrDur:p.duration,langs:online?[['uk','UA']]:[]};
      modal.close();start(s,p,true);
    }catch{p.destroy();err.textContent='Перевір формат аудіо й час рядків у тексті.';btn.disabled=false}
  };
};
function start(s,p,play){
  if(!song)lastScroll=scrollY;
  lang=store.get('lang','uk');
  openSong(s,p);remember(s);
  if(s.meta&&!s.approx)attachWordTimes({id:s.meta.id,artistName:s.artist,trackName:s.title,duration:s.lyrDur},s);
  if(s.meta||s.online)translateSong(s);
  if(play)p.play();
}
let lineTimer,lineRange,markA=null,frameTime=-1,framePlaying,lastTick=0;
function setPlayIcon(){
  const playing=!!player?.playing;
  if($('#playbtn').dataset.playing===String(playing))return;
  $('#playbtn').dataset.playing=String(playing);
  $('#playbtn').innerHTML=playing?ICON_PAUSE:ICON_PLAY;
  $('#playbtn').setAttribute('aria-label',playing?'Пауза':'Грати');
  document.body.classList.toggle('isplaying',playing);
}
function paintFrame(t){
  const playing=!!player.playing;
  if(framePlaying!==playing){framePlaying=playing;setPlayIcon()}
  if(frameTime===t&&cur!==-2&&!game&&(mode!=='study'||studyCur!==-2))return false;
  frameTime=t;
  const now=performance.now();
  if(now-lastTick>50||!playing||cur===-2){
    lastTick=now;
    if(!seeking){
      const value=Math.round(t/(player.duration||1)*1000);
      $('#seek').value=value;$('#seek').style.setProperty('--pct',value/10+'%');
      if($('#cur').textContent!==fmt(t))$('#cur').textContent=fmt(t);
    }
    if($('#dur').textContent!==fmt(player.duration))$('#dur').textContent=fmt(player.duration);
  }
  return true;
}
function preparePlayer(s,p){
  show($('#videoNotice'),false);
  frameTime=-1;framePlaying=null;seeking=false;studyOpen=-1;show($('#linePicker'),false);
  $('#vidBtn').textContent='Менший розмір';$('#ytwrap').classList.remove('compact');
  for(const id of ['replaceMedia','recBtn','vidBtn'])show($('#'+id).closest('.mrow'),id==='vidBtn'?p.yt:s.meta);
  show($('#langs').closest('.mrow'),!!s.langs.length);
  setRate(1);updateSync();updateLoop();$('#recBtn').classList.remove('on');
  if(p.a){
    p.a.addEventListener('loadedmetadata',()=>{if(player===p&&s.approx){
      const timed=plainLines(s.lines.map(l=>l.en).join('\n'),p.duration);
      s.lines.forEach((l,i)=>l.t=timed[i].t);cur=-2;
    }});
    p.a.onended=()=>{if(player===p)onEnd()};
    p.a.onplay=p.a.onpause=()=>{if(player===p)setPlayIcon()};
    p.a.onerror=()=>{if(player===p)toast('Не вдається відкрити аудіо. Перевір формат файлу.')};
  }
}
function onEnd(){
  if(lineRange?.loop){player.seek(lineRange.from);player.play();return}
  stopLineTimer();setPlayIcon();
  if(game)endGame();else if(song.meta)showRecs();
}
function teardown(){
  closeBubble();if(game)quitGame(true);stopLineTimer();endBrowse();
  cancelAnimationFrame(raf);window.speechSynthesis?.cancel();
  const old=player;player=null;song=null;old?.destroy();
  document.body.classList.remove('isplaying');
  ['gstart','more','recs','ytwrap'].forEach(id=>show($('#'+id),false));
}
$('#back').onclick=()=>{teardown();show($('#player'),false);show($('#home'));scrollTo(0,lastScroll)};
$('#moreBtn').onclick=()=>{closeBubble();show($('#more'),!visible($('#more')))};
$('#moreClose').onclick=()=>show($('#more'),false);
document.addEventListener('click',e=>{if(!e.target.closest('#more,#moreBtn'))show($('#more'),false)});
function setRate(n){
  if(player?.a){player.a.preservesPitch=true;player.a.playbackRate=n}
  if(player?.yt&&player.ready){
    const supported=player.p.getAvailablePlaybackRates?.()||[];
    if(supported.length&&!supported.includes(n)){toast('Цей запис не підтримує таку швидкість');n=1}
    player.p.setPlaybackRate(n);
  }
  rate=n;$('#speed').value=String(n).replace(/^0\./,'.');
  document.querySelectorAll('[data-a="slow"]').forEach(b=>b.classList.toggle('on',rate===.75));
}
$('#speed').onchange=e=>setRate(+e.target.value);
$('#alignNow').onclick=()=>{
  const panel=$('#linePicker');if(visible(panel)){show(panel,false);return}
  const pick=$('#pickLine');pick.replaceChildren(...song.lines.map((l,i)=>new Option(fmt(l.t)+' · '+l.en,String(i))));
  pick.value=String(nowLine());show(panel);
};
$('#syncLine').onclick=()=>{
  const selected=song.lines[+$('#pickLine').value];
  const shift=Math.round(100*(player.time()-selected.t))/100;
  if(Math.abs(shift)>60)return toast('Зсув понад хвилину. Перевір версію пісні.');
  stopLineTimer();sync=shift;store.set('sync:'+song.id,sync);cur=-2;
  updateSync();show($('#linePicker'),false);show($('#more'),false);
  toast('Рядок синхронізовано');
};
function togglePlay(){
  if(!player||game?.waiting||game?.done||visible($('#gstart')))return;
  if(player.playing)player.pause();else{
    if(player.time()>=player.duration-.05)player.seek(0);
    player.play();
  }
  setPlayIcon();
}
$('#playbtn').onclick=togglePlay;
function seekTo(t){
  if(!player||game?.waiting)return;
  if(lineRange)stopLineTimer();player.seek(clamp(t,0,player.duration-.01));cur=-2;
}
const nowLine=()=>atLine(cur>=0?cur:Math.max(0,song.lines.findLastIndex(l=>l.t+sync<=player.time()+.05)));
function jumpLine(i,play=true){if(game?.waiting)return;seekTo(song.lines[atLine(i)].t+sync);endBrowse();if(play&&!player.playing)player.play()}
$('#prev').onclick=()=>jumpLine(nowLine()-1,player.playing);
$('#next').onclick=()=>jumpLine(cur<0?0:cur+1,player.playing);
$('#rew').onclick=()=>seekTo(player.time()-10);
$('#ffw').onclick=()=>seekTo(player.time()+10);
$('#seek').oninput=e=>{seeking=true;$('#cur').textContent=fmt(e.target.value/1000*player.duration);e.target.style.setProperty('--pct',e.target.value/10+'%')};
$('#seek').onchange=e=>{seeking=false;seekTo(e.target.value/1000*player.duration)};
$('#seek').onpointercancel=()=>{seeking=false;cur=-2};
function updateSync(delta){
  if(delta!=null){
    stopLineTimer();sync=delta?clamp(Math.round((sync+delta)*100)/100,-60,60):0;store.set('sync:'+song.id,sync);cur=-2;
  }
  $('#shift').textContent=(sync>0?'+':'')+sync+' с';
}
$('#earlier').onclick=()=>updateSync(-.25);
$('#later').onclick=()=>updateSync(.25);
$('#shift').onclick=()=>updateSync(0);
function updateLoop(){
  const active=!!lineRange?.loop;
  $('#repeat').setAttribute('aria-pressed',String(active));
  $('#repeat').title=active?'Вимкнути повтор':'Повторити рядок по колу';
  $('#markA').textContent=markA==null?'A':'A '+fmt(markA);
  $('#markB').textContent=active&&markA!=null?'B '+fmt(lineRange.to):'B';
  document.querySelectorAll('.sl [data-a="loop"]').forEach(b=>b.classList.toggle('on',loopLine===+b.closest('.sl').dataset.i));
}
function stopLineTimer(){
  clearInterval(lineTimer);lineTimer=null;lineRange=null;loopLine=null;markA=null;updateLoop();
}
function playRange(start,end,loop,i=null){
  if(game)return;
  stopLineTimer();
  const p=player,from=clamp(start,0,p.duration-.05),to=Math.min(end,p.duration);
  if(to-from<.1)return toast('Перевір зсув тексту');
  loopLine=loop?i:null;if(i===null)markA=from;
  lineRange={from,to,loop};updateLoop();p.seek(from);p.play();cur=-2;
  let wait=performance.now()+(p.yt?420:60);
  lineTimer=setInterval(()=>{
    if(!p.playing||performance.now()<wait)return;
    const t=p.time();
    if(t>=to-.025){
      if(loop){p.seek(from);wait=performance.now()+(p.yt?400:60)}
      else{p.pause();stopLineTimer();setPlayIcon()}
    }
  },30);
}
function playLine(i,loop,j=i){
  const L=song.lines;
  playRange(L[i].t+sync-.025,(L[j+1]?.t??Math.min(player.duration-sync,L[j].t+6))+sync,loop,i);
}
$('#repeat').onclick=()=>lineRange?.loop?stopLineTimer():playLine(nowLine(),true);
$('#markA').onclick=()=>{stopLineTimer();markA=player.time();updateLoop();toast('Натисни B наприкінці фрагмента')};
$('#markB').onclick=()=>{if(markA==null||player.time()-markA<.5)return toast('Спершу вибери A, а потім B хоча б за пів секунди');playRange(markA,player.time(),true)};
$('#clearAB').onclick=stopLineTimer;
function focusStudy(){
  requestAnimationFrame(()=>{
    if(!song||mode!=='study')return;
    const l=$('#study').children[nowLine()+1];if(l)$('#study').scrollTop=Math.max(0,l.offsetTop-60);
  });
}
$('#study').onkeydown=e=>{if(e.target.matches('.sl .en')&&['Enter',' '].includes(e.key)){e.preventDefault();e.target.click()}};
document.addEventListener('keydown',e=>{
  if(modal.open)return;
  if(e.key==='Escape'){
    if(visible($('#loading')))$('#loading button').click();
    else if(visible($('#review')))($('#rvQuit')||$('#rvEnd'))?.click();
    else if(visible($('#bubble')))closeBubble();
    else if(visible($('#more')))show($('#more'),false);
    else if(visible($('#recs')))$('#recsClose').click();
    else if(visible($('#gstart')))$('#gCancel').click();
    else if(game)quitGame();
    else if(song)$('#back').click();
    return;
  }
  if(!player||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('textarea,input,select,[contenteditable]')||visible($('#gstart'))||visible($('#gres')))return;
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();togglePlay()}
  if(!game&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();const dir=e.key==='ArrowLeft'?-1:1;
    if(e.shiftKey)jumpLine(nowLine()+dir,player.playing);else seekTo(player.time()+5*dir);
  }
});

