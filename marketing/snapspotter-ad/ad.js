// SnapSpotter social ad (features): 1080x1920, 30 fps, 38 beats at 116 BPM (about 19.7 s), original music (music.py).
// No photos of people: only the app's own screens and feature cards drawn with the app's texts and colours.
// Run: python3 music.py music.wav && node ad.js            -> snapspotter-ad.mp4
// Stills only: STILLS=2,6,10.5,14.5,18.5,22.5,26.5,30.5,35 node ad.js   -> still-<beat>.jpg
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const dir = __dirname, FPS = 30, B = 60 / 116, BEATS = 38, DUR = BEATS * B, W = 1080, H = 1920;
const img = f => 'data:image/' + (f.endsWith('.png') ? 'png' : 'jpeg') + ';base64,' + fs.readFileSync(path.join(dir, 'assets', f)).toString('base64');
const ic = (d, c = '#2F7F33', s = 34) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const I = {
  pin: '<path d="M12 21s7-7.6 7-12a7 7 0 0 0-14 0c0 4.4 7 12 7 12z"/><circle cx="12" cy="9" r="2.6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  sunset: '<path d="M17 18a5 5 0 0 0-10 0M12 9V2M4.2 10.2l1.4 1.4M1 18h2M21 18h2M18.4 11.6l1.4-1.4M23 22H1M16 5l-4 4-4-4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  img: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/>',
  cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3.5"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  brief: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  wa: '<path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z"/>',
};
const ION = 'data:font/ttf;base64,' + fs.readFileSync(path.join(dir, '../../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf')).toString('base64');
const FEATURES = 7;
const html = `<!doctype html><html><head><style>
*{margin:0;box-sizing:border-box}
@font-face{font-family:Ion;src:url(${ION})}
.store{position:absolute;top:1380px;width:400px;height:120px;border-radius:28px;background:#16161D;color:#fff;display:flex;align-items:center;justify-content:center;gap:18px;font:700 40px "Inter"}
.store b{font:400 60px Ion}
.store span{display:flex;flex-direction:column;line-height:1}
.store small{font:500 22px "Inter";opacity:.8;margin-bottom:6px}
body{width:${W}px;height:${H}px;overflow:hidden;position:relative;background:#173f1b;font-family:"Inter",sans-serif;color:#16161D}
.full{position:absolute;inset:0}
#bg{background:radial-gradient(120% 80% at 50% 0%,#3f9a44 0%,#2F7F33 35%,#173f1b 100%)}
#bg::after{content:"";position:absolute;inset:0;background:radial-gradient(circle at 50% 120%,rgba(216,183,88,.22),transparent 55%)}
.scene{position:absolute;inset:0;opacity:0}
.head{position:absolute;left:60px;right:60px;top:170px;text-align:center;color:#fff;font:800 86px/1.06 "Inter Display";letter-spacing:-.025em;will-change:transform}
.head small{display:block;font:600 34px/1.3 "Inter";letter-spacing:0;color:rgba(255,255,255,.84);margin-top:24px}
.num{display:inline-block;font:700 26px "Inter";letter-spacing:.2em;color:#fff;background:rgba(255,255,255,.16);border-radius:999px;padding:10px 22px;margin-bottom:28px}
.card{position:absolute;left:70px;top:640px;width:940px;border-radius:44px;overflow:hidden;background:#fff;box-shadow:0 40px 90px rgba(0,0,0,.45),0 0 0 10px rgba(255,255,255,.12);will-change:transform}
.card.shot img{display:block;width:1564px;transform-origin:0 0;will-change:transform}
.ui{padding:52px 50px}
.h3{font:800 46px "Inter";letter-spacing:-.01em}
.mut{color:#6B6B78;font:500 30px/1.35 "Inter"}
.row{display:flex;align-items:center;gap:28px}
.ibox{width:84px;height:84px;border-radius:24px;background:#EAF4EA;display:grid;place-items:center;flex:none}
.chip{position:absolute;display:flex;align-items:center;gap:12px;background:#fff;color:#16161D;border-radius:999px;padding:18px 34px 18px 22px;font:700 36px "Inter";box-shadow:0 18px 40px rgba(0,0,0,.35);opacity:0;white-space:nowrap;left:50%;z-index:4}
.chip span{font-weight:500;color:#6B6B78}
.pop{opacity:0;will-change:transform}
.sbar{display:flex;align-items:center;gap:20px;background:#F6F6F8;border-radius:999px;padding:26px 34px;font:500 42px "Inter"}
.caret{display:inline-block;width:4px;height:46px;background:#2F7F33;margin-left:3px;vertical-align:-8px}
.res{margin-top:40px;display:flex;gap:32px;align-items:center}
.res img{width:220px;height:220px;border-radius:30px;object-fit:cover}
.tag{display:inline-block;background:#EAF4EA;color:#24622A;border-radius:999px;padding:10px 22px;font:700 28px "Inter";margin-top:16px}
.days{display:flex;gap:14px;margin:30px 0 34px}
.days b{font:600 28px "Inter";padding:12px 24px;border-radius:999px;border:2px solid #E4E4E9;color:#16161D}
.days b.on{background:#16161D;color:#fff;border-color:#16161D}
.comp{width:210px;height:210px;border-radius:50%;border:4px solid #E4E4E9;position:relative;flex:none}
.comp .n{position:absolute;top:10px;left:0;right:0;text-align:center;font:800 26px "Inter";color:#6B6B78}
.comp .sun{position:absolute;width:46px;height:46px;border-radius:50%;background:#D8B758;box-shadow:0 0 24px #D8B758;left:78px;top:78px}
.tip{background:#FBF5E3;color:#8A6A1F;border-radius:22px;padding:20px 26px;font:600 29px/1.35 "Inter";margin-top:18px}
.times{margin-top:34px;border-top:2px solid #E4E4E9}
.times .row{justify-content:space-between;padding:22px 0;border-bottom:2px solid #E4E4E9;font:600 32px "Inter"}
.times .row span{display:flex;align-items:center;gap:18px}
.times .row b{font-weight:800}
.fc{display:flex;justify-content:space-between;margin-top:28px;font:600 28px "Inter";color:#6B6B78}
.gem{background:#2F7F33;color:#fff;border-radius:30px;padding:36px 40px;display:flex;align-items:center;gap:30px}
.gem .pl{width:84px;height:84px;border-radius:50%;background:rgba(255,255,255,.22);display:grid;place-items:center}
.pts{text-align:center;margin:44px 0 10px}
.pts b{display:block;font:800 120px "Inter Display";letter-spacing:-.03em;color:#2F7F33;line-height:1}
.tiers{display:flex;gap:18px;margin-top:30px}
.tiers div{flex:1;border:3px solid #E4E4E9;border-radius:26px;padding:22px 10px;text-align:center;font:700 30px "Inter";color:#6B6B78}
.tiers div b{display:block;font:800 46px "Inter";color:#16161D}
.tiers div.on{border-color:#D8B758;background:#FBF5E3}
.code{margin-top:30px;border:3px dashed #2F7F33;border-radius:26px;padding:24px;text-align:center;font:800 40px "Inter";color:#24622A;letter-spacing:.02em}
.lrow{display:flex;align-items:center;gap:28px;padding:30px 0;border-top:2px solid #E4E4E9}
.lrow .t{flex:1}
.lrow .t b{display:block;font:700 36px "Inter";margin-bottom:6px}
.jobrole{display:inline-block;background:#EAF4EA;color:#24622A;border-radius:999px;padding:8px 18px;font:700 24px "Inter";margin-bottom:10px}
.wa{display:flex;align-items:center;justify-content:center;gap:14px;background:#22AE3E;color:#fff;border-radius:22px;padding:22px;font:700 32px "Inter";margin-top:6px}
.dots{position:absolute;left:0;right:0;bottom:120px;display:flex;justify-content:center;gap:16px}
.dots i{width:16px;height:16px;border-radius:50%;background:rgba(255,255,255,.3)}
.dots i.on{background:#fff;width:46px;border-radius:999px}
#tap{position:absolute;width:120px;height:120px;border-radius:50%;border:8px solid #fff;z-index:5;opacity:0;left:-60px;top:-60px}
.white{background:#fff;text-align:center;opacity:0}
.logo{position:absolute;left:50%;width:320px;margin-left:-160px;will-change:transform}
.brand{position:absolute;left:0;right:0;font:800 132px "Inter Display";letter-spacing:-.035em}
.brand i{font-style:normal;color:#2F7F33}
.line{position:absolute;left:80px;right:80px;font:600 54px/1.25 "Inter";color:#4a4a55}
.pill{position:absolute;left:50%;margin-left:-330px;width:660px;white-space:nowrap;border:3px solid #2F7F33;color:#24622A;border-radius:999px;padding:22px 0;font:700 36px "Inter"}
.small{position:absolute;left:0;right:0;font:600 32px "Inter";color:#8b8b96}
#flash{background:#fff;opacity:0;z-index:50}
</style></head><body>
<div class="full" id="bg"></div>

<div class="full white" id="intro">
  <img class="logo" id="ilogo" style="top:470px" src="${img('logo.png')}">
  <div class="brand pop" id="ibrand" style="top:1000px">Snap<i>Spotter</i></div>
  <div class="line pop" id="iline" style="top:1190px">Everything for your shoot in Lebanon, in one app.</div>
</div>

<div class="scene" id="s0">
  <div class="head"><span class="num">01</span><br>Discover photo spots<small>Beaches, mountains, old streets and hidden gems across Lebanon</small></div>
  <div class="card shot" id="c0" style="height:842px"><img id="i0" src="${img('explore.jpg')}"></div>
  <div class="chip" id="chip0" style="top:1540px">${ic(I.pin)}Qadisha Valley <span>· North</span></div>
</div>

<div class="scene" id="s1">
  <div class="head"><span class="num">02</span><br>Search the way you type<small>Arabizi, Arabic and typos understood</small></div>
  <div class="card ui" id="c1">
    <div class="sbar">${ic(I.search, '#6B6B78', 44)}<span id="typed"></span><span class="caret" id="caret"></span></div>
    <div class="res pop" id="res1"><img src="${img('anjar.jpg')}"><div><div class="h3">Anjar Umayyad City</div><div class="mut">Zahle · Heritage</div><div class="tag">3anjar → Anjar</div></div></div>
  </div>
</div>

<div class="scene" id="s2">
  <div class="head"><span class="num">03</span><br>Catch the best light<small>Golden hour, sunset and weather for every place</small></div>
  <div class="card ui" id="c2">
    <div class="h3">Light and weather</div>
    <div class="days"><b class="on">Today</b><b>Sun</b><b>Mon</b><b>Tue</b><b>Wed</b></div>
    <div class="row" style="align-items:flex-start;gap:36px">
      <div class="comp"><div class="n">N</div><div class="sun" id="sundot"></div></div>
      <div><div class="h3" style="font-size:40px">Sun in the south-west, low</div><div class="tip">Golden light: warm and soft, long shadows.</div></div>
    </div>
    <div class="times">
      <div class="row pop" id="t0"><span>${ic(I.sun, '#D8B758')}Golden hour (evening)</span><b>3:52 – 4:29</b></div>
      <div class="row pop" id="t1"><span>${ic(I.sunset, '#D98B1A')}Sunset</span><b>4:29</b></div>
      <div class="row pop" id="t2"><span>${ic(I.moon, '#3B6FD8')}Blue hour (evening)</span><b>4:29 – 4:54</b></div>
    </div>
    <div class="fc"><span>Clear sky</span><span>18° / 9°</span><span>Rain 0%</span><span>Wind 9 km/h</span></div>
  </div>
</div>

<div class="scene" id="s3">
  <div class="head"><span class="num">04</span><br>Book on WhatsApp<small>Photographers, studios and creators. No booking fees.</small></div>
  <div class="card shot" id="c3" style="height:877px"><img id="i3" src="${img('studio.jpg')}"></div>
  <div id="tap"></div>
</div>

<div class="scene" id="s4">
  <div class="head"><span class="num">05</span><br>Share hidden gems<small>Earn points, get discounts on shoots and studios</small></div>
  <div class="card ui" id="c4">
    <div class="gem"><div class="pl">${ic(I.plus, '#fff', 44)}</div><div><div class="h3" style="color:#fff">Share a hidden gem</div><div style="font:600 32px Inter;opacity:.9;margin-top:6px">Earn 50 points</div></div></div>
    <div class="pts"><b id="pnum">0</b><span class="mut">points</span></div>
    <div class="tiers"><div id="tr0"><b>10%</b>100 points</div><div id="tr1"><b>25%</b>250 points</div><div id="tr2"><b>50%</b>500 points</div></div>
    <div class="code pop" id="code">25% off · Photo session</div>
  </div>
</div>

<div class="scene" id="s5">
  <div class="head"><span class="num">06</span><br>Photo Shop<small>Buy and sell photos. Buy, sell or rent gear.</small></div>
  <div class="card ui" id="c5">
    <div class="h3" style="font-size:54px">Photo Shop</div>
    <div class="mut" style="margin:14px 0 26px">Everything is agreed with the other person on WhatsApp.</div>
    <div class="lrow pop" id="r0"><div class="ibox">${ic(I.img, '#2F7F33', 44)}</div><div class="t"><b>Sell photos</b><span class="mut">Photos of Lebanon from local photographers and studios</span></div>${ic(I.chev, '#6B6B78', 40)}</div>
    <div class="lrow pop" id="r1"><div class="ibox">${ic(I.cam, '#2F7F33', 44)}</div><div class="t"><b>Sell equipment</b><span class="mut">Cameras, lenses, lights, drones and more, new or used</span></div>${ic(I.chev, '#6B6B78', 40)}</div>
    <div class="lrow pop" id="r2"><div class="ibox">${ic(I.cal, '#2F7F33', 44)}</div><div class="t"><b>Rent equipment</b><span class="mut">Rent cameras, lenses, lights and drones by the day</span></div>${ic(I.chev, '#6B6B78', 40)}</div>
  </div>
</div>

<div class="scene" id="s6">
  <div class="head"><span class="num">07</span><br>Find photography jobs<small>Second shooters, assistants, editors</small></div>
  <div class="card ui" id="c6">
    <div class="h3" style="font-size:54px">Open jobs</div>
    <div class="mut" style="margin:14px 0 26px">Studios and photographers post work here.</div>
    <div class="lrow pop" id="j0"><div class="ibox">${ic(I.brief, '#2F7F33', 44)}</div><div class="t"><span class="jobrole">Photographer</span><b>Second shooter for a wedding</b><span class="mut">A studio · Mount Lebanon</span></div></div>
    <div class="lrow pop" id="j1"><div class="ibox">${ic(I.brief, '#2F7F33', 44)}</div><div class="t"><span class="jobrole">Photo editor</span><b>Editor for a busy season</b><span class="mut">A photographer · Beirut</span></div></div>
    <div class="wa pop" id="jwa">${ic(I.wa, '#fff', 40)}Answer on WhatsApp</div>
  </div>
</div>

<div class="dots" id="dots">${'<i></i>'.repeat(FEATURES)}</div>

<div class="full white" id="end">
  <img class="logo" id="elogo" style="top:400px" src="${img('logo.png')}">
  <div class="brand pop" id="ebrand" style="top:930px">Snap<i>Spotter</i></div>
  <div class="line pop" id="eline" style="top:1110px">Find your spot in Lebanon.</div>
  <div class="pill pop" id="epill" style="top:1240px">Download now, it's free</div>
  <div class="store pop" id="eios" style="left:120px"><b>&#62424;</b><span><small>Download on the</small>App Store</span></div>
  <div class="store pop" id="eand" style="left:560px"><b>&#62454;</b><span><small>Get it on</small>Google Play</span></div>
  <div class="small pop" id="elang" style="top:1580px">In English and Arabic</div>
</div>
<div class="full" id="flash"></div>
<script>
const B=${B},C=x=>x<0?0:x>1?1:x,E=x=>{x=C(x);return 1-Math.pow(1-x,3)},S=x=>{x=C(x);return x*x*(3-2*x)};
const back=x=>{x=C(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const $=id=>document.getElementById(id), lerp=(a,b,k)=>a+(b-a)*k;
const up=(id,b,s,d=0.6,dy=36)=>{const r=E((b-s)/d),el=$(id);el.style.opacity=r;el.style.translate='0 '+(dy*(1-r))+'px';};
const popS=(id,b,s,extra='')=>{const el=$(id);el.style.opacity=C((b-s)/0.25);el.style.transform=extra+' scale('+Math.max(back((b-s)/0.55),0)+')';};
const START=4, LEN=4; // feature i runs from beat START+i*LEN for LEN beats
window.seek=t=>{
  const b=t/B;
  // intro 0-4: white card with the logo, wiped up on beat 3.5-4 to show the green
  $('intro').style.opacity=b<4.05?1:0;
  const lg=back((b-0.1)/0.8); $('ilogo').style.transform='scale('+Math.max(lg,0)+') rotate('+(-8*(1-C((b-0.1)/0.8)))+'deg)';
  up('ibrand',b,0.7); up('iline',b,1.2);
  const w=E((b-3.45)/0.55); $('intro').style.clipPath='inset(0 0 '+(100*w)+'% 0)';
  // features: card slides in from the right and out to the left on each 4-beat change
  for(let i=0;i<7;i++){
    const s=START+i*LEN, a=b-s, sc=$('s'+i), c=$('c'+i), hd=sc.querySelector('.head');
    sc.style.opacity=(a>-0.6&&a<LEN+0.05)?1:0;
    const inn=E((a+0.25)/0.75), out=S((a-(LEN-0.35))/0.4);
    if(i===0&&a<1){ const r=E((a-0.05)/0.8); c.style.transform='translateY('+(300*(1-r))+'px)'; c.style.opacity=C((a+0.1)/0.4); }
    else { c.style.opacity=1; c.style.transform='translateX('+(1150*(1-inn)-1150*out)+'px) rotate('+(4*(1-inn)-4*out)+'deg)'; }
    const hr=E(a/0.6); hd.style.opacity=hr*(1-out); hd.style.transform='translateY('+(40*(1-hr)-50*out)+'px)';
  }
  // 01 explore: zoom into Hidden Gems
  { const a=b-START, zk=E((a-1.1)/1.2), sc=lerp(940/1564,1.3,zk), fx=lerp(782,lerp(980,1060,S((a-2)/2)),zk), fy=lerp(700,1110,zk);
    $('i0').style.transform='translate('+(470-fx*sc)+'px,'+(421-fy*sc)+'px) scale('+sc+')';
    popS('chip0',b,START+2.2,'translateX(-50%)'); if(b>START+LEN-0.35) $('chip0').style.opacity=0; }
  // 02 search typing "3anjar", then the Anjar result
  { const a=b-(START+LEN), word='3anjar', n=Math.floor(C((a-0.4)/1.1)*word.length+0.0001);
    $('typed').textContent=word.slice(0,n); $('caret').style.opacity=(a<1.6||Math.floor(b*2)%2===0)?1:0; up('res1',b,START+LEN+1.7,0.6,50); }
  // 03 light: sun moves to the south-west, times appear
  { const s=START+2*LEN, k=E((b-s-0.4)/1.6), ang=lerp(150,232,k)*Math.PI/180, r=72;
    $('sundot').style.transform='translate('+(Math.sin(ang)*r)+'px,'+(-Math.cos(ang)*r)+'px)';
    ['t0','t1','t2'].forEach((id,j)=>up(id,b,s+1.2+j*0.35,0.5,24)); }
  // 04 book: tap on "Book on WhatsApp" (source y ~1062)
  { const s=START+3*LEN, ss=940/1564, zz=1+0.04*S((b-s)/4);
    $('i3').style.transform='scale('+(ss*zz)+')';
    $('c3').style.scale=1-0.03*Math.sin(Math.PI*C((b-s-1.6)/0.5));
    const tp=C((b-s-1.5)/0.9),tap=$('tap'); tap.style.opacity=b>s+1.5&&b<s+2.4?(1-tp)*0.95:0;
    tap.style.transform='translate('+(70+782*ss*zz)+'px,'+(640+1062*ss*zz)+'px) scale('+(0.4+1.6*tp)+')'; }
  // 05 gems: points count up to 250, tier lights up, code appears
  { const s=START+4*LEN, k=E((b-s-0.6)/1.6), p=Math.round(250*k/50)*50;
    $('pnum').textContent=p; ['tr0','tr1','tr2'].forEach((id,j)=>$(id).className=(j===1&&p>=250)||(j===0&&p>=100&&p<250)?'on':'');
    popS('code',b,s+2.4); }
  // 06 shop rows, 07 jobs rows
  { const s=START+5*LEN; ['r0','r1','r2'].forEach((id,j)=>up(id,b,s+0.6+j*0.35,0.5,30)); }
  { const s=START+6*LEN; ['j0','j1'].forEach((id,j)=>up(id,b,s+0.6+j*0.35,0.5,30)); popS('jwa',b,s+1.6); }
  // progress dots
  const fi=Math.floor((b-START)/LEN); $('dots').style.opacity=b>=START&&b<START+7*LEN?1:0;
  [...$('dots').children].forEach((d,j)=>d.className=j===fi?'on':'');
  // end card on beat 32
  const es=START+7*LEN; $('end').style.opacity=b>=es?1:0;
  $('flash').style.opacity=b>=es-0.15&&b<es+0.5?(b<es?(b-es+0.15)/0.15:1-S((b-es)/0.5)):0;
  const el=back((b-es-0.1)/0.8); $('elogo').style.transform='scale('+Math.max(el,0)+') rotate('+(-8*(1-C((b-es-0.1)/0.8)))+'deg)';
  up('ebrand',b,es+0.6); up('eline',b,es+1.0); up('epill',b,es+1.4); up('eios',b,es+1.7); up('eand',b,es+1.9); up('elang',b,es+2.2);
};
</script></body></html>`;
(async () => {
  const br = await chromium.launch();
  const p = await br.newPage({ viewport: { width: W, height: H } });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) await i.decode(); });
  if (process.env.STILLS) {
    for (const bt of process.env.STILLS.split(',').map(Number)) {
      await p.evaluate(t => seek(t), bt * B);
      await p.screenshot({ path: path.join(dir, `still-${bt}.jpg`), type: 'jpeg', quality: 85 });
    }
    await br.close(); return console.log('stills done');
  }
  const tmp = path.join(dir, 'render-tmp.mp4'), out = path.join(dir, 'snapspotter-ad.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-', '-i', path.join(dir, 'music.wav'),
    '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '17', '-preset', 'veryfast', '-r', String(FPS),
    '-af', 'loudnorm=I=-14:TP=-1.5,aresample=48000', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-shortest', '-movflags', '+faststart', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  const frames = Math.round(DUR * FPS);
  for (let i = 0; i < frames; i++) {
    await p.evaluate(t => seek(t), i / FPS);
    ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 92 }));
  }
  ff.stdin.end();
  const code = await new Promise(r => ff.on('close', r));
  await br.close();
  if (code !== 0) throw new Error('ffmpeg failed ' + code);
  fs.renameSync(tmp, out); console.log('done', frames, 'frames ->', out);
})();
