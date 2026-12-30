'use strict';
// Match one recording at a time. Never re-time the whole song by stretching it to a video.
const textKey = value => String(value || '').normalize('NFKD').toLowerCase().replace(/[^\p{L}\d]/gu,'');
const firstArtist = value => String(value||'').split(/;|, | feat\.? | ft\.? | featuring | & /i)[0].trim();
const edition = value => (String(value).match(/\b(live|cover|remix|karaoke|acoustic|instrumental|extended|slowed|sped up|radio edit|nightcore|tribute)\b/i)?.[1]||'').toLowerCase();
const basicTitle = value => String(value||'').replace(/\s*(\(|\[| - )(?:[^\])]*?(?:remaster|original|single version|album version|feat\.|radio edit|official|version|bonus track|soundtrack|anniversary))[^\])]*[\])]?\s*$/i,'').trim();
const sameRecording = (x,y) => textKey(firstArtist(x.artistName))===textKey(firstArtist(y.artistName))&&textKey(basicTitle(x.trackName))===textKey(basicTitle(y.trackName))&&edition(x.trackName)===edition(y.trackName);
const trackScore=(x,parts)=>{
  const exactTitle=textKey(x.trackName)===textKey(parts.at(-1));
  const exactArtist=parts.length===2&&textKey(firstArtist(x.artistName))===textKey(firstArtist(parts[0]));
  return (exactTitle?5:0)+(exactArtist?12:0)+(x.syncedLyrics?9:0)+(edition(x.trackName)===edition(parts.at(-1))?5:0)+(x.plainLyrics?1:0);
};
function rankedSongs(items,parts){
  const pool=items.filter(x=>x&&x.artistName&&x.trackName&&(x.syncedLyrics||x.plainLyrics));
  const out=[],ids=new Set();
  for(const x of pool.sort((a,b)=>trackScore(b,parts)-trackScore(a,parts))){
    if(ids.has(x.id))continue;ids.add(x.id);
    const row=out.find(y=>sameRecording(x,y));
    if(row)row.versions.push(x);
    else out.push({...x,versions:[x]});
  }
  return out;
}
function timeOptions(x){
  const versions=x.versions||[x];
  return versions.filter(y=>sameRecording(x,y)&&y.syncedLyrics).map(y=>({
    id:y.id,duration:Number(y.duration)||0,lines:usable(parseLRC(y.syncedLyrics))
  })).filter(y=>y.lines.length>=2&&(!y.duration||y.lines.at(-1).t<y.duration+3));
}
function timingFor(s,length){
  if(!s.versions?.length)return;
  const target=length||s.lyrDur;
  const delta=v=>Math.abs(v.duration-target);
  const best=Math.min(...s.versions.map(delta));
  if(best>2.5&&s.timing)return;
  const options=s.versions.filter(v=>delta(v)<best+.8&&v.lines.length>=s.lines.length*.65);
  if(!options.length)return;
  // Prefer a consensus across the beginning, middle and last verse over a lone outlier.
  const distance=(x,y)=>[0,.25,.5,.75,.96].reduce((d,k)=>d+Math.min(7,Math.abs(x.lines[Math.floor(k*x.lines.length)].t-y.lines[Math.floor(k*y.lines.length)].t)),0);
  const score=v=>delta(v)*.8+options.reduce((n,o)=>n+distance(v,o),0)/options.length;
  return options.sort((a,b)=>score(a)-score(b))[0];
}
function chooseTiming(s,duration){
  const v=timingFor(s,duration);
  if(!v||s.timing===v.id)return false;
  s.lines=v.lines;s.timing=v.id;s.lyrDur=v.duration||s.lyrDur;s.approx=false;
  return true;
}
function videoKey(s,p){return 'sync3:'+s.id+':'+(s.timing||0)+':'+(p.list?.[p.k]?.id||'demo')}
function initialShift(s,p){
  readPins(s,p);
  if(pins.length)return +(pins[0][1]-pins[0][0]).toFixed(3);
  const saved=store.get('sync:'+s.id,0);
  const legacy=(!p.yt||store.get('video:'+s.id,null)===p.list?.[p.k]?.id)&&(!s.timing||s.timing===s.meta?.id);
  return clamp(Number(store.get(videoKey(s,p),legacy?saved:0))||0,-120,120);
}
function rememberShift(){
  const k=videoKey(song,player);
  if(!store.set('points:'+k,pins)||!store.set(k,sync))toast('Не вдалося зберегти час у браузері');
}
function describeTiming(){
  if(!song||!player)return;
  const different=player.ready&&player.p?.getDuration?.()>0&&Math.abs(player.duration-song.lyrDur)>2.5;
  const label=pins.length>1?'Підігнано за мітками':player.readOnly?'Розбір без музики':song.approx?'Без точних таймкодів':different?'Тривалість запису відрізняється':song.id==='demo'?'Демо · Paper Stars':song.wordSync?'Таймкоди слів':'Таймкоди рядків';
  $('#syncInfo').classList.toggle('mismatch',!!different&&!sync&&!pins.length);
  $('#syncInfo').textContent=label+(pins.length>1?' · '+pins.length:sync?' · '+(sync>0?'+':'')+sync+' с':'');
}
function annotate(s){
  if(!s.meta)return;
  const ref=s.lines;
  const x={id:s.timing||s.meta.id,artistName:s.artist,trackName:s.title,duration:s.lyrDur};
  if(!s.approx&&!s.readOnly)attachWordTimes(x,s).then(()=>{if(song===s&&s.lines===ref)describeTiming()});
  translateSong(s);
}
function reconcileDuration(p){
  if(player!==p||p.failed||!p.ready||!song||!p.p?.getDuration?.())return;
  const actual=p.p.getDuration();
  if(p.matched===Math.round(actual)||actual<10||capture||visible($('#linePicker')))return;
  p.matched=Math.round(actual);
  if(!game&&!pins.length&&!capture&&chooseTiming(song,actual)){
    stopLineTimer();song.wordSync=false;studyOpen=-1;cur=-2;sync=initialShift(song,p);
    rebuildText(song);setLang(lang);updateSync();if(mode==='study')renderStudy();annotate(song);
  }
  const s=song;
  if(Math.abs(s.lyrDur-actual)>2.5&&!s.expanded&&!game&&!s.approx){
    s.expanded=true;
    const q=encodeURIComponent(firstArtist(s.artist)+' '+basicTitle(s.title));
    getJSON(LRC+'/search?q='+q,4000).then(data=>{
      if(player!==p||song!==s||p.failed||game||lineRange||visible($('#linePicker'))||sync!==0||pins.length)return;
      const ref={artistName:s.artist,trackName:s.title,versions:data};
      const added=timeOptions(ref).filter(v=>!s.versions.some(x=>x.id===v.id));
      if(added.length){
        s.versions.push(...added);p.matched=null;reconcileDuration(p);
      }
    }).catch(()=>{});
  }
  describeTiming();
}
// Get identifiers and lengths only. Playback always goes through the official visible embed.
const wikiApi='https://www.wikidata.org/w/api.php?format=json&origin=*&';
function belongsTo(name,txt){
  const clean=v=>String(v).normalize('NFKD').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim();
  return clean(name).length>1&&(' '+clean(txt)+' ').includes(' '+clean(name)+' ');
}
function watchId(value){
  try{
    const u=new URL(value);
    if(u.hostname==='youtu.be')return u.pathname.slice(1);
    if(/^(?:www\.|music\.|m\.)?youtube\.com$/.test(u.hostname))return u.searchParams.get('v');
  }catch{}
}
async function wikiVideos(s){
  const title=basicTitle(s.title),name=firstArtist(s.artist);
  if(edition(s.title))return [];
  const items=(await getJSON(wikiApi+'action=wbsearchentities&language=en&limit=20&search='+encodeURIComponent(title),2900)).search||[];
  const exact=items.filter(x=>textKey(x.label)===textKey(title)&&belongsTo(name,x.description)&&/\b(song|recording|single|music video|track)\b/i.test(x.description)).slice(0,5);
  if(!exact.length)return [];
  const entities=(await getJSON(wikiApi+'action=wbgetentities&props=claims&ids='+exact.map(x=>x.id).join('%7C'),3000)).entities;
  const out=[];
  for(const entity of Object.values(entities)){
    const claims=entity.claims||{};
    for(const item of claims.P1651||[]){
      const label=item.qualifiers?.P1810?.[0]?.datavalue?.value;
      if(item.rank==='deprecated'||(label&&(!textKey(label).includes(textKey(title))||edition(label))))continue;
      const duration=item.qualifiers?.P2047?.[0]?.datavalue?.value||claims.P2047?.[0]?.mainsnak?.datavalue?.value;
      const len=String(duration?.unit).endsWith('Q11574')?Number(duration.amount):0;
      out.push({id:item.mainsnak?.datavalue?.value,len,title:label||title,source:'wiki'});
    }
  }
  return out;
}
async function articleVideos(s){
  const name=firstArtist(s.artist),title=basicTitle(s.title);
  if(edition(s.title)||!name||!title)return [];
  const prefix='https://en.wikipedia.org/w/api.php?format=json&origin=*&';
  const q='intitle:"'+title.replaceAll('"','')+'" "'+name.replaceAll('"','')+'" song';
  const search=await getJSON(prefix+'action=query&list=search&srprop=&srlimit=7&srsearch='+encodeURIComponent(q),3500);
  const page=search.query?.search?.find(row=>{
    const t=row.title.replace(/ +\([^)]*\)$/,'');
    return textKey(t)===textKey(title)&&!/(album|disambiguation|film|novel|book)\)/i.test(row.title);
  });
  if(!page)return [];
  const out=[];
  const info=await getJSON(prefix+'action=parse&section=0&prop=text&pageid='+Number(page.pageid),3200);
  // Only links from the named artist's infobox. Parse the HTML in an inert template.
  const box=document.createElement('template');box.innerHTML=info.parse?.text?.['*']||'';
  for(const table of box.content.querySelectorAll('table.infobox')){
    const cells=[...table.querySelectorAll('td,th,a,caption')].map(el=>el.textContent).join(' ');
    if(!belongsTo(name,cells)||!textKey(cells).includes(textKey(title)))continue;
    for(const a of table.querySelectorAll('a[href]')){
      const id=watchId(a.getAttribute('href'));
      if(id&&!edition(a.textContent)&&(/music video/i.test(table.textContent)||textKey(a.closest('tr')?.textContent).includes(textKey(title))))out.push({id,source:'wiki',title});
    }
  }
  return out;
}
async function dataVideos(s,key){
  const q=encodeURIComponent(s.artist+' '+s.title+' official audio');
  const r=await getJSON('https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&videoSyndicated=true&maxResults=8&q='+q+'&key='+encodeURIComponent(key),4000);
  return (r.items||[]).map(i=>({id:i.id.videoId,title:i.snippet.title,channel:i.snippet.channelTitle,source:'data'}));
}
async function catalogVideos(s,base){
  const query=encodeURIComponent(s.artist+' '+s.title);
  const piped=base.includes('piped');
  const r=await getJSON(base+(piped?'/search?q='+query+'&filter=videos':'/api/v1/search?q='+query+'&type=video'),3000);
  return (piped?r.items:r).map(v=>({id:v.videoId||watchId(new URL(v.url||'','https://www.youtube.com').href),len:v.duration||v.lengthSeconds,title:v.title,channel:v.uploaderName||v.author,source:'index'}));
}
function sortVideos(s,items){
  const ids=new Set(),out=[];
  for(const v of items){
    if(!validVideoId(v?.id)||ids.has(v.id))continue;
    const title=v.title||'',len=Number(v.len)||0;
    if(!v.saved&&v.source!=='wiki'&&!v.official){
      if(!textKey(title).includes(textKey(basicTitle(s.title)))||!belongsTo(firstArtist(s.artist),title+' '+v.channel))continue;
      if(edition(title)!==edition(s.title)||/\b(reaction|tutorial|review|mashup|dance practice|shorts|8d)\b/i.test(title))continue;
    }
    if(len&&(len<20||Math.abs(len-s.lyrDur)>Math.max(38,s.lyrDur*.19)))continue;
    const score=(v.saved?-70:0)+(len?Math.min(26,Math.abs(len-s.lyrDur)*1.7):13)
      -(/ - Topic$/i.test(v.channel)?6:0)-(/\bofficial audio\b/i.test(title)?3:0)-(v.official?1:0);
    out.push({...v,len,score});ids.add(v.id);
  }
  return out.sort((a,b)=>a.score-b.score);
}
function findVideos(s){
  const key=store.get('ytkey','');
  const probes=[wikiVideos(s),articleVideos(s)];
  if(key)probes.push(dataVideos(s,key));
  // Optional legacy public metadata indexes are queried only for song names.
  for(const host of ['https://api.piped.private.coffee','https://inv.nadeko.net','https://invidious.nerdvpn.de'])probes.push(catalogVideos(s,host));
  const list=[];
  let first;
  const found=new Promise(r=>first=r);
  const all=Promise.allSettled(probes.map(async probe=>{
    const videos=sortVideos(s,await probe);list.push(...videos);
    if(videos.some(v=>v.len&&Math.abs(v.len-s.lyrDur)<2.1))first();
    else if(videos.length)setTimeout(first,800);
  }));
  // Preserve later results for fallback without delaying the first candidate.
  const done=Promise.race([all,new Promise(r=>setTimeout(r,7200))]);
  const ranked=()=>sortVideos(s,list);
  return {early:Promise.race([found,done]).then(ranked),complete:done.then(ranked)};
}
