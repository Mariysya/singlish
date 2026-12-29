/* ================= online: lyrics (LRCLIB), video (YouTube), translation ================= */
function setStatus(t){$('#status').textContent=t||''}
async function getJSON(url,ms=9000){const c=new AbortController(),tm=setTimeout(()=>c.abort(),ms);
  try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error(r.status);return await r.json()}finally{clearTimeout(tm)}}
const LRC='https://lrclib.net/api';
async function searchSongs(q){
  const parts=q.split(/\s+[—–-]\s+/);let url=`${LRC}/search?q=${encodeURIComponent(q)}`;
  if(parts.length===2)url=`${LRC}/search?artist_name=${encodeURIComponent(parts[0])}&track_name=${encodeURIComponent(parts[1])}`;
  let r=await getJSON(url);if(parts.length===2&&!r.some(x=>x.syncedLyrics)) {
    const extra=await getJSON(LRC+'/search?q='+encodeURIComponent(parts.join(' ')),4000).catch(()=>[]);
    r=r.concat(extra);
  }
  return rankedSongs(r,parts).slice(0,14);
}
function renderResults(list){
  const R=$('#results');
  if(!list.length){R.innerHTML='<div class="msg">Нічого не знайшов  Спробуй інакше: «виконавець — назва»</div>';return}
  R.innerHTML='';list.forEach((x,i)=>{const b=document.createElement('button');b.className='res';b.style.setProperty('--rr',((i%2?1:-1)*(.6+i%3*.4))+'deg');b.style.setProperty('--d',(i*.06)+'s');
    b.innerHTML=`<span class="pl"><svg viewBox="0 0 20 20"><path d="M3 1l15 9-15 9z"/></svg></span><span style="flex:1;min-width:0"><b>${esc(x.trackName)}</b><small>${esc(x.artistName)} · ${fmt(x.duration)}</small></span>`+
      (x.syncedLyrics?'<span class="tagl">З таймкодами</span>':x.instrumental?'<span class="tagl no">без слів</span>':'<span class="tagl no">лише текст</span>');
    b.onclick=()=>playTrack(x);R.appendChild(b)});
}
/* search suggestions as you type */
let sgT=null,sgN=0,sgSel=-1;
const sgBox=$('#sugg'),sgIn=$('#search input');
function hideSugg(){++sgN;clearTimeout(sgT);sgBox.classList.add('hidden');sgSel=-1}
sgIn.addEventListener('input',()=>{++sgN;clearTimeout(sgT);const q=sgIn.value.trim();if(q.length<2){hideSugg();return}
  sgT=setTimeout(async()=>{const n=++sgN;
    try{const [ar,tr]=await Promise.all([jsonp(`${DZ}/search/artist?q=${encodeURIComponent(q)}&limit=2`),jsonp(`${DZ}/search?q=${encodeURIComponent(q)}&limit=6`)]);
      if(n!==sgN||document.activeElement!==sgIn)return;const items=[];
      (ar.data||[]).forEach(a=>items.push({kind:'artist',label:a.name,img:a.picture_small,go:()=>{sgIn.value=a.name;hideSugg();$('#search').requestSubmit()}}));
      (tr.data||[]).forEach(t=>items.push({kind:'track',label:t.title_short||t.title,sub:t.artist.name,img:t.album&&t.album.cover_small,go:()=>{hideSugg();sgIn.value=`${t.artist.name} — ${t.title_short||t.title}`;playRec({artist:t.artist.name,track:t.title_short||t.title,duration:t.duration,cover:t.album&&t.album.cover_medium})}}));
      if(!items.length){hideSugg();return}
      sgBox.innerHTML='';items.forEach((it,i)=>{const b=document.createElement('button');b.type='button';b.className='sg';
        b.innerHTML=(it.img?`<img class="${it.kind==='artist'?'art':''}" src="${esc(it.img)}" alt="">`:'')+`<span><b>${esc(it.label)}</b><small>${it.kind==='artist'?'виконавець':esc(it.sub)}</small></span>`;
        b.onmousedown=e=>e.preventDefault();b.onclick=it.go;sgBox.appendChild(b)});sgBox.classList.remove('hidden');sgSel=-1}catch(e){if(n===sgN)hideSugg()}},250)});
