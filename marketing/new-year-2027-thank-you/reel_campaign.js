// End-of-year campaign film for Gaviotta Studios: 1080x1920 (9:16), 30 fps, about 44 s.
// All 162 studio photos appear (each once), mostly in multi-photo scenes: triptych, drifting columns,
// a mosaic that turns over, a cascade of prints, four tender full-screen moments and a final wall.
// Photos are shown as they are: no colour grading, no retouching, no AI; only cropping to fit a frame and gentle motion.
// Words are the owner's own text, word for word. Music: music_campaign.py (original, 80 BPM).
// Run: python3 music_campaign.py music_campaign.wav && node reel_campaign.js
//   -> gaviotta-2026-campaign.mp4 and gaviotta-2026-campaign-no-music.mp4   (SNAP=<dir> stills, ONLYSNAP=1 stops after them)
const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs'), path = require('path'), os = require('os');
const dir = __dirname, FPS = 30, B = 60 / 80, BEATS = 56, TAIL = 2.6, W = 1080, H = 1920;
const SITE = path.join(dir, '../../studio-website');
const CATS = ['family', 'kids', 'baby', 'couple', 'studio', 'grad', 'outdoor', 'model'];
// the same picture saved twice under two names: only one of each is used
const SAME = ['family-23', 'kids-28', 'kids-32', 'studio-22', 'studio-25', 'studio-30', 'baby-17', 'studio-7', 'studio-8'];
const WIDE = ['family-7', 'family-9', 'kids-7', 'kids-9', 'family-27'];
const all = fs.readdirSync(path.join(SITE, 'photos')).filter(f => f.endsWith('.webp') && CATS.includes(f.split('-')[0])).map(f => f.slice(0, -5)).filter(f => !SAME.includes(f));
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

const HERO = 'couple-10', TRI = ['family-33', 'kids-26', 'couple-14'];
const TENDER = ['family-19', 'family-15', 'baby-15', 'family-16'];
const fixed = [HERO, ...TRI, ...TENDER];
const pool = {};
for (const f of all) if (!fixed.includes(f) && !WIDE.includes(f)) (pool[f.split('-')[0]] ||= []).push(f);
for (const c in pool) pool[c].sort((a, b) => rnd(+a.split('-')[1], c.length) - rnd(+b.split('-')[1], c.length));
const mixed = [];
while (Object.values(pool).some(a => a.length)) for (const c of Object.keys(pool).sort((a, b) => pool[b].length - pool[a].length)) if (pool[c].length) mixed.push(pool[c].shift());
const COLS = mixed.splice(0, 40), MOSAIC = mixed.splice(0, 48), PRINTS = [...mixed.splice(0, 25 - WIDE.length), ...WIDE].sort((a, b) => rnd(a.length, 1) - rnd(b.length, 2)), WALL = mixed.splice(0);
if (WALL.length !== 42) throw new Error('wall has ' + WALL.length);
const used = [...fixed, ...COLS, ...MOSAIC, ...PRINTS, ...WALL];
if (new Set(used).size !== all.length || used.length !== all.length) throw new Error('photo list mismatch');
// interleave the prints so the wide ones are spread out
for (let i = PRINTS.length - 1; i > 0; i--) { const j = Math.floor(rnd(i, 9) * (i + 1)); [PRINTS[i], PRINTS[j]] = [PRINTS[j], PRINTS[i]]; }

