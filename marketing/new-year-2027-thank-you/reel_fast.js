// Fast New Year thank-you reel for Gaviotta Studios: 1080x1920, 30 fps, about 1:20 (fits Instagram's 90 s music limit).
// Every studio photo appears exactly once (no food, no repeats). Cuts on the beat, zoom punches, flashes on the big moments.
// Music: music_fast.py (original, 100 BPM). The words are the owner's own text, word for word.
// Run: python3 music_fast.py music_fast.wav && node reel_fast.js
//   -> gaviotta-thank-you-fast.mp4 (with music) and gaviotta-thank-you-fast-no-music.mp4
//   SNAP=<dir> saves stills, ONLYSNAP=1 stops after them.
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = __dirname, FPS = 30, B = 60 / 100, BEATS = 128, TAIL = 3, W = 1080, H = 1920;
const SITE = path.join(dir, '../../studio-website');
const CATS = ['family', 'kids', 'baby', 'couple', 'studio', 'grad', 'outdoor', 'model'];
// the same picture saved twice under two names: only one of each goes in the film
const SAME = ['family-23', 'kids-28', 'kids-32', 'studio-22', 'studio-25', 'studio-30', 'baby-17', 'studio-7', 'studio-8'];
const all = fs.readdirSync(path.join(SITE, 'photos')).filter(f => f.endsWith('.webp') && CATS.includes(f.split('-')[0])).map(f => f.slice(0, -5)).filter(f => !SAME.includes(f));
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

// the last, slow photos: the most tender moments; family-16 (the whole family laughing) closes the film
const LAST = ['family-19', 'baby-15', 'couple-10', 'family-29', 'kids-30', 'family-25', 'couple-12', 'family-28', 'baby-7', 'family-15', 'family-16'];
const FIRST = 'family-32';
const pool = {};
for (const f of all) if (!LAST.includes(f) && f !== FIRST) (pool[f.split('-')[0]] ||= []).push(f);
for (const c in pool) pool[c].sort((a, b) => rnd(+a.split('-')[1], c.length) - rnd(+b.split('-')[1], c.length));
const mixed = [FIRST];
while (Object.values(pool).some(a => a.length)) {   // round robin over categories, biggest first, so shoots spread out
  for (const c of Object.keys(pool).sort((a, b) => pool[b].length - pool[a].length)) if (pool[c].length) mixed.push(pool[c].shift());
}
const ORDER = [...mixed, ...LAST];
if (new Set(ORDER).size !== all.length || ORDER.length !== all.length) throw new Error('photo list mismatch');
// timing: [start beat, photos, beats per photo]
const MID = all.length - 32 - LAST.length;
const SECT = [[8, 32, 1], [40, MID, 60 / MID], [100, LAST.length, 1]];
if (SECT.reduce((s, x) => s + x[1], 0) !== ORDER.length) throw new Error(`sections hold ${SECT.reduce((s, x) => s + x[1], 0)} photos, have ${ORDER.length}`);
const SLOT = []; for (const [st, n, d] of SECT) for (let i = 0; i < n; i++) SLOT.push([st + i * d, d]);
// in the fast part, every other 8 beats the photos sit as framed prints on their own blurred colour
const INSET = SLOT.map(([st, d]) => d < 1 && Math.floor((st - 40) / 8) % 2 === 1);

const src = f => 'file://' + path.join(SITE, 'photos', f + '.webp');   // the page is opened from a file, so it can read the photos directly
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(SITE, 'logo-light.png')).toString('base64');
const ws = s => s.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');

