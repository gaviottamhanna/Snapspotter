// New Year thank-you reel for Gaviotta Studios: 1080x1920, 60 fps, about 32 s, original music (music.py, 104 BPM).
// Uses all 77 studio photos (no food). The words are the owner's own text, word for word.
// Run: python3 music.py music.wav && node reel.js   -> gaviotta-new-year-thank-you.mp4   (SNAP=<dir> also saves stills)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = __dirname, FPS = 60, B = 60 / 104, BEATS = 56, W = 1080, H = 1920;
const SITE = path.join(dir, '../../studio-website');
const ALL = ["baby-5","kids-13","family-17","couple-2","grad-2","studio-6","outdoor-2","baby-9","kids-14","family-5","couple-6","grad-7","model-1","outdoor-4","baby-8","kids-11","family-19","couple-3","grad-6","model-2","outdoor-3","baby-2","kids-12","family-15","couple-4","grad-1","model-3","outdoor-6","baby-7","kids-15","family-18","couple-1","grad-3","studio-11","outdoor-1","baby-4","kids-9","family-16","couple-5","grad-4","studio-5","outdoor-5","baby-1","kids-4","family-14","couple-7","grad-5","studio-1","baby-6","kids-6","family-12","studio-4","baby-3","kids-2","family-2","studio-2","kids-1","family-7","studio-3","kids-5","family-1","studio-9","kids-3","family-8","studio-7","kids-7","family-3","studio-10","kids-8","family-9","studio-8","kids-10","family-6","family-4","family-10","family-11","family-13"];
const WIDE = new Set(["kids-9", "family-7", "kids-7", "family-9"]);
const uri = (f, thumb) => 'data:image/webp;base64,' + fs.readFileSync(path.join(SITE, 'photos', thumb ? 'thumbs' : '', f + '.webp')).toString('base64');
const tall = ALL.filter(f => !WIDE.has(f));
const BACK = tall.slice(0, 16);                                     // behind the words, one per beat
const PILE = ALL.filter(f => !BACK.includes(f)).slice(0, 32);        // the fast pile of prints, two per beat
const rnd = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const logo = 'data:image/png;base64,' + fs.readFileSync(path.join(SITE, 'logo-light.png')).toString('base64');

