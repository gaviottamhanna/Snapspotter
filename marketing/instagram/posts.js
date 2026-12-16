// First 9 Instagram feed posts (1080×1350). Run: node posts.js (Playwright).
// Text and icons only: no screenshots with people, no photos we don't own.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const iv = root + '/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/';
const glyphs = require(iv + 'glyphmaps/Ionicons.json');
const font = 'data:font/ttf;base64,' + fs.readFileSync(iv + 'Fonts/Ionicons.ttf').toString('base64');
const logo = 'data:image/png;base64,' + fs.readFileSync(root + '/assets/logo.png').toString('base64');
const g = (n) => { if (!glyphs[n]) throw new Error('No icon ' + n); return '&#' + glyphs[n] + ';'; };

// theme: 'green' | 'dark' | 'light'
const P = [
  { slug: '1-brand', theme: 'green', big: true, title: 'Find your spot<br>in Lebanon', text: 'Photo spots, photographers, studios and the best light, in one app.', ar: 'كل ما تحتاجه لتصويرك في لبنان' },
  { slug: '2-what-is', theme: 'light', kicker: 'What is SnapSpotter?', title: 'Everything for your shoot', grid: [['compass-outline', 'Photo spots'], ['sunny-outline', 'Best light'], ['camera-outline', 'Photographers'], ['logo-whatsapp', 'Book on WhatsApp']], ar: 'تطبيق واحد لكل تفاصيل التصوير' },
  { slug: '3-spot-rashaya', theme: 'dark', icon: 'location-outline', kicker: 'Spot of the week', title: 'Rashaya Citadel<br>& Old Souk', list: ['Old stone, arches and mountain views', 'Best: late afternoon', 'The sun hides behind the mountains early: arrive 30 min before sunset'], ar: 'قلعة راشيا والسوق القديم' },
  { slug: '4-photographers', theme: 'green', icon: 'person-circle-outline', kicker: 'For photographers', title: 'Your page, free', list: ['Portfolio & packages', 'Prices & regions', 'Clients reach you on WhatsApp'], ar: 'صفحتك المهنية مجانًا' },
  { slug: '5-light', theme: 'dark', icon: 'partly-sunny-outline', kicker: 'Light & weather', title: 'Know the light<br>before you go', list: ['Sunrise & sunset', 'Golden & blue hour', 'Live weather & clouds', 'For every spot, every day'], ar: 'الضوء والطقس لكل مكان' },
  { slug: '6-hidden-gems', theme: 'light', icon: 'diamond-outline', kicker: 'Hidden gems', title: 'Share a secret spot,<br>earn points', list: ['50 points for every approved gem', '100 points → 10% off a shoot', '250 points → 25% off', '500 points → 50% off'], ar: 'شارك مكانًا مخفيًا واربح خصومات' },
  { slug: '7-studios-film', theme: 'green', icon: 'film-outline', kicker: 'Studios & film makers', title: 'Get booked', list: ['Studios: sessions & space rental', 'Film makers: your videos on your page', 'Mini sessions on special days'], ar: 'للاستوديوهات وصنّاع الأفلام' },
  { slug: '8-agencies', theme: 'dark', icon: 'megaphone-outline', kicker: 'Marketing agencies', title: 'Show your packages', list: ['Social media, ads, content, branding', 'Packages with prices', 'Clients choose and message you on WhatsApp'], ar: 'مكان خاص لوكالات التسويق' },
  { slug: '9-whatsapp', theme: 'light', icon: 'logo-whatsapp', kicker: 'How booking works', title: 'Book directly<br>on WhatsApp', list: ['No middleman', 'No booking fees', 'Agree on the price with the pro'], ar: 'احجز مباشرة عبر واتساب' },
];

const themes = {
  green: { bg: 'radial-gradient(circle at 50% 25%,#3a9a3f 0%,#2F7F33 50%,#1d5221 100%)', fg: '#fff', soft: 'rgba(255,255,255,.14)', line: 'rgba(255,255,255,.85)' },
  dark: { bg: 'radial-gradient(circle at 50% 20%,#24262b 0%,#111214 70%)', fg: '#fff', soft: 'rgba(47,127,51,.35)', line: '#3fa045' },
  light: { bg: '#F6F7F4', fg: '#16161D', soft: 'rgba(47,127,51,.12)', line: '#2F7F33' },
};

const html = (p) => {
  const t = themes[p.theme];
  const body = p.big
    ? `<img class="hero" src="${logo}"><h1 class="huge">${p.title}</h1><p>${p.text}</p>`
    : `${p.icon ? `<div class="icon">${g(p.icon)}</div>` : ''}<div class="kicker">${p.kicker}</div><h1>${p.title}</h1>
       ${p.grid ? `<div class="grid">${p.grid.map(([i, l]) => `<div class="cell"><span>${g(i)}</span>${l}</div>`).join('')}</div>` : ''}
       ${p.list ? `<ul>${p.list.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''}`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Ion;src:url(${font})}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;font-family:Inter,system-ui,sans-serif;color:${t.fg};background:${t.bg};display:flex;flex-direction:column;align-items:center;padding:80px 90px 70px;text-align:center}
.top{display:flex;align-items:center;gap:16px;font-weight:800;font-size:36px}
.top img{height:64px}
.hero{height:330px;margin-top:110px}
.huge{font-size:104px!important;margin-top:60px!important}
.icon{font-family:Ion;font-size:150px;margin-top:70px;width:250px;height:250px;border-radius:50%;background:${t.soft};border:5px solid ${t.line};display:flex;align-items:center;justify-content:center;color:${p.theme === 'light' ? '#2F7F33' : t.fg}}
.kicker{margin-top:56px;font-size:34px;font-weight:700;letter-spacing:3px;text-transform:uppercase;color:${p.theme === 'light' ? '#2F7F33' : p.theme === 'dark' ? '#5cc062' : t.fg};opacity:.95}
h1{margin-top:22px;font-size:84px;line-height:1.08;font-weight:800}
p{margin-top:40px;font-size:44px;line-height:1.4;opacity:.92}
ul{margin-top:44px;list-style:none;font-size:44px;line-height:1.55;text-align:left}
li{padding-left:58px;position:relative;margin-bottom:10px}
li:before{content:'';position:absolute;left:0;top:18px;width:30px;height:30px;border-radius:50%;background:${t.line}}
.grid{margin-top:60px;display:grid;grid-template-columns:1fr 1fr;gap:28px;width:100%}
.cell{background:#fff;border-radius:32px;padding:40px 20px;font-size:40px;font-weight:700;box-shadow:0 6px 24px rgba(0,0,0,.06);display:flex;flex-direction:column;align-items:center;gap:14px}
.cell span{font-family:Ion;font-size:96px;color:#2F7F33}
.ar{margin-top:auto;font-size:42px;direction:rtl;opacity:.9}
.foot{margin-top:22px;font-size:32px;font-weight:600;opacity:.7}
</style></head><body>
${p.big ? '' : `<div class="top"><img src="${logo}">SnapSpotter</div>`}
${body}
<div class="ar">${p.ar}</div><div class="foot">@snap_spotter</div>
</body></html>`;
};

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1080, height: 1350 } });
  for (const p of P) {
    await page.setContent(html(p), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(__dirname, 'posts', p.slug + '.png') });
  }
  await b.close();
})();
