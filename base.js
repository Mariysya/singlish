/* ---------- helpers ---------- */
const $=s=>document.querySelector(s);
const store={get(k,d){try{const v=localStorage.getItem('singlish.'+k);return v===null?d:JSON.parse(v)}catch(e){return d}},
             set(k,v){try{localStorage.setItem('singlish.'+k,JSON.stringify(v));return true}catch(e){return false}}};
function rng(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const fmt=s=>{s=Math.max(0,s|0);return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const ICON_PLAY='<svg viewBox="0 0 20 20"><path d="M5 2l13 8-13 8z"/></svg>';
const ICON_PAUSE='<svg viewBox="0 0 20 20"><path d="M3 1h5v18H3zM12 1h5v18h-5z"/></svg>';

const icons={"music":"M9 18V6l12-3v12M9 10l12-3M9 18a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-3a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0","book":"M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14","upload":"M4 15v5h16v-5M12 16V3m-6 6 6-6 6 6","down":"M4 16v4h16v-4M12 15V3m-5 7 5 5 5-5","wave":"M2 10v4M6 6v12M10 2v20M14 7v10M18 4v16M22 10v4","search":"M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5.5 5.5","arrow":"M3 12h18m-7-7 7 7-7 7","play":"M6 4v16l14-8Z","flame":"M9 15C6 12 11 8 10 2q8 4 7 12 2-1 2-4C26 21 12 26 6 20q-5-5 0-11 0 5 3 6Z","heart":"M12 21 3.5 12.5C-2 5 7 0 12 7c5-7 14-2 8.5 5.5Z","clock":"M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 2","x":"m6 6 12 12m0-12L6 18","plus":"M4 12h16M12 4v16","back":"M21 12H3m7-7-7 7 7 7","repeat":"M4 11V9a4 4 0 0 1 4-4h12l-3-3m3 3-3 3M20 13v2a4 4 0 0 1-4 4H4l3 3m-3-3 3-3","settings":"M3 7h3m6 0h9M3 17h9m6 0h3M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M18 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0","star":"M12 2l3 6.8 7 .8-5 5 1.2 7-6.2-3.4-6.2 3.4 1.2-7-5-5 7-.8Z","edit":"m4 15 12-12a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1Zm10-10 5 5","sound":"M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14","next":"M4 5 14 12 4 19ZM19 5v14","prev":"M20 5 10 12 20 19ZM5 5v14","spark":"M10 3Q10 12 2 13q8 1 8 9 1-8 9-9-9-1-9-10M19 2v6m-3-3h6"};
const icon=(name)=>`<svg class="i i-${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
const visible=el=>!el.classList.contains('hidden');
const show=(el,on=true)=>el.classList.toggle('hidden',!on);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const atLine=(i)=>clamp(i,0,song.lines.length-1);
const wordsKey=s=>s.toLowerCase().replace(/[’‘]/g,"'").trim().replace(/\s+/g,' ');
const API='https://singlish.semenovaaaa70.workers.dev';
function esc(t){return String(t??"").replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}
let toastT;
function toast(t){const el=$('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>el.classList.remove('show'),3800)}
/* ---------- demo song (original lyrics) ---------- */
const V1=[["Cut the letters out of yesterday","Вирізаю літери зі вчорашнього дня"],
 ["Glue them on a violet sky","Клею їх на фіолетове небо"],
 ["Every word I couldn't say","Кожне слово, що я не міг(ла) сказати"],
 ["I'm gonna sing it anyway","Я все одно його заспіваю"]];
const CH=[["Turn it up, turn it loud","Зроби гучніше, на повну"],
 ["Paper stars are falling down","Паперові зірки падають донизу"],
 ["I don't know the words right now","Я поки не знаю слів"],
 ["But I'm learning how","Але я вчуся"]];
const V2=[["Coffee, headphones, half past three","Кава, навушники, пів на четверту"],
 ["Every song's a dictionary","Кожна пісня — це словник"],
 ["Line by line it's coming back to me","Рядок за рядком усе повертається до мене"],
 ["Louder than I used to be","Гучніше, ніж раніше"]];
const DEMO={id:'demo',title:'Paper Stars',artist:'Singlish · Демо',duration:70,
  langs:[['uk','UA']],
  lines:[...V1,...CH,...V2,...CH].map((l,i)=>({t:4+i*4,en:l[0],tr:{uk:l[1]}})),
  gloss:{cut:'різати, вирізати',letters:'літери; листи',yesterday:'вчора',glue:'клеїти',
   violet:'фіолетовий',sky:'небо',word:'слово',say:'сказати',sing:'співати',anyway:'все одно',
   "gonna":'= going to, збираюся',turn:'повертати; turn up — зробити гучніше',loud:'гучний, гучно',
   paper:'папір, паперовий',stars:'зірки',falling:'падають',know:'знати',words:'слова',
   now:'зараз',learning:'вчуся, вивчаю',how:'як',coffee:'кава',headphones:'навушники',half:'половина',
   past:'після (half past three — 3:30)',three:'три',song:'пісня',dictionary:'словник',line:'рядок',
   coming:'приходить, повертається',back:'назад',louder:'гучніше',used:'used to — колись (було)',
   "couldn't":'не міг(ла)',every:'кожен',"don't":'не (заперечення)'}
};

// Paper Stars is the original Singlish demo, rendered once at build time.
try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
for(const line of DEMO.lines){
  const words=line.en.split(/\s+/);
  line.words=words.map((w,i)=>({w,t:line.t+2.9*i/words.length}));
}
class FilePlayer{
  constructor(url,fallback,keep){this.a=new Audio();this.a.src=url;this.a.preload='auto';this.a.setAttribute('playsinline','');this.fallback=fallback;this.keep=keep}
  get duration(){return isFinite(this.a.duration)&&this.a.duration>0?this.a.duration:this.fallback}
  get playing(){return !this.a.paused}
  time(){return this.a.currentTime}
  async play(){try{await this.a.play()}catch(e){if(e.name!=="AbortError")toast('Не вдалося ввімкнути звук — натисни ще раз')}}
  pause(){this.a.pause()}
  seek(s){try{this.a.currentTime=s}catch(e){}}
  destroy(){this.a.pause();if(!this.keep)URL.revokeObjectURL(this.a.src)}
}

function parseLRC(txt){
  const out=[];const shift=(Number(txt.match(/\[offset:\s*([+-]?\d+)\]/i)?.[1])||0)/1000;txt.split(/\r?\n/).forEach(row=>{const tags=[...row.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];if(!tags.length)return;
    const text=row.replace(/\[[^\]]*\]/g,'').trim();if(!text)return;
    let words=null;
    if(/<\d+:\d+/.test(text)){words=[];text.replace(/<(\d+):(\d+(?:\.\d+)?)>\s*([^<]*)/g,(_,mm,ss,w)=>{w=w.trim();if(w)w.split(/\s+/).forEach(x=>words.push({w:x,t:Math.max(0,+mm*60+parseFloat(ss)-shift)}))})}
    const plain=text.replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();if(!plain)return;
    tags.forEach(m=>out.push({t:Math.max(0,+m[1]*60+parseFloat(m[2].replace(':','.'))-shift),en:plain,words}))});
  return out.sort((a,b)=>a.t-b.t);
}
const nw=w=>w.toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]/g,'');
function parseYRC(txt){const out=[];
  txt.split('\n').forEach(row=>{const m=row.match(/^\[(\d+),(\d+)\](.*)$/);if(!m)return;
    let str='',times=[];row=m[3];const re=/\((\d+),(\d+),\d+\)([^(]*)/g;let k;
    while((k=re.exec(row))){const t=+k[1]/1000;for(let c=0;c<k[3].length;c++)times.push(t);str+=k[3]}
    const words=[];str.replace(/\S+/g,(w,at)=>{words.push({w,n:nw(w),t:times[at]});return w});
    let cs='';const ct=[];[...str.toLowerCase()].forEach((c,j)=>{if(/[a-z0-9]/.test(c)){cs+=c;ct.push(times[j])}});
    if(words.length)out.push({t:+m[1]/1000,words,cs,ct})});
  return out}
function sim(a,b){if(!a.length||!b.length)return 0;const B=new Set(b);let h=0;a.forEach(x=>{if(B.has(x))h++});return h/Math.max(a.length,b.length)}
function alignYRC(lines,yl){
  const ln=lines.map(l=>l.en.split(/\s+/).map(nw)),yn=yl.map(y=>y.words.map(w=>w.n).filter(Boolean));
  const ds=[];ln.forEach((a,i)=>yn.forEach((b,j)=>{{const d=lines[i].t-yl[j].t;if(Math.abs(d)<20&&sim(a,b)>=.8)ds.push(d)}}));
  if(ds.length<3)return null;
  const bins={};ds.forEach(d=>{const k=Math.round(d*4);bins[k]=(bins[k]||0)+1+(bins[k-1]?.5:0)});
  const off=+Object.entries(bins).sort((a,b)=>b[1]-a[1])[0][0]/4;
  let hit=0;const res=lines.map((l,i)=>{
    let best=null,bd=9;yl.forEach((y,j)=>{const d=l.t-y.t;if(sim(ln[i],yn[j])>=.6&&Math.abs(d-off)<1.6&&Math.abs(d-off)<bd){bd=Math.abs(d-off);best=y}});
    if(!best)return null;const d=l.t-best.t,ws=l.en.split(/\s+/),T=new Array(ws.length).fill(null);let p=0;
    if(ws.map(nw).join('')===best.cs){let pos=0;ws.forEach((w,k)=>{const n=nw(w);if(n){T[k]=+(best.ct[pos]+d).toFixed(2);pos+=n.length}})}
    else ws.forEach((w,k)=>{const n=nw(w);if(!n)return;for(let q=p;q<Math.min(best.words.length,p+4);q++)if(best.words[q].n===n){T[k]=+(best.words[q].t+d).toFixed(2);p=q+1;break}});
    if(T.filter(x=>x!==null).length<Math.ceil(ws.length*.5))return null;
    if(T[0]===null)T[0]=+l.t.toFixed(2);
    for(let k=1;k<T.length;k++)if(T[k]===null){let e=k;while(e<T.length&&T[e]===null)e++;const a=T[k-1],b=e<T.length?T[e]:a+.35*(e-k+1);for(let z=k;z<e;z++)T[z]=+(a+(b-a)*(z-k+1)/(e-k+1)).toFixed(2);k=e}
    hit++;return T});
  return hit>=lines.length*.35?res:null}
async function fetchWordTimes(x,lines){
  const key='wt1:'+x.id,c=store.get(key,undefined);if(c!==undefined)return c;
  let res=null;
  try{const tc=x.trackName.replace(/\[.*?\]|\(.*?\)|\s-\s.*$/g,'').trim(),ac=x.artistName.split(/[;,&]| feat| ft\./i)[0].trim();
    const sr=await getJSON(`${API}/ne/search?q=${encodeURIComponent(ac+' '+tc)}`,8000);
    const tn=nw(tc),an=nw(ac),junk=/karaoke|cover|remix|live|tribute|instrumental|originally|sped|slowed/i;
    const cand=((sr.result&&sr.result.songs)||[]).filter(s=>!junk.test(s.name)&&nw(s.name).includes(tn)&&(s.artists||[]).some(a=>nw(a.name).includes(an)||an.includes(nw(a.name)))&&Math.abs(s.duration/1000-x.duration)<25)
      .sort((a,b)=>Math.abs(a.duration/1000-x.duration)-Math.abs(b.duration/1000-x.duration)).slice(0,4);
    for(const s of cand){const ly=await getJSON(`${API}/ne/lyric?id=${s.id}`,8000);const y=ly.yrc&&ly.yrc.lyric;if(!y)continue;
      res=alignYRC(lines,parseYRC(y));if(res)break}
  }catch(e){return null}
  if(res)store.set(key,res);return res}
async function attachWordTimes(x,s){const ref=s.lines;
  if(ref.every(l=>l.words?.length)){s.wordSync=true;return}
  const T=await fetchWordTimes(x,ref);if(!T||song!==s||ref!==s.lines||T.length!==ref.length)return;
  s.lines.forEach((l,i)=>{if(!l.words&&T[i])l.words=T[i].map(t=>({t}))});
  lyr.querySelectorAll('.line').forEach(li=>{const l=s.lines[+li.dataset.i];if(!l.words)return;li.querySelectorAll('.w').forEach((w,k)=>{if(l.words[k])w.dataset.t=l.words[k].t})});
  s.wordSync=true}
/* ================= 🔍 study mode ================= */
// phrases that don't translate word-for-word (pattern | meaning)
const PHRASES=`come on|ну ж бо, давай (заклик, а не «прийди»)
baby|кохана / коханий — ласкаве звертання, не «дитина»
babe|кохана / коханий — ласкаве звертання
fall in love|закохатися
fall for|закохатися в когось; повестися на щось
in love with|закоханий у
crush on|бути закоханим (по-дитячому) у
i'm into|мені подобається, я захоплююсь
into you|запав(ла) на тебе
get over|пережити, оговтатися від
give up|здатися, кинути
give in|поступитися, піддатися
let go|відпустити
let it go|відпусти, забудь
hold on|тримайся; зачекай
hang on|зачекай; тримайся
move on|жити далі, відпустити минуле
break up|розійтися (у стосунках)
make up|помиритися; вигадати
work out|скластися, вийти; тренуватися
figure out|зрозуміти, розібратися
turn up|зробити гучніше; з'явитися
turn down|зробити тихіше; відмовити
turn around|обернутися; змінити напрям
show off|хизуватися
all night long|цілу ніч безперервно
all night|усю ніч
right now|просто зараз
for real|серйозно, по-справжньому
no way|нізащо; не може бути
by my side|поруч зі мною
on my mind|у мене в думках, не йде з голови
lose my mind|з'їхати з глузду
out of my mind|не при собі, з'їхав з глузду
can't help|не можу втриматися (від)
miss you|сумую за тобою (не «пропускаю»)
take my breath away|аж перехоплює подих
broken heart|розбите серце
heartbreak|біль розставання, розбите серце
let's go|погнали!
what's up|як справи? що там?
i don't care|мені байдуже
i don't mind|я не проти
it's over|усе скінчилося
used to|колись (раніше) робив(ла), а тепер ні
gonna|= going to — збираюся, буду
wanna|= want to — хочу
gotta|= got to — мушу, треба
ain't|розмовне «не» (= am not / is not / are not / have not)
'cause|= because — бо, тому що
y'all|ви всі (розмовне)
tryna|= trying to — намагаюся
in the middle of the night|посеред ночі
over and over|знову і знову
again and again|знову і знову
forever and ever|назавжди-назавжди
at the end of the day|зрештою, в підсумку
make it|встигнути; досягти успіху, пробитися
make me feel|змушує мене почуватися
feel like|почуватися як; хотіти чогось
looking for|шукаю
wait for|чекати на
care about|переживати за, піклуватися про
dream about|мріяти про
run away|втекти
go away|піди геть, зникни
stay with me|залишся зі мною
come back|повернутися
get back|повернути(ся)
get it|зрозуміти; отримати
got me|ти мене підкорив(ла); зачепило
calm down|заспокойся
slow down|пригальмуй, повільніше
light up|засяяти, осяяти
keep on|продовжувати
by myself|сам(а), без нікого
on my own|сам(а) по собі
crazy about|шалено захоплюватися
head over heels|по вуха закоханий
i'm done|з мене досить
so what|ну то й що
whatever|байдуже; що завгодно
blow my mind|вражає до глибини душі
mess with|зв'язуватися з; морочити голову
deal with|мати справу з, впоратися з
pick up|підняти; забрати; підібрати
hit me up|напиши / набери мені
ride or die|відданий до кінця
kind of|трохи, ніби
a little bit|трошки
all the time|весь час
every time|щоразу
all i want|все, чого я хочу
i wish|шкода, що… / хотілося б
if only|якби ж
no matter|неважливо, байдуже
even if|навіть якщо
tonight|сьогодні ввечері / вночі
shawty|дівчина, крихітка (сленг)
vibe|атмосфера, настрій
chill|розслабитися; спокійний
lit|запальний, крутий
fancy|подобатися; модний
honey|любий / люба (звертання)
darling|любий / люба
sweetheart|серденько, кохана(ий)
girl|дівчино (часто звертання)
boy|хлопче (часто звертання)
yeah|ага, так
gimme|= give me — дай мені
lemme|= let me — дай мені, дозволь
outta|= out of — з, геть з
kinda|= kind of — трохи, ніби
dunno|= don't know — не знаю`.split('\n').map(l=>{const [p,m]=l.split('|');
  return {p,m,re:new RegExp('(^|[^a-z\'])('+p.replace(/'/g,"['’]?").replace(/ /g,"[\\s,]+")+')(?![a-z])','i')}});
function findPhrases(line){const hit=[],low=line.toLowerCase();PHRASES.forEach(ph=>{const m=low.match(ph.re);if(m&&!hit.some(h=>h.p.includes(ph.p)))hit.push(ph)});return hit.slice(0,4)}
function markPhrases(line,hits){let out=esc(line);hits.forEach(h=>{out=out.replace(new RegExp('(^|[^A-Za-z\'])('+h.p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/'/g,"['’]?").replace(/ /g,"[\\s,]+")+')(?![A-Za-z])','i'),'$1<mark>$2</mark>')});return out}