sgIn.addEventListener('keydown',e=>{const bs=[...sgBox.querySelectorAll('.sg')];if(sgBox.classList.contains('hidden')||!bs.length)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();sgSel=(sgSel+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs.forEach((b,i)=>b.classList.toggle('sel',i===sgSel))}
  else if(e.key==='Enter'&&sgSel>=0){e.preventDefault();bs[sgSel].click()}else if(e.key==='Escape')hideSugg()});
sgIn.addEventListener('blur',()=>setTimeout(hideSugg,150));
$('#search').onsubmit=async e=>{e.preventDefault();hideSugg();const q=$('#search input').value.trim();if(!q)return;const id=++searchId;
  $('#results').innerHTML='<div class="msg">шукаю…</div>';
  try{const r=await searchSongs(q);if(searchId!==id)return;renderResults(r)}catch(err){if(searchId!==id)return;$('#results').innerHTML='<div class="msg">Не вдалося зв’язатися з базою текстів. Перевір інтернет і спробуй ще.</div>'}};
const IDEAS=['Wham! — Last Christmas','Adele — Hello','Coldplay — Yellow','Harry Styles — As It Was','Ed Sheeran — Perfect','Sia — Chandelier','Billie Eilish — Birds of a Feather','Imagine Dragons — Believer','Arctic Monkeys — Do I Wanna Know?','Olivia Rodrigo — good 4 u','The Weeknd — Blinding Lights','Lana Del Rey — Summertime Sadness','Nirvana — Smells Like Teen Spirit','Dua Lipa — Levitating'];
/* recommendations: Deezer (JSONP) related artists + their top tracks */
let jsonpN=0;
function jsonp(url,ms=8000){return new Promise((res,rej)=>{const cb='dz'+(++jsonpN)+Date.now(),sc=document.createElement('script');
  const done=()=>{delete window[cb];sc.remove();clearTimeout(tm)},tm=setTimeout(()=>{done();rej(new Error('timeout'))},ms);
  window[cb]=d=>{done();res(d)};sc.onerror=()=>{done();rej(new Error('net'))};
  sc.src=url+(url.includes('?')?'&':'?')+'output=jsonp&callback='+cb;document.head.appendChild(sc)})}
