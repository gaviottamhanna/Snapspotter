// Example Reel for Gaviotta Agency: 3 dishes + end card, 1080x1920, 10 s, silent (add music in Instagram).
// Run: node reel.js   (needs Playwright + ffmpeg). Also writes post.png (1080x1350).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = __dirname, FPS = 30, DUR = 10, W = 1080, H = 1920;
const photo = f => 'data:image/webp;base64,' + fs.readFileSync(path.join(dir, '../../../studio-website/photos', f + '.webp')).toString('base64');
const SHOTS = [
  ['rolls-overhead', 'Golden and crisp.', 'دهبية ومقرمشة.', 'Cheese rolls'],
  ['fattoush-pickles', 'Fresh, every time.', 'طازة، كل مرّة.', 'Fattoush and pickles'],
  ['crispy-chicken', 'Made to crave.', 'بتشهّي.', 'Crispy chicken'],
];
const fonts = '<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500&family=Instrument+Sans:wght@500;600&family=Cairo:wght@700&display=swap" rel="stylesheet">';
const css = `*{margin:0;box-sizing:border-box}body{background:#151311;color:#f2eeea;font-family:"Instrument Sans",sans-serif;overflow:hidden}
.mark{position:absolute;top:70px;left:72px;font-weight:600;letter-spacing:.32em;font-size:26px;text-shadow:0 1px 14px rgba(0,0,0,.6);z-index:5}
.mark i{font-style:normal;color:#e3a097;font-size:20px}
.s{position:absolute;inset:0;opacity:0}.s img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.sh{position:absolute;inset:0;background:linear-gradient(180deg,rgba(21,19,17,.5) 0,transparent 18%,transparent 50%,rgba(21,19,17,.92) 82%)}
.t{position:absolute;left:72px;right:72px;bottom:260px}
.k{font-size:30px;color:#e3a097;font-weight:600;letter-spacing:.06em;margin-bottom:18px}
h1{font:500 112px/1.02 "Fraunces",serif;letter-spacing:-.02em}
.ar{font:700 64px/1.4 "Cairo",sans-serif;direction:rtl;text-align:left;color:#e3a097;margin-top:14px}
.end{position:absolute;inset:0;opacity:0;display:grid;align-content:center;padding:0 72px;background:#151311}
.end h1{font-size:120px}.end p{font-size:34px;color:#bdb5ad;margin:26px 0 56px}.end p.ar{font-size:62px;color:#e3a097}
.wa{display:inline-flex;align-items:center;gap:16px;background:#813831;color:#fff;border-radius:999px;padding:26px 42px;font-size:38px;font-weight:600;justify-self:start}
.bars{position:absolute;top:40px;left:72px;right:72px;display:grid;grid-template-columns:repeat(4,1fr);gap:8px;z-index:5}
.bars i{height:4px;border-radius:2px;background:rgba(255,255,255,.3);overflow:hidden}.bars b{display:block;height:100%;width:0;background:#fff}`;
const reelHtml = `<!doctype html><html><head>${fonts}<style>${css}</style></head><body style="width:${W}px;height:${H}px">
<div class="bars">${'<i><b></b></i>'.repeat(4)}</div><div class="mark">GAVIOTTA <i>AGENCY</i></div>
${SHOTS.map(([f, en, ar, k], i) => `<div class="s" id="s${i}"><img src="${photo(f)}"><div class="sh"></div><div class="t"><p class="k">${k}</p><h1>${en}</h1><p class="ar">${ar}</p></div></div>`).join('')}
<div class="end" id="end"><h1>Let's shoot your menu.</h1><p class="ar" style="margin:6px 0 0">يلّا نصوّر المنيو تبعك.</p><p>Food photos and ads for restaurants and brands.</p><span class="wa">WhatsApp +961 79 069 485</span></div>
<script>
const ease=x=>x<0?0:x>1?1:x*x*(3-2*x);
// scene i runs 0..2.6 s each (3 dishes), end card from 7.6 s; crossfades of 0.5 s
window.seek=t=>{
  const D=2.6,F=.5;
  for(let i=0;i<3;i++){const s=document.getElementById('s'+i),a=t-i*D;
    s.style.opacity=i===0?(a<D?1:1-ease((a-D)/F)):(a<0?0:a<F?ease(a/F):a<D?1:1-ease((a-D)/F));
    s.querySelector('img').style.transform='scale('+(1.0+0.07*Math.min(Math.max(a/(D+F),0),1))+')';
    const tx=s.querySelector('.t');const r=ease((a-.35)/.6);tx.style.opacity=r;tx.style.transform='translateY('+(30*(1-r))+'px)';}
  const e=document.getElementById('end'),b=t-3*D;e.style.opacity=ease(b/F);
  [...e.children].forEach((c,j)=>{const r=ease((b-.3-j*.25)/.5);c.style.opacity=r;c.style.transform='translateY('+(24*(1-r))+'px)';});
  document.querySelectorAll('.bars b').forEach((x,j)=>{const st=j*D,len=j<3?D:${DUR}-3*D;x.style.width=Math.min(Math.max((t-st)/len,0),1)*100+'%';});
};
</script></body></html>`;
const postHtml = `<!doctype html><html><head>${fonts}<style>${css}</style></head><body style="width:1080px;height:1350px">
<div class="mark">GAVIOTTA <i>AGENCY</i></div><div class="s" style="opacity:1"><img src="${photo('rolls-overhead')}"><div class="sh"></div>
<div class="t" style="bottom:80px"><p class="k">Cheese rolls</p><h1>Golden and crisp.</h1><p class="ar">رقاقات بالجبنة، دهبية ومقرمشة.</p></div></div></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  await p.setContent(postHtml); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(dir, 'post.png') });
  await p.setViewportSize({ width: W, height: H });
  await p.setContent(reelHtml); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '19', '-preset', 'medium', '-movflags', '+faststart', path.join(dir, 'reel.mp4')], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < FPS * DUR; i++) {
    await p.evaluate(t => seek(t), i / FPS);
    ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 92 }));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  for (const t of [1.5, 4.0, 6.6, 9.5]) { await p.evaluate(x => seek(x), t); await p.screenshot({ path: `/tmp/claude-0/s/933326610432/scratchpad/reel-${t}.png` }); }
  await b.close(); console.log('done');
})();