const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400;1,9..144,500&family=Instrument+Sans:wght@500;600&family=Cairo:wght@600;700&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;background:#120e0c;color:#f6efe8;font-family:"Instrument Sans",sans-serif;overflow:hidden;position:relative}
.layer{position:absolute;inset:0;overflow:hidden}
#glow{background:radial-gradient(70% 45% at 50% 45%,rgba(240,190,150,.22),rgba(18,14,12,0) 70%)}
#photos{z-index:0}
.ph{position:absolute;inset:0;display:none;will-change:opacity}
.ph .bg{position:absolute;inset:-60px;background-size:cover;background-position:center;filter:blur(40px) brightness(.55) saturate(1.1)}
.ph img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;will-change:transform;filter:saturate(1.04) contrast(1.02)}
.ph.wide img{object-fit:contain}
.ph.inset img{inset:150px 90px 230px;width:auto;height:auto;width:calc(100% - 180px);height:calc(100% - 380px);object-fit:cover;box-shadow:0 40px 90px rgba(0,0,0,.55);outline:14px solid #fbf8f4}
.ph.inset .bg{filter:blur(46px) brightness(.62) saturate(1.2)}
#flash{background:#fff;opacity:0;z-index:5}
#hud{z-index:4;font:600 22px "Instrument Sans";letter-spacing:.42em;color:rgba(255,255,255,.88);text-shadow:0 2px 14px rgba(0,0,0,.45);opacity:0}
#hud .l{position:absolute;left:64px;top:76px}
#hud .r{position:absolute;right:64px;top:76px;letter-spacing:.2em;font-variant-numeric:tabular-nums}
#warm{background:linear-gradient(180deg,rgba(255,196,150,.07),rgba(255,170,120,.05));mix-blend-mode:soft-light}
#vig{background:radial-gradient(120% 85% at 50% 48%,rgba(0,0,0,0) 55%,rgba(10,6,4,.55) 100%)}
#shade{background:linear-gradient(180deg,rgba(18,14,12,0) 52%,rgba(18,14,12,.72) 82%,rgba(18,14,12,.85));opacity:0}
#grain{opacity:.07;mix-blend-mode:overlay}
#grain canvas{position:absolute;inset:0;width:100%;height:100%;display:none}
.txt{position:absolute;left:80px;right:80px;text-align:center}
.w{display:inline-block;opacity:0;will-change:transform,opacity}
#t1{top:700px;font:500 176px/1 "Fraunces",serif;letter-spacing:-.03em}
#t2{top:940px;font:400 58px/1.3 "Fraunces",serif;color:rgba(246,239,232,.92)}
.low{bottom:250px;font:400 64px/1.25 "Fraunces",serif;text-shadow:0 4px 30px rgba(0,0,0,.5)}
.low.big{font:italic 400 120px/1.1 "Fraunces",serif;color:#f3c3b4}
#hny{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center}
#hny .k{font:600 24px "Instrument Sans";letter-spacing:.5em;color:#e3a097;opacity:0}
#hny h1{font:italic 400 168px/1.02 "Fraunces",serif;letter-spacing:-.03em;margin:36px 0 10px}
#hny h1 .w{color:#f8eadf;text-shadow:0 0 44px rgba(240,180,150,.45)}
#hny .ar{font:700 64px "Cairo",sans-serif;color:#e3a097;direction:rtl;opacity:0;margin-top:26px}
#hny .line{width:120px;height:3px;background:#e3a097;margin:56px auto 0;transform:scaleX(0)}
#hny img{height:120px;margin-top:56px;opacity:0}
#hny .loc{font:600 22px "Instrument Sans";letter-spacing:.32em;color:#9a918a;margin-top:18px;opacity:0}
.p{position:absolute;border-radius:50%;will-change:transform,opacity}
</style></head><body>
<div class="layer" id="glow"></div>
<div class="layer" id="photos">${ORDER.map((f, i) => `<div class="ph${INSET[i] ? ' inset' : ''}" id="p${i}"><div class="bg" style="background-image:url('${src(f)}')"></div><img src="${src(f)}"></div>`).join('')}</div>
<div class="layer" id="warm"></div>
<div class="layer" id="shade"></div>
<div class="layer" id="vig"></div>
<div class="layer" id="dust"></div>
<p class="txt" id="t1">${ws('Thank You')}</p>
<p class="txt" id="t2">${ws('for choosing me as your photographer this year.')}</p>
<p class="txt low" id="l1">${ws('It has been a year filled with')}</p>
<p class="txt low big" id="l2">${ws('beautiful people,')}</p>
<p class="txt low" id="l3">${ws('special moments and memories')}</p>
<p class="txt low" id="l4">${ws("I'm truly grateful for.")}</p>
<div class="layer" id="fin"><div id="hny"><p class="k">GAVIOTTA STUDIOS</p><h1>${ws('Happy New Year!')}</h1>
  <p class="ar">كل عام وإنتو بخير</p><div class="line"></div><img src="${logo}" alt=""><p class="loc">RASHAYA AL WADI · BEKAA</p></div></div>
<div class="layer" id="spark"></div>
<div class="layer" id="hud"><span class="l">GAVIOTTA STUDIOS</span><span class="r"></span></div>
<div class="layer" id="grain"></div>
<div class="layer" id="flash"></div>
<script>
const B=${B}, SLOT=${JSON.stringify(SLOT)}, NP=SLOT.length;
const clamp=x=>x<0?0:x>1?1:x, ease=x=>{x=clamp(x);return 1-Math.pow(1-x,3)}, sm=x=>{x=clamp(x);return x*x*(3-2*x)};
const rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};
const $=id=>document.getElementById(id);
const P=[...Array(NP)].map((_,i)=>$('p'+i));
// film grain: four fixed noise frames, one per frame in turn
const G=[];for(let g=0;g<4;g++){const c=document.createElement('canvas');c.width=540;c.height=960;const x=c.getContext('2d'),d=x.createImageData(540,960);let s=g*7919+1;for(let i=0;i<d.data.length;i+=4){s=(s*16807)%2147483647;const v=s%256;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}x.putImageData(d,0,0);$('grain').appendChild(c);G.push(c)}
// warm floating light and, at the end, soft golden sparkles
const D=[],S=[];
for(let i=0;i<55;i++){const e=document.createElement('i');e.className='p';const s=3+rnd(i,1)*8;e.style.width=e.style.height=s+'px';e.style.background='rgba(255,224,190,'+(0.2+rnd(i,2)*0.45)+')';e.style.filter='blur('+(rnd(i,3)*2.5)+'px)';$('dust').appendChild(e);D.push(e)}
const COL=['#f3c3b4','#f8eadf','#e6c189','#ffffff','#f0c9a8'];
for(let i=0;i<120;i++){const e=document.createElement('i');e.className='p';const s=5+rnd(i,4)*10;e.style.width=e.style.height=s+'px';e.style.background=COL[i%COL.length];e.style.boxShadow='0 0 12px '+COL[i%COL.length];$('spark').appendChild(e);S.push(e)}
function phrase(id,a,z,step){const el=$(id);if(window._b<a-0.2||window._b>z+0.2){el.style.opacity=0;return}
  el.style.opacity=1-sm((window._b-(z-0.8))/0.8);
  [...el.querySelectorAll('.w')].forEach((w,j)=>{const r=ease((window._b-a-j*step)/1.1);w.style.opacity=r;w.style.transform='translateY('+(30*(1-r))+'px)';w.style.filter='blur('+(6*(1-r))+'px)'})}
let lastShown=[];
window.seek=(t,frame)=>{
  const b=t/B; window._b=b;
  // ---- Thank You (0-8)
  const out1=1-sm((b-7.2)/0.8);
  $('t1').style.opacity=out1; $('t2').style.opacity=out1;
  [...$('t1').querySelectorAll('.w')].forEach((w,j)=>{const r=ease((b-0.4-j*0.7)/1.8);w.style.opacity=r;w.style.transform='translateY('+(60*(1-r))+'px) scale('+(1.06-0.06*r)+')';w.style.filter='blur('+(10*(1-r))+'px)'});
  [...$('t2').querySelectorAll('.w')].forEach((w,j)=>{const r=ease((b-2.6-j*0.3)/1.3);w.style.opacity=r;w.style.transform='translateY('+(24*(1-r))+'px)'});
  $('glow').style.opacity=b<9?0.7+0.3*Math.sin(b*0.5):b>111?sm((b-111)/2):0;
  // ---- the photos, each once
  lastShown.forEach(e=>e.style.display='none'); lastShown=[];
  let cur=-1;
  for(let i=0;i<NP;i++){const [st,d]=SLOT[i];const a=b-st;const fadeIn=d>=1?0.22:0;
    if(a<-fadeIn||a>=d) continue;
    const e=P[i];e.style.display='block';lastShown.push(e);
    let op=a<0?sm((a+fadeIn)/fadeIn):1;
    if(i===0) op=sm((a+0.8)/0.8);
    if(i===NP-1) op*=1;   // the last photo melts into the finale
    e.style.opacity=op; e.style.zIndex=i; if(a>=0) cur=i;
    const k=clamp((a+fadeIn)/(d+fadeIn)), dir=rnd(i,3)<.5?-1:1, punch=1-ease(Math.max(a,0)/0.55);
    const inset=e.classList.contains('inset');
    e.lastChild.style.transform=d<1
      ?'scale('+((inset?1:1.03)+0.09*punch+0.02*k)+') rotate('+(inset?(rnd(i,5)-.5)*3*(1-0.6*k):0)+'deg)'
      :'scale('+(1.03+0.07*k+0.04*punch)+') translate('+(dir*1.4*(k-.5))+'%,'+((rnd(i,4)-.5)*1.6*(k-.5))+'%)'}
  $('hud').style.opacity=b<8.5||b>110?0:sm((b-8.5)/1)*(1-sm((b-109.5)/0.5));
  if(cur>=0) $('hud').lastChild.textContent=String(cur+1).padStart(3,'0')+' / '+NP;
  const fl=x=>x>=0&&x<0.5?(1-x/0.5):0;
  $('flash').style.opacity=Math.max(fl(b-8)*0.5,fl(b-40)*0.85,fl(b-56)*0.45,fl(b-72)*0.45,fl(b-88)*0.45,fl(b-100)*0.35,fl(b-112)*0.8);
  // the last photo stays on screen a little longer under the fade
  if(b>=SLOT[NP-1][0]+SLOT[NP-1][1]&&b<114){const e=P[NP-1];e.style.display='block';lastShown.push(e);e.style.opacity=1-sm((b-SLOT[NP-1][0]-SLOT[NP-1][1])/1.2)}
  $('shade').style.opacity=b<7.8?0:b<40?sm((b-7.8)/1)*(1-sm((b-39.4)/0.6)):0;
  phrase('l1',9,16.2,0.22); phrase('l2',16.6,24.2,0.4); phrase('l3',24.6,32.2,0.25); phrase('l4',32.6,39.8,0.3);
  // ---- Happy New Year (124-)
  const fb=b-112;
  $('fin').style.opacity=fb<0?0:1;
  if(fb>=0){$('hny').querySelector('.k').style.opacity=ease((fb-0.2)/1.2);
    [...$('hny').querySelectorAll('h1 .w')].forEach((w,j)=>{const r=ease((fb-0.5-j*0.55)/1.6);w.style.opacity=r;w.style.transform='translateY('+(50*(1-r))+'px) scale('+(1.15-0.15*r)+')';w.style.filter='blur('+(10*(1-r))+'px)'});
    $('hny').querySelector('.ar').style.opacity=ease((fb-2.6)/1.4);
    $('hny').querySelector('.line').style.transform='scaleX('+ease((fb-3.3)/1.2)+')';
    $('hny').querySelector('img').style.opacity=ease((fb-4)/1.4);
    $('hny').querySelector('.loc').style.opacity=ease((fb-4.6)/1.4);}
  D.forEach((e,i)=>{const sp=0.05+rnd(i,4)*0.08;const y=(1-((rnd(i,5)+b*sp/4)%1))*2040-60;const x=rnd(i,6)*1080+Math.sin(b*0.4+i)*30;e.style.transform='translate('+x+'px,'+y+'px)';e.style.opacity=(0.3+0.7*Math.sin(b*0.7+i*1.7)**2)*(b<40||b>98?1:0.35)});
  S.forEach((e,i)=>{const st=112+rnd(i,1)*4,a=(b-st)*B;if(a<0){e.style.opacity=0;return}const x=rnd(i,2)*1080+Math.sin(a*1.3+i)*50,y=-40+a*(120+rnd(i,5)*120);
    e.style.opacity=Math.min(1,a*1.5)*(0.5+0.5*Math.sin(a*4+i)**2)*(y>1960?0:1);e.style.transform='translate('+x+'px,'+y+'px)'});
  G.forEach((c,g)=>c.style.display=g===(frame||0)%4?'block':'none');
};
</script></body></html>`;

(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: W, height: H } });
  const page = path.join(require('os').tmpdir(), 'gaviotta-reel-fast.html');
  fs.writeFileSync(page, html);
  await p.goto('file://' + page, { waitUntil: 'networkidle', timeout: 120000 });
  await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) { await i.decode(); if (i.naturalWidth > i.naturalHeight * 1.05) i.parentElement.classList.add('wide'); } });
  const snap = process.env.SNAP;
  if (snap) {
    for (const bt of [3, 7, 12, 20, 28, 36, 40.2, 50, 66, 101, 110, 113, 118, 125]) { await p.evaluate(([t, f]) => seek(t, f), [bt * B, 0]); await p.screenshot({ path: `${snap}/fast-${String(bt).padStart(5, '0')}.png` }); }
    if (process.env.ONLYSNAP) { await br.close(); return; }
  }
  const music = path.join(dir, 'music_fast.wav');
  const out = path.join(dir, 'gaviotta-thank-you-fast.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', music,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-tune', 'film', '-r', String(FPS),
    '-af', 'loudnorm=I=-14:TP=-1.5,aresample=48000,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round((BEATS * B + TAIL) * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate(([t, f]) => seek(t, f), [i / FPS, i]);
    const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.log('frame', i, '/', frames);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  await br.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-map', '0:v', '-c', 'copy', '-movflags', '+faststart', path.join(dir, 'gaviotta-thank-you-fast-no-music.mp4')]);
  console.log('done', frames, 'frames ->', out);
})();