const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;1,9..144,400;1,9..144,500&family=Instrument+Sans:wght@500;600&family=Cairo:wght@600;700&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;background:#0e0c0b;color:#f2eeea;font-family:"Instrument Sans",sans-serif;overflow:hidden;position:relative}
.layer{position:absolute;inset:0;overflow:hidden}
#glow{background:radial-gradient(60% 40% at 50% 45%,rgba(227,160,151,.16),rgba(14,12,11,0) 70%)}
.back img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;will-change:transform,opacity}
#shade{background:linear-gradient(180deg,rgba(14,12,11,.55),rgba(14,12,11,.35) 40%,rgba(14,12,11,.75));opacity:0}
.txt{position:absolute;left:90px;right:90px;text-align:center}
.w{display:inline-block;opacity:0;will-change:transform,opacity}
#t1{top:690px;font:500 180px/1 "Fraunces",serif;letter-spacing:-.03em}
#t2{top:930px;font:400 58px/1.3 "Fraunces",serif;color:rgba(242,238,234,.9)}
#t3{top:640px;font:400 60px/1.3 "Fraunces",serif}
#t3 .big{display:block;font:italic 400 118px/1.12 "Fraunces",serif;color:#e3a097;margin:14px 0}
.card{position:absolute;left:50%;top:50%;background:#fbf8f4;padding:20px 20px 74px;box-shadow:0 40px 80px rgba(0,0,0,.55);opacity:0;will-change:transform,opacity}
.card img{display:block;width:100%;height:100%;object-fit:cover}
#wall{position:absolute;left:50%;top:50%;display:grid;grid-template-columns:repeat(7,150px);grid-auto-rows:225px;gap:8px;will-change:transform}
#wall img{width:150px;height:225px;object-fit:cover;border-radius:4px;opacity:0}
#hny{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;gap:0}
#hny .k{font:600 24px "Instrument Sans";letter-spacing:.5em;color:#e3a097;opacity:0}
#hny h1{font:italic 400 170px/1.02 "Fraunces",serif;letter-spacing:-.03em;margin:36px 0 10px}
#hny h1 .w{color:#f6e6d8;text-shadow:0 0 40px rgba(227,160,151,.45)}
#hny .ar{font:700 64px "Cairo",sans-serif;color:#e3a097;direction:rtl;opacity:0;margin-top:26px}
#hny .line{width:120px;height:3px;background:#e3a097;margin:56px auto 0;transform:scaleX(0)}
#hny img{height:120px;margin-top:56px;opacity:0}
#hny .loc{font:600 22px "Instrument Sans";letter-spacing:.32em;color:#8f8780;margin-top:18px;opacity:0}
.p{position:absolute;border-radius:50%;will-change:transform,opacity}
#flash{background:#fff;opacity:0}
</style></head><body>
<div class="layer" id="glow"></div>
<div class="layer" id="dust"></div>
<div class="layer back" id="back">${BACK.map((f, i) => `<img id="b${i}" src="${uri(f)}">`).join('')}</div>
<div class="layer" id="shade"></div>
<p class="txt" id="t1">${'Thank You'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</p>
<p class="txt" id="t2">${'for choosing me as your photographer this year.'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</p>
<p class="txt" id="t3"><span class="g1">${'It has been a year filled with'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</span>
  <span class="big g2">${'beautiful people,'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</span>
  <span class="g3">${'special moments and memories'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</span><br>
  <span class="g4">${"I'm truly grateful for.".split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</span></p>
<div class="layer" id="pile">${PILE.map((f, i) => `<div class="card" id="c${i}"><img src="${uri(f)}"></div>`).join('')}</div>
<div class="layer"><div id="wall">${ALL.map((f, i) => `<img id="w${i}" src="${uri(f, true)}">`).join('')}</div></div>
<div class="layer" id="fin"><div id="hny"><p class="k">GAVIOTTA STUDIOS</p><h1>${'Happy New Year!'.split(' ').map(w => `<span class="w">${w}</span>`).join(' ')}</h1>
  <p class="ar">كل عام وإنتو بخير</p><div class="line"></div><img src="${logo}" alt=""><p class="loc">RASHAYA AL WADI · BEKAA</p></div></div>
<div class="layer" id="conf"></div>
<div class="layer" id="flash"></div>
<script>
const B=${B}, BACK=${BACK.length}, PILE=${PILE.length}, WALL=${ALL.length};
const WIDE=${JSON.stringify(PILE.map(f => WIDE.has(f)))};
const clamp=x=>x<0?0:x>1?1:x, ease=x=>{x=clamp(x);return 1-Math.pow(1-x,3)}, sm=x=>{x=clamp(x);return x*x*(3-2*x)}, eio=x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2};
const rnd=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};
const $=id=>document.getElementById(id);
// dust (warm light specks) and confetti, positions are functions of time so every frame is exact
const dust=$('dust'), conf=$('conf'), D=[], C=[];
for(let i=0;i<70;i++){const e=document.createElement('i');e.className='p';const s=3+rnd(i,1)*7;e.style.width=e.style.height=s+'px';e.style.background='rgba(255,226,200,'+(0.25+rnd(i,2)*0.5)+')';e.style.filter='blur('+(rnd(i,3)*2)+'px)';dust.appendChild(e);D.push(e)}
const COL=['#e3a097','#f6e6d8','#d9b37a','#813831','#ffffff','#f0c9a8'];
for(let i=0;i<160;i++){const e=document.createElement('i');e.className='p';e.style.borderRadius=rnd(i,9)<.5?'2px':'50%';const s=10+rnd(i,4)*16;e.style.width=s+'px';e.style.height=(rnd(i,9)<.5?s*0.45:s)+'px';e.style.background=COL[i%COL.length];conf.appendChild(e);C.push(e)}
// story-style cards: each lands with its own small turn and place
const cards=[...Array(PILE)].map((_,i)=>{const el=$('c'+i),wide=WIDE[i],w=wide?860:640,h=wide?573:960;el.style.width=w+'px';el.style.height=(h+94)+'px';el.style.marginLeft=(-w/2)+'px';el.style.marginTop=(-(h+94)/2)+'px';return{el,x:(rnd(i,5)-.5)*150,y:(rnd(i,6)-.5)*220,r:(rnd(i,7)-.5)*16}});
const wall=$('wall'), WW=7*150+6*8, WH=11*225+10*8;
wall.style.marginLeft=(-WW/2)+'px'; wall.style.marginTop=(-WH/2)+'px';
const wallOrder=[...Array(WALL)].map((_,i)=>{const c=i%7-3,r=Math.floor(i/7)-5;return Math.hypot(c*1.5,r)+rnd(i,8)*1.2});
function words(id,start,step,dy){const ws=[...$(id).querySelectorAll('.w')];ws.forEach((w,j)=>{const r=ease((window._b-start-j*step)/1.2);w.style.opacity=r;w.style.transform='translateY('+(dy*(1-r))+'px)'});return ws.length}
window.seek=t=>{
  const b=t/B; window._b=b;
  // ---- part 1 (0-8): Thank You
  const p1out=1-sm((b-7.3)/0.7);
  $('t1').style.opacity=p1out; $('t2').style.opacity=p1out;
  [...$('t1').querySelectorAll('.w')].forEach((w,j)=>{const r=ease((b-0.4-j*0.6)/1.6);w.style.opacity=r;w.style.transform='translateY('+(70*(1-r))+'px) scale('+(1.08-0.08*r)+')';w.style.filter='blur('+(8*(1-r))+'px)'});
  words('t2',2.4,0.28,24);
  $('glow').style.opacity=0.6+0.4*Math.sin(b*0.4);
  // ---- part 2 (8-24): photos behind the words, one per beat
  for(let i=0;i<BACK;i++){const a=b-8-i, im=$('b'+i);const on=a>-0.35&&a<1.6;im.style.opacity=on?(i===0?sm((a+0.35)/0.8):sm((a+0.35)/0.35))*(b>23.4?1-sm((b-23.4)/0.6):1):0;
    const k=clamp((a+0.35)/2);im.style.transform='scale('+(1.12-0.08*k)+') translate('+((rnd(i,1)-.5)*3*(1-k))+'%,'+((rnd(i,2)-.5)*3*(1-k))+'%)'}
  $('shade').style.opacity=b<7.6?0:b<24?sm((b-7.6)/0.6)*(b>23.4?1-sm((b-23.4)/0.6):1):0;
  const p3out=b>23.2?1-sm((b-23.2)/0.6):1; $('t3').style.opacity=b>=8?p3out:0;
  if(b>=8){[['.g1',8.4,0.22],['.g2',10.8,0.4],['.g3',14.2,0.3],['.g4',18,0.3]].forEach(([s,st,step])=>{[...$('t3').querySelectorAll(s+' .w')].forEach((w,j)=>{const r=ease((b-st-j*step)/1.2);w.style.opacity=r;w.style.transform='translateY('+(36*(1-r))+'px)';w.style.filter='blur('+(6*(1-r))+'px)'})})}
  // ---- part 3 (24-40): the pile of prints, two per beat
  cards.forEach((c,i)=>{const a=b-24-i*0.5;if(a<0||b>41.2){c.el.style.opacity=0;return}
    const r=ease(a/0.3);const fade=b>40?1-sm((b-40)/1.2):1;
    c.el.style.opacity=Math.min(1,r*1.4)*fade;
    c.el.style.transform='translate('+c.x+'px,'+(c.y+(1-r)*-60)+'px) rotate('+(c.r+(1-r)*c.r*0.8)+'deg) scale('+(1.28-0.28*r)+')';
    c.el.style.zIndex=i});
  // ---- part 4 (40-48): the wall of all 77 photos, zooming out
  if(b>=39.6){const z=eio((b-40)/6);const sc=3.1*(1-z)+0.73*z;wall.style.transform='scale('+sc+') translateY('+((1-z)*-60)+'px)';
    wall.parentElement.style.opacity=1;
    for(let i=0;i<WALL;i++){const r=ease((b-39.8-wallOrder[i]*0.42)/0.9);$('w'+i).style.opacity=r*(b>46?1-0.72*sm((b-46)/1.6):1);$('w'+i).style.transform='scale('+(0.85+0.15*r)+')'}
    wall.style.filter=b>46?'blur('+(5*sm((b-46)/1.6))+'px)':'none'}
  else wall.parentElement.style.opacity=0;
  // ---- part 5 (48-56): Happy New Year!
  const fb=b-48;
  $('hny').style.opacity=fb<0?0:1;
  if(fb>=0){$('hny').querySelector('.k').style.opacity=ease((fb-0.1)/1);
    [...$('hny').querySelectorAll('h1 .w')].forEach((w,j)=>{const r=ease((fb-0.25-j*0.45)/1.3);w.style.opacity=r;w.style.transform='translateY('+(60*(1-r))+'px) scale('+(1.2-0.2*r)+')';w.style.filter='blur('+(10*(1-r))+'px)'});
    $('hny').querySelector('.ar').style.opacity=ease((fb-2)/1.2);
    $('hny').querySelector('.line').style.transform='scaleX('+ease((fb-2.6)/1)+')';
    $('hny').querySelector('img').style.opacity=ease((fb-3.1)/1.2);
    $('hny').querySelector('.loc').style.opacity=ease((fb-3.5)/1.2);}
  // flashes on the big changes (like a camera flash)
  const fl=x=>x>=0&&x<0.5?0.75*(1-x/0.5):0; $('flash').style.opacity=Math.max(fl(b-24),fl(b-48)*1.2,fl(b-8)*0.5);
  // dust drifts all the time
  D.forEach((e,i)=>{const sp=0.04+rnd(i,4)*0.08;const y=(1-((rnd(i,5)+b*sp/4)%1))*2040-60;const x=rnd(i,6)*1080+Math.sin(b*0.5+i)*30;e.style.transform='translate('+x+'px,'+y+'px)';e.style.opacity=(0.4+0.6*Math.sin(b*0.8+i*1.7)**2)*(b>48?0.5:1)});
  // confetti falls for the finale
  C.forEach((e,i)=>{const st=48+rnd(i,1)*2.2,a=b-st;if(a<0){e.style.opacity=0;return}const g=a*B;const x0=rnd(i,2)*1080,vx=(rnd(i,3)-.5)*260;
    const y=-60+(-500+rnd(i,4)*-300)*0+(g*(380+rnd(i,5)*260))+Math.min(g,1)*0;const x=x0+vx*g+Math.sin(g*3+i)*40;
    e.style.opacity=Math.min(1,a*3)*(y>1950?0:1);e.style.transform='translate('+x+'px,'+y+'px) rotate('+(g*(200+rnd(i,6)*400))+'deg) rotateX('+(g*300)+'deg)'});
};
</script></body></html>`;

(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: W, height: H } });
  await p.setContent(html, { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) await i.decode(); });
  const snap = process.env.SNAP;
  if (snap) {
    for (const bt of [2, 6, 10, 13, 17, 21, 26, 33, 39, 42, 45, 47.5, 50, 54]) { await p.evaluate(t => seek(t), bt * B); await p.screenshot({ path: `${snap}/ny-${String(bt).padStart(4, '0')}.png` }); }
    if (process.env.ONLYSNAP) { await br.close(); return; }
  }
  const music = path.join(dir, 'music.wav');
  const out = path.join(dir, 'gaviotta-new-year-thank-you.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', music,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow', '-tune', 'film', '-r', String(FPS),
    '-af', 'loudnorm=I=-14:TP=-1.5,aresample=48000,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round((BEATS * B + 0.6) * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate(t => seek(t), i / FPS);
    const buf = await p.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  await br.close(); console.log('done', frames, 'frames ->', out);
})();
