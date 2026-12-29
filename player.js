/* ================= karaoke engine ================= */
let song=null,player=null,cur=-2,sync=0,lang=store.get('lang','uk'),fsScale=store.get('fs',1),lastBeat=-1;
const lyr=$('#lyrics'),stage=$('#stage');

function openSong(s,p){
  teardown();$('#more').classList.add('hidden');showMode('sing');
  browsing=false;stage.classList.remove('browsing');$('#backNow').classList.add('hidden');$('#recs').classList.add('hidden');
  song=s;player=p;cur=-2;sync=Number(store.get("sync:"+s.id,0))||0;lastBeat=-1;
  $('#ptitle').textContent=s.title;
  $('#partist').textContent=s.artist;
  const L=$('#langs');L.innerHTML='';
  const opts=[...s.langs,['off','без перекладу']];
  if(lang!=='off'&&!s.langs.find(x=>x[0]===lang))lang=s.langs.length?s.langs[0][0]:'off';
  opts.forEach(([k,lab])=>{const b=document.createElement('button');b.textContent=lab;b.dataset.k=k;b.onclick=()=>setLang(k);L.appendChild(b)});
  lyr.innerHTML='<li class="intro" id="introDots">• • •</li>'+s.lines.map((l,i)=>{
    const words=l.en.split(/\s+/),syl=w=>Math.max(1,(w.toLowerCase().replace(/e\b/,'').match(/[aeiouy]+/g)||[]).length)+.35;
    const total=words.reduce((s,w)=>s+syl(w),0);let acc=0;l.syl=total;
    const ws=words.map((w,k)=>{const a=acc/total;acc+=syl(w);const b=acc/total;const wt=l.words&&l.words[k]?` data-t="${l.words[k].t}"`:'';
      return `<span class="w" data-a="${a.toFixed(4)}" data-b="${b.toFixed(4)}"${wt}>${esc(w)}</span>`}).join('');
    return `<li class="line" data-i="${i}"><div class="en">${ws}</div><div class="tr"></div></li>`}).join('');
  $('#home').classList.add('hidden');$('#player').classList.remove('hidden');window.scrollTo(0,0);

  setLang(lang);applyFs();
  $('#dur').textContent=fmt(player.duration);
  preparePlayer(s,p);
  $('#ytwrap').classList.toggle('hidden',!player.yt);$('#ytwrap').classList.remove('mini');$('#vidBtn').classList.remove('on');$('#vidBtn').classList.toggle('hidden',!player.yt);
  $('#favBtn').classList.toggle('hidden',!s.meta);refreshFav();setStatus(s.approx?'Приблизний час рядків · зсув можна змінити в налаштуваннях':'');
  requestAnimationFrame(()=>center(-1,true));
  setPlayIcon();loop();
}
function setLang(k){lang=k;if(song.langs.length)store.set('lang',k);document.body.classList.toggle('notr',k==='off');
  document.querySelectorAll('#langs button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));
  if(k!=='off')lyr.querySelectorAll('.line').forEach(li=>{li.querySelector('.tr').textContent=(song.lines[+li.dataset.i].tr||{})[k]||''});
  requestAnimationFrame(()=>center(cur,true))}
function applyFs(){const base=document.body.classList.contains('focus')?'clamp(32px,8.4vw,68px)':'clamp(26px,6.6vw,52px)';
  document.documentElement.style.setProperty('--fs',`calc(${base} * ${fsScale})`);requestAnimationFrame(()=>center(cur,true))}
let curY=0,browsing=false,browseT=null;
function setY(y,instant){curY=y;if(instant){lyr.style.transition='none';lyr.style.transform=`translateY(${y}px)`;lyr.offsetHeight;lyr.style.transition=''}else lyr.style.transform=`translateY(${y}px)`}
function center(i,instant){
  if(browsing)return;
  const el=i<0?$('#introDots'):lyr.children[i+1];if(!el)return;
  const y=stage.clientHeight*.4-(el.offsetTop+el.offsetHeight/2);curY=y;
  if(instant){lyr.style.transition='none';lyr.style.transform=`translateY(${y}px)`;lyr.offsetHeight;lyr.style.transition=''}
  else lyr.style.transform=`translateY(${y}px)`}
function setActive(i,previous){
  const low=previous===-2?0:Math.max(0,Math.min(i,previous));
  const high=previous===-2?song.lines.length-1:Math.min(song.lines.length-1,Math.max(previous,i)+1);
  for(let k=low;k<=high;k++){
    const li=lyr.children[k+1];
    li.classList.toggle('active',k===i);li.classList.toggle('past',k<i);li.classList.toggle('near',k===i+1);
    if(k===previous||previous===-2)li.querySelectorAll('.w').forEach(w=>{w.style.removeProperty('--w');w._done=false});
  }
  center(i);
}
let raf,seeking=false;
function loop(){
  cancelAnimationFrame(raf);
  const step=()=>{
    if(!song)return;const raw=player.time(), t=raw-sync+.045,L=song.lines; if(!paintFrame(raw)) {raf=requestAnimationFrame(step);return}
    let i=-1;for(let lo=0,hi=L.length;lo<hi;){const mid=(hi+lo)>>1;if(t>=L[mid].t){i=mid;lo=mid+1}else hi=mid}
    if(game&&(game.waiting||game.replay)&&game.active)i=Math.max(i,game.active.li); // paused before a gap line: show that line
    if(i!==cur){const old=cur;cur=i;setActive(i,old)}
    if(i>=0){
      const start=L[i].t,next=i+1<L.length?L[i+1].t:start+5;
      const gap=next-start,len=Math.max(.6,Math.min(gap*.94,.35+(L[i].syl||4)*.27));
      const p=Math.max(0,Math.min(1,(t-start)/len)),ws=lyr.children[i+1].querySelectorAll('.w');
      ws.forEach((w,k)=>{let v;
        if(w.dataset.t){const wt=+w.dataset.t,nt=ws[k+1]&&ws[k+1].dataset.t?+ws[k+1].dataset.t:Math.min(next,wt+.6);v=(t-wt)/Math.max(.08,nt-wt)}
        else{const a=+w.dataset.a,b=+w.dataset.b;v=(p-a)/(b-a||1)}
        const val=clamp(v,0,1).toFixed(3);if(val!==w._done){w._done=val;w.style.setProperty('--w',val)}});
    }
    if(game&&!game.done)gameTick(t,i);
    if(mode==='study'&&i!==studyCur){studyCur=i;document.querySelectorAll('.sl').forEach((e,k)=>e.classList.toggle('playing',k===i))}
    raf=requestAnimationFrame(step)};step();
}
$('#bigger').onclick=()=>{fsScale=Math.min(1.6,+(fsScale+.1).toFixed(2));store.set('fs',fsScale);applyFs()};
$('#smaller').onclick=()=>{fsScale=Math.max(.7,+(fsScale-.1).toFixed(2));store.set('fs',fsScale);applyFs()};


addEventListener('resize',()=>{if(song)center(cur,true)});
/* Apple-Music-style browsing: scroll the lyrics freely, tap a line to jump there */
function startBrowse(){if(!browsing){browsing=true;stage.classList.add('browsing');$('#backNow').classList.remove('hidden')}
  clearTimeout(browseT);browseT=setTimeout(endBrowse,6000)}
function endBrowse(){clearTimeout(browseT);if(!browsing)return;browsing=false;stage.classList.remove('browsing');$('#backNow').classList.add('hidden');center(cur)}
function lyrScroll(dy){startBrowse();const top=stage.clientHeight*.4,bottom=top-lyr.scrollHeight+60;setY(Math.max(bottom,Math.min(top,curY-dy)),true)}
stage.addEventListener('wheel',e=>{if(!song)return;e.preventDefault();lyrScroll(e.deltaY)},{passive:false});
let drag=null;
stage.addEventListener('pointerdown',e=>{drag={y:e.clientY,moved:false,id:e.pointerId}});
stage.addEventListener('pointermove',e=>{if(!drag)return;const dy=drag.y-e.clientY;if(!drag.moved&&Math.abs(dy)<8)return;drag.moved=true;drag.y=e.clientY;lyrScroll(dy)});
addEventListener('pointerup',()=>{if(drag&&drag.moved)stage._skipClick=true;drag=null});
$('#backNow').onclick=endBrowse;
stage.addEventListener('click',e=>{
  if(stage._skipClick){stage._skipClick=false;return}
  if(!song)return;const li=e.target.closest('.line');
  if(!li||game){togglePlay();return}
  jumpLine(+li.dataset.i);endBrowse();setTimeout(setPlayIcon,300);
});
let loopLine=null,studyCur=-2,studyOpen=-1,rate=1;
function say(text){
  try{
    speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.9;
    const voice=speechSynthesis.getVoices().find(v=>v.localService&&/^en[-_]/i.test(v.lang));
    if(voice)u.voice=voice;
    else if(song?.local&&!song.online)return toast('На пристрої немає локального англійського голосу');
    u.onerror=e=>{if(!['interrupted','canceled'].includes(e.error))toast('Озвучка недоступна в цьому браузері')};
    speechSynthesis.speak(u);
  }catch{toast('Озвучка недоступна в цьому браузері')}
}
function renderStudy(){
  const S=$('#study');studyCur=-2;
  S.innerHTML='<div class="shint">Тапни рядок — побачиш фрази, слова й зможеш прослухати його окремо</div>'+song.lines.map((l,i)=>{
    const hits=findPhrases(l.en);
    return `<div class="sl${i===studyOpen?' open':''}" data-i="${i}"><div class="en" role="button" tabindex="0">${markPhrases(l.en,hits)}</div><div class="uk">${esc((l.tr||{}).uk||'')}</div><div class="more"></div></div>`}).join('');
  if(studyOpen>=0)fillMore(studyOpen);
}
function fillMore(i){
  const card=$('#study').querySelector(`.sl[data-i="${i}"]`);if(!card)return;const l=song.lines[i],hits=findPhrases(l.en),M=card.querySelector('.more');
  const words=[...new Set(l.en.split(/\s+/).map(w=>w.replace(/[^A-Za-z'’-]/g,'')).filter(w=>w.length>1&&!FILLER.test(norm(w))))];
  M.innerHTML=`<div class="tools2"><button data-a="play">▶ Слухати</button><button data-a="loop" class="${loopLine===i?'on':''}">Повтор</button><button data-a="slow" class="${rate===.75?'on':''}">0.75×</button><button data-a="say">Вимова</button><button data-a="explain">✦ Пояснити</button><button data-a="line">＋ У словник</button></div>`+
    (hits.length?`<div class="wlab">ФРАЗИ</div>`+hits.map((h,k)=>`<div class="ph"><div><b>${esc(h.p)}</b><small>${esc(h.m)}</small></div><button class="addb" data-k="${k}">＋ у словник</button></div>`).join(''):'')+
    `<div class="wlab">СЛОВА · тапни, щоб перекласти</div><div class="wchips">${words.map(w=>`<button data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div><div class="wbox"></div>`;
  M.querySelectorAll('.tools2 button').forEach(b=>b.onclick=e=>{e.stopPropagation();const a=b.dataset.a;
    if(a==='explain')coachLine(i);if(a==='play')playLine(i,false);
    if(a==='loop'){if(loopLine===i){loopLine=null;b.classList.remove('on');player.pause();stopLineTimer();setPlayIcon()}else{playLine(i,true);b.classList.add('on')}}
    if(a==='slow'){setRate(rate===.75?1:.75);b.classList.toggle('on',rate<1);toast(rate<1?'🐢 Повільно: 0.75×':'Звичайна швидкість')}
    if(a==='say')say(l.en);
    if(a==='line'){addToDict({phrase:l.en,mean:(l.tr||{}).uk||'',line:l.en,tr:(l.tr||{}).uk||''}).then(ok=>{if(ok)b.textContent='✓ збережено'})}});
  M.querySelectorAll('.ph .addb').forEach(b=>b.onclick=e=>{e.stopPropagation();const h=hits[+b.dataset.k];addToDict({phrase:h.p,mean:h.m,line:l.en,tr:(l.tr||{}).uk||''}).then(ok=>{if(ok){b.textContent='✓ є';b.classList.add('done')}})});
  M.querySelectorAll('.wchips button').forEach(b=>b.onclick=async e=>{e.stopPropagation();M.querySelectorAll('.wchips button').forEach(x=>x.classList.toggle('sel',x===b));
    const w=b.dataset.w,box=M.querySelector('.wbox');box.innerHTML=`<div class="ph"><div><b>${esc(w)}</b><small>перекладаю…</small></div></div>`;
    const t=await wordTr(w);if(!b.classList.contains("sel"))return;box.innerHTML=`<div class="ph"><div><b>${esc(w)} <button class="say" title="вимова">🔊</button></b><small>${esc(t||'не знайшов переклад')}</small></div><button class="addb">＋ у словник</button></div>`;
    box.querySelector('.say').onclick=ev=>{ev.stopPropagation();say(w)};
    box.querySelector('.addb').onclick=ev=>{ev.stopPropagation();addToDict({phrase:w.toLowerCase(),mean:t,line:l.en,tr:(l.tr||{}).uk||''}).then(ok=>{if(ok){ev.target.textContent='✓ є';ev.target.classList.add('done')}})}});
}
$('#study').addEventListener('click',e=>{const c=e.target.closest('.sl');if(!c||e.target.closest('.more'))return;const i=+c.dataset.i;
  const was=c.classList.contains('open');document.querySelectorAll('.sl.open').forEach(x=>x.classList.remove('open'));
  if(was){studyOpen=-1;return}studyOpen=i;c.classList.add('open');fillMore(i)});

/* ================= 🧩 game: fill in the missing word ================= */
const STOP=new Set('the a an and or but so if of to in on at by for with from up as is am are was were be been it its it\'s i i\'m im me my you you\'re your we our they them their he she his her him this that these those there here what who how why when where not no yes oh ooh ah yeah hey la na do does did don\'t can can\'t will would just like got get all one too'.split(' '));
const BANK=['love','heart','night','light','dance','never','always','feel','know','tonight','baby','world','dream','fire','time','away','again','alone','forever','money','stay','home','better','believe','crazy','hold','body','touch','eyes','mind','free','young','wild','gold','rain','sky','fall','run','ride','high','ready','real','right','slow','words','music','sing','shine'];
let game=null;
const FILLER=/^(m+|h?m+|u+h+|o+h+|a+h+|o+o+h*|n+a+|l+a+|d+a+|y+e+a+h+|wo+a+h*|whoa+|he+y+|ba+|ye+|i+|e+h*)$|(.)\2\2/;
const norm=w=>w.toLowerCase().replace(/[’‘`]/g,"'").replace(/[^a-z0-9']/g,'').replace(/^'+|'+$/g,'');
function setMode(m){document.querySelectorAll('#modes button').forEach(b=>b.classList.toggle('on',b.dataset.m===m))}
let mode='sing';
function showMode(m){mode=m;setMode(m);const st=m==='study';$('#study').classList.toggle('hidden',!st);stage.classList.toggle('hidden',st);if(st){endBrowse();renderStudy();focusStudy()}else{stopLineTimer();loopLine=null}
  if(!st)requestAnimationFrame(()=>center(cur,true))}
document.querySelectorAll('#modes button').forEach(b=>b.onclick=()=>{
  const m=b.dataset.m;if(m===mode&&m!=='game')return;
  closeBubble();if(m==='game'){if(player.yt&&!player.ready)return toast('Дочекайся завантаження відео');if(!game){setRate(1);showMode('sing');setMode('game');player.pause();setPlayIcon();$('#gstart').classList.remove('hidden')}return}
  if(game)quitGame(true);showMode(m)});
$('#gCancel').onclick=()=>{$('#gstart').classList.add('hidden');setMode(mode)};
document.querySelectorAll('#gstart .lv button').forEach(b=>b.onclick=()=>startGame(b.dataset.l));
$('#gExit').onclick=()=>quitGame();

function pickGaps(level){
  const L=song.lines,pool=new Map(),gaps=[];
  L.forEach(l=>l.en.split(/\s+/).forEach(w=>{const n=norm(w);if(n.length>=3&&!STOP.has(n)&&!FILLER.test(n))pool.set(n,(pool.get(n)||0)+1)}));
  const rnd=rng(String(song.id).split('').reduce((a,c)=>a+c.charCodeAt(0),0)+level.length);
  L.forEach((l,li)=>{
    const ws=l.en.split(/\s+/),cand=ws.map((w,wi)=>({w,wi,n:norm(w)})).filter(c=>c.n.length>=3&&!STOP.has(c.n)&&!/\d/.test(c.n)&&!FILLER.test(c.n));
    if(!cand.length)return;
    if(level==='easy'&&rnd()<.3)return;               // some lines stay open to breathe
    cand.sort((a,b)=>b.n.length-a.n.length+(rnd()-.5)*3);
    const k=level==='mid'?Math.min(2,cand.length):1;
    cand.slice(0,k).sort((a,b)=>a.wi-b.wi).forEach(c=>gaps.push({li,wi:c.wi,word:c.n,shown:c.w.replace(/[^A-Za-z0-9'’]/g,''),state:'wait'}));
  });
  const all=[...pool.keys()];
  gaps.forEach(g=>{if(level==='pro')return;
    const n=level==='easy'?2:3,near=all.filter(x=>x!==g.word&&Math.abs(x.length-g.word.length)<=2),far=all.filter(x=>x!==g.word);
    const opts=new Set();const take=a=>{while(a.length&&opts.size<n){const x=a.splice(Math.floor(rnd()*a.length),1)[0];if(x!==g.word)opts.add(x)}};
    take([...near]);take([...far]);take(BANK.filter(x=>x!==g.word));
    g.opts=[...opts,g.word].sort(()=>rnd()-.5)});
  return gaps;
}
function startGame(level){
  stopLineTimer();
  $('#gstart').classList.add('hidden');
  game={level,gaps:pickGaps(level),score:0,combo:0,best:0,active:null,waiting:false};
  if(!game.gaps.length){toast('У цій пісні нема що загадати 😿');game=null;setMode('sing');return}
  document.body.classList.add('gaming','lv-'+level);$('#repeat').disabled=true;
  game.gaps.forEach((g,gi)=>{const sp=lyr.children[g.li+1].querySelectorAll('.w')[g.wi];g.el=sp;g.orig=sp.textContent;sp.classList.add('gap');sp.dataset.g=gi});
  $('#hud').classList.remove('hidden');updHud();setMode('game');endBrowse();
  player.seek(0);cur=-2;player.play();setTimeout(setPlayIcon,300);
}
function updHud(bump){$('#hScore').textContent=game.score;$('#hCombo').textContent=game.combo>1?'×'+Math.min(game.combo,5)+' комбо':'';if(bump){const h=$('#hScore');h.classList.remove('bump');void h.offsetWidth;h.classList.add('bump')}}
const synced=()=>song.lyrDur&&player.duration&&Math.abs(player.duration-song.lyrDur)<=2.5;
function gapStop(g){const L=song.lines,l=L[g.li],end=g.li+1<L.length?L[g.li+1].t:l.t+5;
  if(synced()&&l.words&&l.words[g.wi])return {t:l.words[g.wi].t-.22,mode:'word',from:l.t-.6,to:l.words[g.wi].t-.22};
  return {t:Math.max(0,l.t-.35),mode:'line',from:Math.max(0,l.t-.35),to:Math.min(end-.4,l.t+12)}}
function gameTick(t,i){
  const L=song.lines;
  if(game.replay){if(t>=game.replay.until||!player.playing&&game.replay.started){player.pause();setPlayIcon();game.replay=null}else if(player.playing)game.replay.started=1;game.lastT=t;return}
  const jumped=game.lastT!=null&&t-game.lastT>1.5;game.lastT=t;
  if(jumped&&!game.waiting)game.gaps.forEach(g=>{if(g.state==='wait'&&gapStop(g).t<t-.6)resolve(g,'miss')});
  const g=game.gaps.find(x=>x.state==='wait');
  if(g&&game.pending&&performance.now()<game.pending.until&&g.li!==game.pending.li)return;
  if(g&&!game.waiting&&t>=gapStop(g).t){game.waiting=true;game.stopAt=gapStop(g);player.pause();setPlayIcon();showQ(g,true);return}
  if(g&&!game.waiting&&t>=L[g.li].t-1.4&&game.active!==g)showQ(g);
}
function gameReplay(g){const st=game.stopAt||gapStop(g);game.replay={until:st.to};player.seek(Math.max(0,st.from+sync));player.play();setTimeout(setPlayIcon,300)}
function showQ(g,waiting){
  game.active=g;game.gaps.forEach(x=>x.el.classList.toggle('now',x===g));
  const bar=$('#gamebar');bar.classList.remove('hidden','shake');
  const lm=game.stopAt&&game.stopAt.mode==='line';
  const hint=(waiting?(lm?'⏸ вгадай слово в цьому рядку':'⏸ яке слово зараз прозвучить?'):'яке слово тут співають?')+(waiting?` <button class="rep" type="button">${lm?'▶ послухати рядок':'↺ ще раз'}</button>`:'');
  if(game.level==='pro'){bar.innerHTML=`<div class="q">${hint}</div><form id="gForm"><input id="gIn" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="надрукуй слово"><button>✓</button></form>`;
    $('#gForm').onsubmit=e=>{e.preventDefault();const v=norm($('#gIn').value);if(!v)return;answer(g,v)};
    if(!matchMedia('(pointer:coarse)').matches)setTimeout(()=>$('#gIn')&&$('#gIn').focus(),50);return}
  bar.innerHTML=`<div class="q">${hint}</div><div class="opts">${g.opts.map(o=>`<button data-o="${o}">${o}</button>`).join('')}</div>`;
  bar.querySelectorAll('.opts button').forEach(b=>b.onclick=()=>answer(g,b.dataset.o,b));
}
document.addEventListener('click',e=>{const r=e.target.closest&&e.target.closest('#gamebar .rep');if(r&&game&&game.active&&game.waiting)gameReplay(game.active)});
function answer(g,v,btn){
  if(g.state!=='wait')return;
  const ok=v===g.word||v.replace(/'/g,'')===g.word.replace(/'/g,'');
  if(ok){resolve(g,'ok');if(btn)btn.classList.add('right')}
  else{const bar=$('#gamebar');bar.classList.remove('shake');void bar.offsetWidth;bar.classList.add('shake');if(btn)btn.classList.add('wrong');
    g.tries=(g.tries||0)+1;game.combo=0;updHud();
    if(game.level!=='easy'||g.tries>=2)resolve(g,'bad')}
}
function resolve(g,st){
  g.state=st;g.el.classList.remove('gap','now');g.el.classList.add(st);g.el.textContent=g.orig;
  if(st==='ok'){game.combo++;game.best=Math.max(game.best,game.combo);const pts=100*Math.min(game.combo,5);game.score+=pts;updHud(true);
    const r=g.el.getBoundingClientRect(),p=document.createElement('div');p.className='pts';p.textContent='+'+pts;p.style.left=r.left+'px';p.style.top=r.top-10+'px';document.body.appendChild(p);setTimeout(()=>p.remove(),1000)}
  else{game.combo=0;updHud()}
  if(game.active===g){game.active=null;setTimeout(()=>{if(game&&!game.active)$('#gamebar').classList.add('hidden')},st==='ok'?350:700)}
  if(game.waiting){const activeGame=game,st=game.stopAt;game.waiting=false;game.pending={li:g.li,until:performance.now()+1300};game.replay=null;game.stopAt=null;game.lastT=null;
    setTimeout(()=>{if(game===activeGame&&!game.done&&!game.waiting){if(st&&st.mode==='line')player.seek(Math.max(0,st.from+sync));player.play();setTimeout(setPlayIcon,300)}},st&&st.mode==='line'?900:500)}
  const active=game;if(game.gaps.every(x=>x.state!=='wait'))setTimeout(()=>{if(game===active)endGame()},1800);
}
function endGame(){
  if(!game||game.done)return;game.done=true;game.gaps.forEach(g=>{if(g.state==='wait')resolve(g,'miss')});game.done=true;player.pause();setPlayIcon();
  const total=game.gaps.length,ok=game.gaps.filter(g=>g.state==='ok').length,acc=Math.round(ok/total*100),stars=acc>=90?3:acc>=70?2:acc>=40?1:0;
  const key='best:'+song.id+':'+game.level,prev=store.get(key,0),rec=game.score>prev;if(rec)store.set(key,game.score);
  const wrong=game.gaps.filter(g=>g.state!=='ok');
  const R=$('#gres');R.classList.remove('hidden');$('#gamebar').classList.add('hidden');
  R.innerHTML=`<div class="gcard"><b class="gt">${stars===3?'🔥 НЕЙМОВІРНО!':stars===2?'✨ КРУТО!':stars===1?'👍 НЕПОГАНО!':'💪 СПРОБУЙ ЩЕ!'}</b>
    <div class="stars">${[0,1,2].map(i=>`<i class="${i<stars?'on':''}" style="animation-delay:${.2+i*.2}s">★</i>`).join('')}</div>
    <div class="gstat"><div><b>${game.score}</b><small>${rec?'🏆 рекорд!':'очки'}</small></div><div><b>${acc}%</b><small>влучань</small></div><div><b>×${game.best}</b><small>найкраще комбо</small></div></div>
    ${wrong.length?`<p style="margin-bottom:8px"><b>Варто запам’ятати:</b></p><div class="miss-list">${wrong.map((g,i)=>`<div><b>${esc(g.shown||g.word)}</b><small>${esc(song.lines[g.li].en)}</small><button data-i="${i}">＋ у словник</button></div>`).join('')}</div>`:'<p>Жодної помилки! 🎉</p>'}
    <div class="gbtns"><button id="gAgain">↻ ще раз</button><button class="alt" id="gDone">до співу</button></div></div>`;
  R.querySelectorAll('.miss-list button').forEach(b=>b.onclick=()=>{const g=wrong[+b.dataset.i];
    addToDict({phrase:(g.shown||g.word).toLowerCase(),line:song.lines[g.li].en,tr:(song.lines[g.li].tr||{}).uk||''});
    b.textContent='✓ збережено';b.disabled=true});
  const lvl=game.level;$('#gAgain').onclick=()=>{quitGame(true);startGame(lvl)};$('#gDone').onclick=()=>quitGame();
}
function quitGame(silent){
  if(!game)return;game.gaps.forEach(g=>{g.el.classList.remove('gap','now','ok','bad','miss');g.el.textContent=g.orig});
  game=null;$('#repeat').disabled=false;document.body.classList.remove('gaming','lv-easy','lv-mid','lv-pro');
  ['#hud','#gamebar','#gres','#gstart'].forEach(x=>$(x).classList.add('hidden'));setMode('sing');
}

