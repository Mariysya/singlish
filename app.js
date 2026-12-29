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
const themeButton=$('#theme');
function setTheme(dark){
  document.documentElement.dataset.theme=dark?'dark':'light';
  themeButton.setAttribute('aria-pressed',String(dark));
  themeButton.title=dark?'Увімкнути світлу тему':'Увімкнути темну тему';
  $('meta[name=theme-color]').content=dark?'#14151c':'#fcfbfe';
}
setTheme(store.get('theme','light')==='dark');
themeButton.onclick=()=>{setTheme(document.documentElement.dataset.theme!=='dark');store.set('theme',document.documentElement.dataset.theme)};
function layout(name){
  $('#tablist').classList.toggle('rows',name==='list');
  for(const id of ['tiles','list'])$('#'+id).setAttribute('aria-pressed',String(name===id));
}
layout(store.get('layout','tiles'));
for(const id of ['tiles','list'])$('#'+id).onclick=()=>{layout(id);store.set('layout',id)};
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
document.querySelectorAll('#tabs [data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;store.set('tab',tab);refreshChips()});
function refreshChips(){
  document.querySelectorAll('#tabs [data-t]').forEach(b=>{b.classList.toggle('on',b.dataset.t===tab);b.setAttribute('aria-pressed',String(b.dataset.t===tab))});
  const root=$('#tablist');root.replaceChildren();
  const list=tab==='fav'?favs():tab==='recent'?store.get('recent',[]).map(q=>{
    if(typeof q!=='string')return q;
    const [artist,...track]=q.split(' — ');return {artist,track:track.join(' — ')}
  }):chart;
  if(!list.length)root.innerHTML=`<p class="empty">${tab==='fav'?'Натисни ♡ у плеєрі, щоб зберегти пісню тут.':'Тут з’являться пісні, які ти відкриєш.'}</p>`;
  list.slice(0,30).forEach((r,i)=>{
    const item=document.createElement('div');item.className='songrow';
    const art=r.cover&&/^https:\/\//.test(r.cover)?`<img src="${esc(r.cover)}" alt="" loading="${i<6?'eager':'lazy'}">`:'';
    item.innerHTML=`<button class="row"><span class="num">${String(i+1).padStart(2,'0')}</span><span class="art art${i%6}">${art}<i>${icon('play')}</i>${r.duration?'<span class="length">'+fmt(r.duration)+'</span>':''}</span>
      <span class="title"><b>${esc(r.track)}</b><small>${esc(r.artist)}</small></span></button>`;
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
  const list=d.data.filter(t=>t.artist?.name&&t.title).map(t=>({artist:t.artist.name,track:t.title_short||t.title,cover:t.album?.cover_medium,duration:t.duration}));
  if(list.length){
    const seasonal=list.find(x=>textKey(x.artist)==='wham'&&textKey(x.track)==='lastchristmas');
    chart=seasonal?[seasonal,...list.filter(x=>x!==seasonal)]:list;
    if(tab==='top')refreshChips();
  }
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
function openById(id,cover){return fetchTrack(async()=>{
  const x=await getJSON(LRC+'/get/'+encodeURIComponent(id));
  return {...x,versions:[x,...(await searchSongs(x.artistName+' — '+x.trackName).catch(()=>[])).flatMap(r=>r.versions||[]).filter(r=>r.id!==x.id&&sameRecording(r,x))]};
},cover)}
function playRec(r){return fetchTrack(async()=>{
  const list=await searchSongs(r.artist+' — '+r.track);
  const match=list.find(x=>sameRecording(x,{artistName:r.artist,trackName:r.track}));
  if(!match)return list.find(x=>textKey(basicTitle(x.trackName))===textKey(basicTitle(r.track))&&belongsTo(firstArtist(r.artist),x.artistName));
  if(r.duration&&match.versions.length>1){
    const closest=match.versions.filter(y=>y.syncedLyrics).sort((a,b)=>Math.abs(a.duration-r.duration)-Math.abs(b.duration-r.duration))[0];
    if(closest)return {...closest,versions:match.versions};
  }
  return match;
},r.cover)}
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
const webPage=/^https?:$/.test(location.protocol);
const validVideoId=id=>typeof id==='string'&&/^[\w-]{11}$/.test(id);
function knownClip(s){
  return textKey(s.artist)==='wham'&&textKey(basicTitle(s.title))==='lastchristmas'&&!edition(s.title)?'E8gmARGvPlI':'';
}
function prepared(x,cover){
  const duration=Number(x.duration)||180,versions=timeOptions(x);
  let lines=usable(parseLRC(x.syncedLyrics||''));
  const approx=!lines.length;
  if(approx)lines=usable(plainLines(x.plainLyrics||'',duration));
  if(!lines.length)return;
  const s={id:'lrc'+x.id,lyrDur:duration,title:x.trackName,artist:x.artistName,lines,approx,versions,
    langs:[['uk','UA']],meta:{id:x.id,track:x.trackName,artist:x.artistName},cover:cover||''};
  chooseTiming(s,duration);
  return s;
}
async function playTrack(x,cover){
  const s=prepared(x,cover);
  if(!s)return toast('Немає тексту для цього запису. Вибери іншу версію.');
  if(!webPage)return textOnly(s,'Щоб відкрити відео, перейди на сайт Singlish.');
  const saved=store.get('video:'+s.id,''),official=knownClip(s);
  const fast=sortVideos(s,[{id:saved,saved:true},{id:official,official:true}]);
  const pending=findVideos(s).catch(()=>[]);
  if(fast.length)return playVideo(s,fast,pending);
  const id=busy('Шукаю запис…');
  const list=await pending;
  if(request!==id)return;
  show($('#loading'),false);
  if(!list.length)return textOnly(s,'Запис не знайдено. Можна розбирати текст і слухати вимову.');
  playVideo(s,list);
}
function messageFor(code){
  return ({
    2:'Цей запис недоступний.',5:'Браузер не зміг відтворити відео.',
    100:'Відео видалене або приватне.',101:'Власник обмежив показ відео.',150:'Власник обмежив показ відео.',
    153:'YouTube не отримав адресу сайту. Перевір налаштування приватності.',
    timeout:'Плеєр не відповів вчасно.',offline:'Немає зв’язку з YouTube.'
  })[code]||'Цей запис недоступний у плеєрі.';
}
function textOnly(s,message){
  const p={readOnly:true,playing:false,duration:s.lyrDur,time:()=>0,pause(){},play(){},seek(){},destroy(){}};
  start({...s,readOnly:true},p,false);
  showMode('study');
  const bar=$('#videoNotice');bar.replaceChildren();
  const label=document.createElement('span');label.textContent=message;
  const retry=document.createElement('button');retry.textContent='Спробувати ще';
  retry.onclick=async()=>{
    retry.disabled=true;retry.textContent='Пошук…';
    const videos=sortVideos(s,[...await findVideos(s).catch(()=>[]),{id:knownClip(s),official:true}]);
    if(player!==p)return;
    retry.disabled=false;retry.textContent='Спробувати ще';
    if(!videos.length)return toast('Інших доступних записів не знайдено.');
    playVideo({...s,readOnly:false},videos);
  };
  bar.append(label,retry);show(bar);
  if(!webPage){const link=document.createElement('a');link.href='https://mariysya.github.io/singlish/';link.textContent='Відкрити Singlish';bar.replaceChildren(label,link)}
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
  constructor(list,duration,pending){
    this.yt=true;this.list=list;this.fallback=duration;this.k=0;
    this.pending=pending?.then(extra=>{
      for(const v of extra)if(!this.list.some(a=>a.id===v.id))this.list.push(v);
      this.pending=null;if(player===this)this.buttons();
    });
  }
  buttons(){
    const canSwitch=this.k+1<this.list.length;
    $('#nextVersion').disabled=!!this.switching;
    show($('#nextVersion'),canSwitch);
    show($('#replaceMedia').closest('.mrow'),canSwitch);
  }
  async init(){
    await loadYT();if(player!==this)return;
    const mount=document.createElement('div');mount.id='yt';$('#ytwrap').replaceChildren(mount);
    await new Promise((res,rej)=>{
      this.cancelInit=()=>{clearTimeout(this.timer);rej(Error('closed'))};
      this.timer=setTimeout(()=>rej(Error('timeout')),12000);
      this.p=new YT.Player('yt',{videoId:this.list[0].id,width:480,height:270,playerVars:{playsinline:1,rel:0,controls:1,origin:location.origin},events:{
        onReady:()=>{if(player!==this||this.failed)return;clearTimeout(this.timer);this.ready=true;res()},
        onStateChange:e=>{
          if(player!==this||this.failed||!this.ready)return;
          if(e.data===1){
            this.switching=false;this.buttons();this.raw=null;this.hasPlayed=true;
            reconcileDuration(this);store.set('video:'+song.id,this.list[this.k].id);
            setRate(rate);setStatus('');
          }
          if(e.data===0)onEnd();
          setPlayIcon();
        },
        onPlaybackRateChange:e=>{if(player===this&&Number(e.data)>0){rate=+e.data;$('#speed').value=String(rate).replace(/^0\./,'.');this.raw=null}},
        onAutoplayBlocked:()=>{if(player===this&&!this.failed)setStatus('Натисни ▶, щоб запустити запис.')},
        onError:e=>{if(player!==this||this.failed)return;clearTimeout(this.timer);if(!this.ready)rej(Error(String(e.data)));else this.next(+e.data)}
      }});
    });
  }
  async next(code=0){
    if(this.switching||player!==this||this.failed)return;
    if(code===153)return mediaError(this,code);
    this.switching=true;this.buttons();setStatus('Шукаю іншу версію…');
    if(code)store.set('video:'+song.id,null);
    if(this.k+1>=this.list.length&&this.pending)await this.pending;
    if(player!==this||this.failed)return;
    this.switching=false;
    if(this.k+1>=this.list.length){
      this.buttons();if(code)return mediaError(this,code);
      setStatus('');return toast('Інших записів поки немає.');
    }
    if(game)quitGame(true);stopLineTimer();endBrowse();
    this.k++;this.matched=null;this.hasPlayed=false;this.raw=null;
    this.buttons();cur=-2;sync=initialShift(song,this);updateSync();
    setStatus('Завантажую іншу версію…');
    this.p.loadVideoById(this.list[this.k].id);
  }
  get duration(){return (this.ready&&this.p.getDuration())||this.fallback}
  get playing(){return this.ready&&this.p.getPlayerState()===1}
  time(){
    if(!this.ready)return 0;
    const raw=this.p.getCurrentTime()||0,now=performance.now();
    if(!this.playing){this.raw=null;return raw}
    if(this.raw!==raw){this.raw=raw;this.at=now}
    return raw+Math.min(.28,(now-this.at)/1000)*rate;
  }
  play(){if(this.ready)this.p.playVideo();else toast('Відео ще завантажується')}
  pause(){if(this.ready)this.p.pauseVideo()}
  seek(t){if(this.ready){this.raw=null;this.p.seekTo(t,true)}}
  destroy(){this.ready=false;this.cancelInit?.();this.p?.destroy?.();this.p=null;$('#ytwrap').replaceChildren()}
}
function mediaError(p,code){
  if(player!==p)return;
  p.failed=true;
  if([2,100,101,150].includes(+code))store.set('video:'+song.id,null);
  textOnly(song,messageFor(code));
}
async function playVideo(s,ids,pending){
  chooseTiming(s,ids[0].len||s.lyrDur);
  const p=new Video(ids,s.lyrDur,pending);start(s,p,false);setStatus('Завантажую запис…');p.buttons();
  try{
    await p.init();if(player!==p||p.failed)return;
    $('#dur').textContent=fmt(p.duration);setStatus('');
    p.buttons();setRate(rate);
    if(document.visibilityState==='visible')p.play();
  }catch(error){if(player===p)mediaError(p,error.message)}
}
$('#replaceMedia').onclick=$('#nextVersion').onclick=()=>{
  show($('#more'),false);
  if(player?.ready)player.next();else toast('Запис ще завантажується.');
};
$('#fixSync').onclick=()=>{closeBubble();show($('#more'));show($('#linePicker'),false);$('#alignNow').click();$('#pickLine').focus()};
function start(s,p,play){
  if(!song)lastScroll=scrollY;
  lang=store.get('lang','uk');
  openSong(s,p);if(s.approx)showMode("study");remember(s);
  annotate(s);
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
  if(playing&&player.yt&&player.hasPlayed&&!player.matched)reconcileDuration(player);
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
  $('#player').classList.toggle('reading',!!p.readOnly);
  $('#player').classList.toggle('noTimes',!!s.approx);
  $('#player').classList.toggle('hasVideo',!!p.yt);
  $('#player').classList.toggle('demoMode',s.id==='demo');
  show($('#albumArt'),!p.yt);show($('#quickSync'),!!p.yt);
  show($('#fixSync'),!s.approx);
  show($('#replaceMedia').closest('.mrow'),!!p.yt);
  show($('#recBtn').closest('.mrow'),!!s.meta);
  show($('#langs').closest('.mrow'),!!s.langs.length);
  setRate(1);updateSync();updateLoop();$('#recBtn').classList.remove('on');
  if(p.a){
    p.a.onended=()=>{if(player===p)onEnd()};
    p.a.onplay=p.a.onpause=()=>{if(player===p)setPlayIcon()};
    p.a.onerror=()=>{if(player===p)setStatus('Не вдалося запустити демо. Спробуй оновити сторінку.')};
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
$('#back').onclick=()=>{++request;teardown();show($('#player'),false);show($('#home'));scrollTo(0,lastScroll)};
$('#moreBtn').onclick=()=>{closeBubble();show($('#more'),!visible($('#more')))};
$('#moreClose').onclick=()=>show($('#more'),false);
document.addEventListener('click',e=>{if(!e.target.closest('#more,#moreBtn,#fixSync'))show($('#more'),false)});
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
  if(Math.abs(shift)>120)return toast('Зсув понад дві хвилини. Перевір версію пісні.');
  stopLineTimer();sync=shift;rememberShift();cur=-2;
  updateSync();show($('#linePicker'),false);show($('#more'),false);
  toast('Рядок синхронізовано');
};
function togglePlay(){
  if(!player||player.readOnly||game?.waiting||game?.done||visible($('#gstart')))return;
  if(player.playing)player.pause();else{
    if(player.time()>=player.duration-.05)player.seek(0);
    player.play();
  }
  setPlayIcon();
}
$('#playbtn').onclick=togglePlay;
function seekTo(t){
  if(!player||player.readOnly||game?.waiting)return;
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
    stopLineTimer();sync=delta?clamp(Math.round((sync+delta)*100)/100,-120,120):0;rememberShift();cur=-2;
  }
  describeTiming();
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
  if(!player||player.readOnly||e.defaultPrevented||e.ctrlKey||e.altKey||e.metaKey||e.target.closest('textarea,input,select,[contenteditable]')||visible($('#gstart'))||visible($('#gres')))return;
  if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();togglePlay()}
  if(!game&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();const dir=e.key==='ArrowLeft'?-1:1;
    if(e.shiftKey)jumpLine(nowLine()+dir,player.playing);else seekTo(player.time()+5*dir);
  }
});
