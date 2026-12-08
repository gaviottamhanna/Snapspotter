// Renders the offer poster as an animated 9:16 video (frames piped to ffmpeg).
// Run: node render.js [output.mp4]   (needs Playwright + ffmpeg)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const dir = __dirname;
const out = process.argv[2] || path.join(dir, 'offer.mp4');
const FPS = 30, DUR = 12, W = 1080, H = 1920;
const S = W / 941; // poster px -> video px
const poster = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, 'poster.png')).toString('base64');
const mask = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, 'pricemask.png')).toString('base64');

// Bands in poster coordinates: [top, bottom, start time, kind]
const bands = [
  [180, 272, 0.4, 'rise'],   // GAVIOTTA STUDIOS
  [272, 354, 0.9, 'rise'],   // PHOTOSHOOT OFFER
  [354, 1100, 1.5, 'zoom'],  // $40 + 1-hour session + studio photo
  [1100, 1162, 3.3, 'rise'], // All photos edited
  [1162, 1220, 3.7, 'rise'], // 4 prints
  [1220, 1282, 4.1, 'rise'], // 1 reel
  [1282, 1346, 4.7, 'rise'], // Rashaya Al Wadi
  [1346, 1672, 5.2, 'rise'], // Book via WhatsApp
];

const html = `<!doctype html><html><head><style>
html,body{margin:0;background:#092519;width:${W}px;height:${H}px;overflow:hidden}
#stage{position:absolute;inset:0;transform-origin:50% 45%}
.l{position:absolute;left:0;top:0;width:${W}px;height:${H}px;background:url(${poster}) 0 0/${W}px auto no-repeat;opacity:0}
#shine{position:absolute;left:0;top:0;width:${W}px;height:${H}px;
  -webkit-mask:url(${mask}) 0 0/${W}px auto no-repeat;mask:url(${mask}) 0 0/${W}px auto no-repeat;mask-mode:alpha;
  background:linear-gradient(105deg,transparent 0,transparent 42%,rgba(255,250,235,.95) 50%,transparent 58%,transparent 100%) no-repeat;
  background-size:${W * 2}px ${H}px;opacity:0}
</style></head><body><div id="stage">
${bands.map((b, i) => {
  const f = 10 * S, t = b[0] * S, bo = b[1] * S;
  const m = `linear-gradient(to bottom,transparent ${t - f}px,#000 ${t + f}px,#000 ${bo - f}px,transparent ${bo + f}px)`;
  return `<div class="l" id="b${i}" style="-webkit-mask:${m};mask:${m};transform-origin:50% ${(b[0] + b[1]) / 2 * S}px"></div>`;
}).join('')}
<div id="shine"></div></div>
<script>
const bands=${JSON.stringify(bands)};
const ease=x=>1-Math.pow(1-Math.min(Math.max(x,0),1),3);
window.setT=t=>{
  bands.forEach((b,i)=>{
    const el=document.getElementById('b'+i);
    const dur=b[3]==='zoom'?1.6:0.8, p=ease((t-b[2])/dur);
    el.style.opacity=p;
    el.style.transform=b[3]==='zoom'?'scale('+(1.08-0.08*p)+')':'translateY('+(24*(1-p))+'px)';
    el.style.filter=p<1?'blur('+(6*(1-p))+'px)':'none';
  });
  // light sweep across the price, twice
  const sh=document.getElementById('shine');
  let s=-1; for(const st of [3.1,8.6]) if(t>=st&&t<st+1.2) s=(t-st)/1.2;
  sh.style.opacity=s<0?0:0.9;
  if(s>=0) sh.style.backgroundPosition=(-${W * 1.6}+${W * 1.9}*s)+'px 0';
  // slow push-in for the whole video
  document.getElementById('stage').style.transform='scale('+(1+0.035*t/${DUR})+')';
};
</script></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await page.setContent(html);
  await page.waitForTimeout(300);
  const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'slow', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'ignore', 'inherit'] });
  for (let f = 0; f < FPS * DUR; f++) {
    await page.evaluate(t => window.setT(t), f / FPS);
    ff.stdin.write(await page.screenshot({ type: 'png' }));
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('wrote', out);
})();