const DZ='https://api.deezer.com';
const recCache={};
async function getRecs(m){
  if(recCache[m.id])return recCache[m.id];
  const out=[],seen=new Set([(m.artist+m.track).toLowerCase()]);
  const add=(t)=>{const k=(t.artist.name+t.title).toLowerCase();if(seen.has(k))return;seen.add(k);out.push({artist:t.artist.name,track:t.title_short||t.title,cover:t.album&&(t.album.cover_medium||t.album.cover)})};
  try{
    const a=(await jsonp(`${DZ}/search/artist?q=${encodeURIComponent(m.artist)}&limit=1`)).data[0];
    if(a){
      const own=(await jsonp(`${DZ}/artist/${a.id}/top?limit=4`)).data||[];own.slice(0,3).forEach(add);
      const rel=((await jsonp(`${DZ}/artist/${a.id}/related?limit=8`)).data||[]).slice(0,6);
      const tops=await Promise.all(rel.map(r=>jsonp(`${DZ}/artist/${r.id}/top?limit=2`).then(d=>d.data||[]).catch(()=>[])));
      const mixed=[];tops.forEach(t=>t.forEach(x=>mixed.push(x)));mixed.sort(()=>Math.random()-.5).forEach(add);
    }
  }catch(e){}
  if(!out.length){ // fallback: other songs by the same artist from LRCLIB
    try{(await getJSON(`${LRC}/search?artist_name=${encodeURIComponent(m.artist)}`)).filter(x=>x.syncedLyrics).forEach(x=>{const k=(x.artistName+x.trackName).toLowerCase();if(!seen.has(k)){seen.add(k);out.push({artist:x.artistName,track:x.trackName,cover:''})}})}catch(e){}
  }
  return recCache[m.id]=out.slice(0,12);
}
async function showRecs(){
  if(!song||!song.meta)return;const R=$('#recs'),row=$('#recRow');R.classList.remove('hidden');$('#recBtn').classList.add('on');
  row.innerHTML='<div class="rmsg">підбираю пісні…</div>';
  const active=song,list=await getRecs(song.meta);if(active!==song)return;
  if(!list.length){row.innerHTML='<div class="rmsg">Не вдалося знайти рекомендації </div>';return}
  row.innerHTML='';list.forEach((r,i)=>{const b=document.createElement('button');b.className='rec';b.style.setProperty('--rr',(i%2?1.5:-1.5)+'deg');
    b.innerHTML=(r.cover?`<img src="${esc(r.cover)}" alt="" loading="lazy">`:'<img src="st_cassette.webp" alt="" style="object-fit:contain">')+`<b>${esc(r.track)}</b><small>${esc(r.artist)}</small>`;
    b.onclick=()=>playRec(r);row.appendChild(b)});
}
$('#recBtn').onclick=()=>{$('#more').classList.add('hidden');if($('#recs').classList.contains('hidden'))showRecs();else{$('#recs').classList.add('hidden');$('#recBtn').classList.remove('on')}};
$('#recsClose').onclick=()=>{$('#recs').classList.add('hidden');$('#recBtn').classList.remove('on')};
/* favourites */
function favs(){return store.get('favs',[])}
function isFav(m){return m&&favs().some(f=>f.id===m.id)}
function refreshFav(){const on=song&&isFav(song.meta);$('#favBtn').classList.toggle('on',!!on);$('#favBtn').innerHTML=icon('heart');$('#favBtn').setAttribute('aria-pressed',String(!!on))}
$('#favBtn').onclick=()=>{if(!song||!song.meta)return;let f=favs();
  if(isFav(song.meta)){f=f.filter(x=>x.id!==song.meta.id);toast('Прибрано з обраного')}else{f.unshift({...song.meta,cover:song.cover||''});toast('♥ Додано в обране')}
  store.set('favs',f);refreshFav();refreshChips()};
/* --- translation into Ukrainian --- */
async function gtx(text,extra=''){const r=await getJSON(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=uk&dt=t${extra}&q=${encodeURIComponent(text)}`);return r}
const SLANG=[[/\bbab(y|e)\b/gi,'darling'],[/\bgonna\b/gi,'going to'],[/\bwanna\b/gi,'want to'],[/\bgotta\b/gi,'have to'],[/\bain'?t\b/gi,'is not'],
  [/\b['‘’]?cause\b/gi,'because'],[/\bcuz\b/gi,'because'],[/\btryna\b/gi,'trying to'],[/\blemme\b/gi,'let me'],[/\bgimme\b/gi,'give me'],[/\bkinda\b/gi,'kind of'],
  [/\bsorta\b/gi,'sort of'],[/\bdunno\b/gi,'do not know'],[/\boutta\b/gi,'out of'],[/['‘’]til\b/gi,'until'],[/\bc'?mon\b/gi,'come on'],[/\by'?all\b/gi,'you all'],
  [/\bya\b/gi,'you'],[/\bem\b/gi,'them'],[/\bin'(?=\s|$)/gi,'ing'],[/(\w)in'(?=\s|$)/gi,'$1ing'],[/\bthang\b/gi,'thing'],[/\bimma\b/gi,'I am going to'],[/\bwhatcha\b/gi,'what are you'],
  [/\boh+\b|\bwoah\b|\bwhoa\b|\byeah+\b|\bna(-na)+\b|\bla(-la)+\b|\bhey\b/gi,m=>m]];
function clean(l){let x=l;SLANG.forEach(([r,v])=>x=x.replace(r,v));return x.replace(/\(([^)]*)\)/g,'— $1')}
async function gtxVia(text){ // browser first, then our Cloudflare proxy (different network, cached)
  try{return await gtx(text)}catch(e){}
  return await getJSON(`${API}/tr?q=${encodeURIComponent(text)}`,9000)}