const src = f => 'file://' + path.join(SITE, 'photos', f + '.webp');
const thumb = f => 'file://' + path.join(SITE, 'photos', 'thumbs', f + '.webp');
const logo = 'file://' + path.join(SITE, 'logo-light.png');
const ws = s => s.split(' ').map(w => `<span class="w">${w}</span>`).join(' ');
const im = (f, cls = '') => `<img class="${cls}" src="${src(f)}" alt="">`;

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;1,9..144,300;1,9..144,400&family=Instrument+Sans:wght@500;600&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;background:#0d0b0a;color:#f5efe8;font-family:"Instrument Sans",sans-serif;overflow:hidden;position:relative}
.sc{position:absolute;inset:0;overflow:hidden;opacity:0}
img{display:block;object-fit:cover}
.w{display:inline-block;opacity:0;will-change:transform,opacity,filter}
.cap{position:absolute;left:70px;right:70px;text-align:center;z-index:20;font:300 italic 92px/1.12 "Fraunces",serif;letter-spacing:-.01em;text-shadow:0 6px 40px rgba(0,0,0,.55)}
.kick{position:absolute;left:0;right:0;text-align:center;z-index:20;font:600 22px "Instrument Sans";letter-spacing:.55em;color:#d9b98f;opacity:0}
.band{position:absolute;left:0;right:0;height:760px;z-index:19;pointer-events:none}
/* 1 opening */
#glow{position:absolute;inset:0;background:radial-gradient(60% 38% at 50% 46%,rgba(217,185,143,.20),rgba(13,11,10,0) 70%)}
#y2026{position:absolute;top:640px;left:0;right:0;text-align:center;font:300 300px/1 "Fraunces",serif;letter-spacing:.02em;color:#f3e6d6}
#y2026 .w{color:transparent;background:linear-gradient(180deg,#fff6ea,#d9b98f);-webkit-background-clip:text;background-clip:text}
#dash{position:absolute;top:985px;left:50%;width:140px;height:2px;margin-left:-70px;background:#d9b98f;transform:scaleX(0)}
#open2{position:absolute;top:1040px;left:80px;right:80px;text-align:center;font:300 italic 66px/1.2 "Fraunces",serif;color:#efe4d8}
/* 2 hero + triptych */
#herow{position:absolute;inset:0;overflow:hidden}
.full .bg{position:absolute;inset:-80px;background-size:cover;background-position:center;filter:blur(50px) brightness(.45)}
.full img{position:absolute;left:0;top:150px;width:1080px;height:1620px;object-fit:contain}
.tri{position:absolute;top:0;bottom:0;width:1080px;overflow:hidden;background:#0d0b0a}
.tri .bg{position:absolute;inset:-80px;background-size:cover;background-position:center;filter:blur(50px) brightness(.45)}
.tri img{position:absolute;left:0;top:110px;width:1080px;height:1620px;object-fit:contain;box-shadow:0 30px 80px rgba(0,0,0,.5)}
#strip{position:absolute;top:0;bottom:0;left:0;width:3320px}
/* 3 columns */
#colstage{position:absolute;left:50%;top:50%;width:1400px;height:2600px;margin:-1300px 0 0 -700px;transform:rotate(-7deg)}
.col{position:absolute;top:0;width:250px}
.col img{width:250px;height:375px;margin-bottom:18px;border-radius:3px;box-shadow:0 24px 50px rgba(0,0,0,.45)}
/* 4 mosaic */
#mos{position:absolute;left:50%;top:50%;width:1040px;height:2316px;margin:-1158px 0 0 -520px;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:repeat(6,1fr);gap:12px}
.tile{position:relative;overflow:hidden;border-radius:3px;opacity:0;background:#1b1715}
.tile img{position:absolute;inset:0;width:100%;height:100%}
/* 5 prints */
#table{position:absolute;inset:0;background:radial-gradient(80% 60% at 50% 45%,#2a221d,#0d0b0a 80%)}
#pstage{position:absolute;inset:0}
.print{position:absolute;left:50%;top:50%;background:#fbf8f4;padding:16px 16px 58px;box-shadow:0 30px 60px rgba(0,0,0,.6);opacity:0}
.print img{width:100%;height:100%}
/* 6 tender */
.tm{position:absolute;inset:0;opacity:0}
/* 7 wall + ending */
#wall{position:absolute;left:50%;top:50%;width:1060px;height:1833px;margin:-916px 0 0 -530px;display:grid;grid-template-columns:repeat(6,1fr);grid-template-rows:repeat(7,1fr);gap:8px}
#wall img{width:100%;height:100%;border-radius:2px;opacity:0}
#veil{position:absolute;inset:0;background:#0d0b0a;opacity:0}
.end{position:absolute;left:80px;right:80px;text-align:center;opacity:0}
#e1{top:770px;font:300 italic 76px/1.18 "Fraunces",serif}
#e2{top:800px;font:300 italic 76px/1.18 "Fraunces",serif;color:#f1dcc6}
#e3{top:660px;font:300 italic 150px/1.02 "Fraunces",serif;letter-spacing:-.02em}
#e3 .yr{display:block;font:300 230px/1 "Fraunces",serif;letter-spacing:.02em;margin-top:10px}
#e3 .yr .w{color:transparent;background:linear-gradient(180deg,#fff6ea,#d9b98f);-webkit-background-clip:text;background-clip:text}
#brand{position:absolute;left:0;right:0;top:1330px;text-align:center;opacity:0}
#brand .line{width:110px;height:2px;background:#d9b98f;margin:0 auto 46px}
#brand p{font:600 30px "Instrument Sans";letter-spacing:.62em;margin-left:.62em;color:#f3e6d6}
#brand img{height:110px;margin:40px auto 0}
.spk{position:absolute;border-radius:50%;background:#f3dcb8;box-shadow:0 0 10px #f3dcb8}
#vig{position:absolute;inset:0;z-index:30;pointer-events:none;background:radial-gradient(130% 90% at 50% 50%,rgba(0,0,0,0) 62%,rgba(0,0,0,.35) 100%)}
</style></head><body>
<section class="sc" id="s1"><div id="glow"></div>
  <div id="y2026">${'2026'.split('').map(c => `<span class="w">${c}</span>`).join('')}</div><div id="dash"></div>
  <p id="open2">${ws('A year of beautiful memories.')}</p></section>
<section class="sc" id="s2"><div id="herow" class="full"><div class="bg" style="background-image:url('${src(HERO)}')"></div>${im(HERO).replace('<img', '<img id="hero"')}</div>
  <div id="strip">${TRI.map((f, i) => `<div class="tri" id="tr${i}" style="left:${i * 1120}px"><div class="bg" style="background-image:url('${src(f)}')"></div>${im(f)}</div>`).join('')}</div>
  <div class="band" style="bottom:0;background:linear-gradient(180deg,rgba(13,11,10,0),rgba(13,11,10,.7))"></div>
  <p class="cap" id="c1" style="bottom:150px">${ws('Every smile.')}</p></section>
<section class="sc" id="s3"><div id="colstage">${[0, 1, 2, 3].map(c => `<div class="col" id="col${c}" style="left:${170 + c * 270}px">${COLS.slice(c * 10, c * 10 + 10).map(f => im(f)).join('')}</div>`).join('')}</div>
  <div class="band" style="top:580px;height:760px;background:radial-gradient(60% 50% at 50% 50%,rgba(13,11,10,.72),rgba(13,11,10,0) 75%)"></div>
  <p class="cap" id="c2" style="top:870px">${ws('Every little moment.')}</p></section>
<section class="sc" id="s4"><div id="mos">${[...Array(24)].map((_, i) => `<div class="tile" id="t${i}">${im(MOSAIC[i], 'a')}${im(MOSAIC[24 + i], 'b')}</div>`).join('')}</div>
  <div class="band" style="bottom:0;height:520px;background:linear-gradient(180deg,rgba(13,11,10,0),rgba(13,11,10,.8) 60%,rgba(13,11,10,.88))"></div>
  <p class="cap" id="c3" style="bottom:120px;font-size:78px">${ws('Every story you trusted me to capture.')}</p></section>
<section class="sc" id="s5"><div id="table"></div><div id="pstage">${PRINTS.map((f, i) => `<div class="print" id="pr${i}">${im(f)}</div>`).join('')}</div></section>
<section class="sc" id="s6">${TENDER.map((f, i) => `<div class="tm full" id="tm${i}"><div class="bg" style="background-image:url('${src(f)}')"></div>${im(f)}</div>`).join('')}</section>
<section class="sc" id="s7"><div id="wall">${WALL.map(f => `<img src="${thumb(f)}" alt="">`).join('')}</div><div id="veil"></div>
  <p class="end" id="e1">${ws('Thank you for choosing me as your photographer this year.')}</p>
  <p class="end" id="e2">${ws("Here’s to more beautiful memories together.")}</p>
  <p class="end" id="e3">${ws('Happy New Year')}<span class="yr">${'2027!'.split('').map(c => `<span class="w">${c}</span>`).join('')}</span></p>
  <div id="brand"><div class="line"></div><p>GAVIOTTA STUDIOS</p><img src="${logo}" alt=""></div>
  <div id="spk"></div></section>
<div id="vig"></div>
<script>
const B=${B};
const clamp=x=>x<0?0:x>1?1:x, ease=x=>{x=clamp(x);return 1-Math.pow(1-x,3)}, sm=x=>{x=clamp(x);return x*x*(3-2*x)}, eio=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2}, lerp=(a,b,x)=>a+(b-a)*x;
const rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};
const $=id=>document.getElementById(id), Q=(el,s)=>[...el.querySelectorAll(s)];
// scene windows [in, out] in beats, crossfading over 0.8 beat
const SC={s1:[0,6.6],s2:[6,14.4],s3:[13.6,22.4],s4:[21.6,30.4],s5:[29.6,38.4],s6:[37.6,44.4],s7:[43.6,99]};
function words(el,b,start,step,dur,dy,blur){Q(el,'.w').forEach((w,j)=>{const r=ease((b-start-j*step)/dur);w.style.opacity=r;w.style.transform='translateY('+(dy*(1-r))+'px)';w.style.filter=blur?'blur('+(blur*(1-r))+'px)':'none'})}
function cap(id,b,a,z,step){const el=$(id);el.style.opacity=1-sm((b-z+0.7)/0.7);words(el,b,a,step,1.2,30,8)}
// prints: sizes and resting places
const PR=Q(document,'.print').map((el,i)=>{const img=el.querySelector('img');const wide=img.dataset.wide==='1';return{el,img,i}});
const SPK=[];for(let i=0;i<70;i++){const e=document.createElement('i');e.className='spk';const s=2+rnd(i,1)*5;e.style.width=e.style.height=s+'px';$('spk').appendChild(e);SPK.push(e)}
window.layout=()=>{PR.forEach(p=>{const wide=p.img.naturalWidth>p.img.naturalHeight*1.05;const w=wide?720:500,h=wide?480:750;p.el.style.width=w+32+'px';p.el.style.height=h+74+'px';p.el.style.marginLeft=-(w+32)/2+'px';p.el.style.marginTop=-(h+74)/2+'px';
  p.x=(rnd(p.i,5)-.5)*560;p.y=(rnd(p.i,6)-.5)*1100;p.r=(rnd(p.i,7)-.5)*22})};
window.seek=t=>{
  const b=t/B;
  for(const k in SC){const [a,z]=SC[k];const o=sm((b-a)/0.8)*(1-sm((b-z+0.8)/0.8));const el=$(k);el.style.opacity=o;el.style.display=o>0?'block':'none'}
  // ---- 1 opening: 2026 — A year of beautiful memories.
  if(b<7){Q($('y2026'),'.w').forEach((w,j)=>{const r=ease((b-0.3-j*0.22)/1.8);w.style.opacity=r;w.style.transform='translateY('+(40*(1-r))+'px)';w.style.filter='blur('+(14*(1-r))+'px)'});
    $('y2026').style.transform='scale('+(1.0+0.04*b/6.6)+')';$('y2026').style.letterSpacing=(0.12-0.1*ease(b/3))+'em';
    $('dash').style.transform='scaleX('+ease((b-1.7)/1.2)+')'; words($('open2'),b,2.2,0.22,1.3,22,8);
    $('glow').style.opacity=0.7+0.3*Math.sin(b*0.6)}
  // ---- 2 hero, then it parts into a triptych
  if(b>5.5&&b<15){const k=(b-6)/8.4;
    // the camera glides sideways from the hero photo to three photos, each shown whole, resting on each one
    const x=lerp(0,1120,eio((b-8.9)/1.1))+lerp(0,1120,eio((b-10.6)/1.05))+lerp(0,1120,eio((b-12.2)/1.0));
    $('herow').style.transform='translateX('+(-x)+'px)';$('hero').style.transform='scale('+(1.03-0.03*eio(clamp(k*1.3)))+')';
    $('strip').style.transform='translateX('+(1120-x)+'px)';
    for(let i=0;i<3;i++){const st=8.9+[0,1.7,3.3][i];$('tr'+i).lastChild.style.transform='scale('+(1.0+0.02*clamp((b-st)/2.4))+')'}
    cap('c1',b,7,13.9,0.35)}
  // ---- 3 drifting columns
  if(b>13&&b<23){const k=(b-13.6)/8.8;for(let c=0;c<4;c++){const up=c%2===0;const T0=490,T1=2260-10*393-150;$('col'+c).style.transform='translateY('+(up?lerp(T0,T1,k):lerp(T1,T0,k))+'px)'}
    $('colstage').style.transform='rotate(-7deg) scale('+(1.04-0.03*k)+')';cap('c2',b,15,22,0.3)}
  // ---- 4 mosaic that turns over
  if(b>21&&b<31){for(let i=0;i<24;i++){const c=i%4-1.5,r=Math.floor(i/4)-2.5,d=Math.hypot(c,r*0.8);const a=ease((b-21.8-d*0.32)/1.1);const tl=$('t'+i);tl.style.opacity=a;tl.style.transform='scale('+(0.88+0.12*a)+')';
      const sw=eio((b-25.4-d*0.3-rnd(i,3)*0.4)/1.0);const A=tl.children[0],Bi=tl.children[1];
      A.style.transform='translateY('+(-100*sw)+'%) scale('+(1.08-0.06*clamp((b-22)/4))+')';Bi.style.transform='translateY('+(100*(1-sw))+'%) scale('+(1.1-0.06*sw)+')'}
    $('mos').style.transform='scale('+(0.81+0.03*eio((b-21.6)/8.8))+')';cap('c3',b,23.2,30.2,0.2)}
  // ---- 5 prints land one after another on a warm table
  if(b>29&&b<39){const k=(b-29.6)/8.8;$('pstage').style.transform='scale('+(1.14-0.12*eio(k))+') rotate('+(-2+3*k)+'deg)';
    PR.forEach(p=>{const a=b-30.0-p.i*0.3;if(a<0){p.el.style.opacity=0;return}const r=ease(a/0.55);p.el.style.opacity=Math.min(1,r*1.6);p.el.style.zIndex=p.i;
      p.el.style.transform='translate('+p.x+'px,'+(p.y-90*(1-r))+'px) rotate('+(p.r*(0.5+0.5*r)+(1-r)*8)+'deg) scale('+(1.25-0.25*r)+')';p.img.style.transform='scale('+(1.04-0.04*r)+')'})}
  // ---- 6 four tender moments, letterboxed, slow push
  if(b>37&&b<45){for(let i=0;i<4;i++){const st=38+i*1.5,a=b-st;const o=sm((a+0.5)/0.6)*(i===3?1:1-sm((a-1.3)/0.6));const e=$('tm'+i);e.style.opacity=o;e.style.zIndex=i;
      e.lastChild.style.transform='scale('+(1.0+0.025*clamp((a+0.5)/2.6))+')'}}
  // ---- 7 the wall, then the ending words
  if(b>43){const z=eio((b-43.6)/3.2);$('wall').style.transform='scale('+lerp(1.5,0.94,z)+') translateY('+lerp(120,0,z)+'px)';
    Q($('wall'),'img').forEach((e,i)=>{const c=i%6-2.5,r=Math.floor(i/6)-3,d=Math.hypot(c,r);e.style.opacity=ease((b-43.6-d*0.25)/1)});
    const e1=$('e1');e1.style.opacity=b<46.6?0:1-sm((b-49.3)/0.6);words(e1,b,46.6,0.12,1.2,26,8);
    const e2=$('e2');e2.style.opacity=b<50?0:1-sm((b-52.2)/0.5);words(e2,b,50,0.14,1.2,26,8);
    $('veil').style.opacity=Math.max(0.74*sm((b-46.8)/1.2),0.9*sm((b-52.2)/0.8));
    const e3=$('e3');e3.style.opacity=b<52.6?0:1;Q(e3,'.w').forEach((w,j)=>{const r=ease((b-52.6-j*0.28)/1.4);w.style.opacity=r;w.style.transform='translateY('+(40*(1-r))+'px) scale('+(1.08-0.08*r)+')';w.style.filter='blur('+(12*(1-r))+'px)'});
    const br=$('brand');br.style.opacity=ease((b-54.8)/1.4);br.style.transform='translateY('+(20*(1-ease((b-54.8)/1.4)))+'px)';
    SPK.forEach((e,i)=>{const st=52.4+rnd(i,1)*3,a=(b-st)*B;if(a<0){e.style.opacity=0;return}const x=rnd(i,2)*1080+Math.sin(a*1.1+i)*40,y=-30+a*(110+rnd(i,5)*120);e.style.opacity=Math.min(1,a*1.5)*(0.45+0.55*Math.sin(a*3+i)**2)*(y>1950?0:1);e.style.transform='translate('+x+'px,'+y+'px)'})}
};
</script></body></html>`;

(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: W, height: H } });
  const page = path.join(os.tmpdir(), 'gaviotta-reel-campaign.html');
  fs.writeFileSync(page, html);
  await p.goto('file://' + page, { waitUntil: 'networkidle', timeout: 120000 });
  await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) await i.decode(); layout(); });
  const snap = process.env.SNAP;
  if (snap) {
    for (const bt of [2, 5, 8, 10, 11.8, 13.5, 14.4, 18, 21.6, 24, 27.5, 31, 34, 37.5, 39, 42, 44.5, 46.5, 48, 51, 54, 57]) { await p.evaluate(t => seek(t), bt * B); await p.screenshot({ path: `${snap}/cmp-${String(bt).padStart(4, '0')}.png` }); }
    if (process.env.ONLYSNAP) { await br.close(); return; }
  }
  const music = path.join(dir, 'music_campaign.wav');
  const out = path.join(dir, 'gaviotta-2026-campaign.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', music,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '17', '-maxrate', '14M', '-bufsize', '28M', '-preset', 'slow', '-tune', 'film', '-r', String(FPS),
    '-af', 'loudnorm=I=-14:TP=-1.5,aresample=48000,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round((BEATS * B + TAIL) * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate(t => seek(t), i / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.log('frame', i, '/', frames);
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  await br.close();
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', out, '-map', '0:v', '-c', 'copy', '-movflags', '+faststart', path.join(dir, 'gaviotta-2026-campaign-no-music.mp4')]);
  console.log('done', frames, 'frames ->', out);
})();
