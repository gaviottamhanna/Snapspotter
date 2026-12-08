// Al Kiram Reel: 1080x1920, 60 fps, 18.2 s, with original music (music.py). Cuts land on the beat (112 BPM).
// Run: python3 music.py music.wav && node reel.js   -> al-kiram-reel.mp4
// Photos are shown at their real 4:5 shape (not cropped and blown up), so they stay sharp.
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = __dirname, FPS = 60, B = 60 / 112, BEATS = 34, DUR = BEATS * B, W = 1080, H = 1920;
const photo = f => 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, '../../studio-website/photos', f + '.webp')).toString('base64');
const DISHES = [
  ['hummus-table', 'Hummus and mezze', 'حمص ومازة'],
  ['kibbeh-overhead', 'Kibbeh', 'كبة'],
  ['mezze-served', 'Served fresh', 'عالطاولة طازة'],
  ['fattoush-pickles', 'Fattoush and pickles', 'فتوش وكبيس'],
  ['rolls-overhead', 'Cheese rolls', 'رقاقات بالجبنة'],
  ['crispy-chicken', 'Crispy chicken', 'دجاج كريسبي'],
];
const html = `<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500&family=Instrument+Sans:wght@500;600&family=Cairo:wght@600;700&display=swap" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;background:#151311;color:#f2eeea;font-family:"Instrument Sans",sans-serif;overflow:hidden;position:relative}
.bars{position:absolute;top:44px;left:60px;right:60px;display:grid;grid-template-columns:repeat(8,1fr);gap:8px;z-index:9}
.bars i{height:4px;border-radius:2px;background:rgba(255,255,255,.25);overflow:hidden}.bars b{display:block;height:100%;width:0;background:#fff}
.name{position:absolute;top:110px;left:0;right:0;text-align:center;font:500 64px "Fraunces",serif;letter-spacing:.18em;z-index:9}
.name small{display:block;font:600 20px "Instrument Sans",sans-serif;letter-spacing:.4em;color:#e3a097;margin-top:10px}
.frame{position:absolute;left:0;top:285px;width:1080px;height:1350px;overflow:hidden;background:#000}
.frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;will-change:transform}
.cap{position:absolute;left:0;right:0;top:1665px;text-align:center}
.cap p{position:absolute;left:0;right:0;opacity:0}
.en{font:500 66px "Fraunces",serif;letter-spacing:-.01em}
.ar{font:700 46px "Cairo",sans-serif;color:#e3a097;margin-top:100px;direction:rtl}
.card{position:absolute;inset:0;display:grid;place-content:center;text-align:center;background:#151311;opacity:0;z-index:8}
.card h1{font:500 150px/1 "Fraunces",serif;letter-spacing:.1em}
.card .line{width:110px;height:3px;background:#e3a097;margin:44px auto}
.card .s1{font:500 50px "Fraunces",serif}
.card .s2{font:700 46px "Cairo",sans-serif;color:#e3a097;margin-top:14px;direction:rtl}
.card .cr{position:absolute;bottom:90px;left:0;right:0;font:600 22px "Instrument Sans";letter-spacing:.3em;color:#8f8780}
.card .cr i{font-style:normal;color:#e3a097}
.card>*{will-change:transform}
</style></head><body>
<div class="bars">${'<i><b></b></i>'.repeat(8)}</div>
<div class="name" id="nm">AL KIRAM<small>RESTAURANT</small></div>
<div class="frame">${DISHES.map((d, i) => `<img id="p${i}" src="${photo(d[0])}">`).join('')}</div>
<div class="cap">${DISHES.map((d, i) => `<p class="en" id="e${i}">${d[1]}</p><p class="ar" id="a${i}">${d[2]}</p>`).join('')}</div>
<div class="card" id="intro"><h1>AL KIRAM</h1><div class="line"></div><p class="s1">Fresh from our kitchen.</p><p class="s2">طازة من مطبخنا.</p></div>
<div class="card" id="outro"><h1>AL KIRAM</h1><div class="line"></div><p class="s1">See you at the table.</p><p class="s2">منستنّاك عالطاولة.</p><p class="cr">PHOTOGRAPHY · <i>GAVIOTTA AGENCY</i></p></div>
<script>
const B=${B},clamp=x=>x<0?0:x>1?1:x,ease=x=>{x=clamp(x);return 1-Math.pow(1-x,3)},sm=x=>{x=clamp(x);return x*x*(3-2*x)};
const pans=[[0,0,-1.5,-1],[1.2,-1,-1,1],[-1,1,1.2,0],[0,-1.2,0,1.2],[1,1,-1,-1],[-1.2,0,1.2,0]];
window.seek=t=>{
  const b=t/B;
  // intro 0-4 beats, dishes 4-28, outro 28-34
  const intro=document.getElementById('intro');
  intro.style.opacity=b<3.6?1:1-sm((b-3.6)/0.4);
  [...intro.children].forEach((c,j)=>{const r=ease((b-.2-j*.45)/1.1);c.style.opacity=r;c.style.transform='translateY('+(40*(1-r))+'px)';});
  for(let i=0;i<6;i++){
    const a=b-4-i*4, im=document.getElementById('p'+i), on=a>=-0.4&&a<4.2;
    im.style.opacity=on?(i===0?1:sm((a+0.4)/0.4)):0;
    const k=clamp((a+0.4)/4.6), p=pans[i];
    const punch=1+0.035*(1-ease(a/0.7));
    const s=(1.02+0.06*k)*punch;
    im.style.transform='translate('+(p[0]+(p[2]-p[0])*k)*1.6+'%,'+(p[1]+(p[3]-p[1])*k)*1.6+'%) scale('+s+')';
    const r=ease((a-0.15)/0.6), out=a>3.6?1-sm((a-3.6)/0.4):1;
    for(const [id,d] of [['e'+i,0],['a'+i,0.12]]){const el=document.getElementById(id),rr=ease((a-0.15-d)/0.6);el.style.opacity=Math.min(rr,out);el.style.transform='translateY('+(30*(1-rr))+'px)';}
  }
  const nm=document.getElementById('nm');nm.style.opacity=sm((b-3.6)/0.4)*(b>27.6?1-sm((b-27.6)/0.4):1);
  const outro=document.getElementById('outro');outro.style.opacity=sm((b-27.6)/0.4);
  [...outro.children].forEach((c,j)=>{const r=ease((b-28-j*.4)/1.1);c.style.opacity=r;c.style.transform='translateY('+(40*(1-r))+'px) scale('+(1+0.04*(1-r))+')';});
  document.querySelectorAll('.bars b').forEach((x,j)=>{const st=j===0?0:j<7?4+(j-1)*4:28,len=j===0?4:j<7?4:6;x.style.width=clamp((b-st)/len)*100+'%';});
};
</script></body></html>`;
(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: W, height: H } });
  await p.setContent(html, { waitUntil: 'networkidle' });
  await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) await i.decode(); });
  const music = path.join(dir, 'music.wav');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', music,
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '14', '-preset', 'slow', '-tune', 'film', '-r', String(FPS),
    '-af', 'loudnorm=I=-14:TP=-1.5,aresample=48000,alimiter=limit=0.84:level=false', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', path.join(dir, 'al-kiram-reel.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate(t => seek(t), i / FPS);
    ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 95 }));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  const snap = process.env.SNAP;
  if (snap) for (const bt of [1.6, 5.5, 13.8, 25.5, 31]) { await p.evaluate(t => seek(t), bt * B); await p.screenshot({ path: `${snap}/k-${bt}.png` }); }
  await br.close(); console.log('done', frames, 'frames');
})();
