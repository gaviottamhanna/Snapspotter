// Instagram stories for the highlights (1080×1920). Run: node stories.js (Playwright).
// Text and icons only: no screenshots with people, no photos we don't own.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const glyphs = require(root + '/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');
const font = 'data:font/ttf;base64,' + fs.readFileSync(root + '/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf').toString('base64');
const logo = 'data:image/png;base64,' + fs.readFileSync(root + '/assets/logo.png').toString('base64');
const g = (n) => '&#' + glyphs[n] + ';';

// [highlight, icon, kicker, title, lines[], arabic, bullets?]
const S = [
  ['how-it-works', 'compass-outline', 'How it works · 1/4', 'Discover photo spots', ['Castles, beaches, old souks, valleys and hidden gems all over Lebanon.'], 'اكتشف أماكن التصوير في كل لبنان'],
  ['how-it-works', 'sunny-outline', 'How it works · 2/4', 'Catch the best light', ['Every spot shows live sunrise, sunset, golden hour and the weather.'], 'أفضل وقت للتصوير في كل مكان'],
  ['how-it-works', 'camera-outline', 'How it works · 3/4', 'Find your photographer', ['Photographers, studios, film makers, influencers and agencies, with their work and prices.'], 'مصوّرون واستوديوهات وصنّاع أفلام'],
  ['how-it-works', 'logo-whatsapp', 'How it works · 4/4', 'Book on WhatsApp', ['Talk to them directly on WhatsApp. No middleman, no booking fees.'], 'احجز مباشرة عبر واتساب'],
  ['spots', 'location-outline', 'Spots', 'Every spot, all the details', ['Best time to shoot', 'Entry price & opening hours', 'Map & directions', 'Live light & weather'], 'كل التفاصيل لكل مكان', true],
  ['spots', 'diamond-outline', 'Hidden gems', 'Know a secret spot?', ['Share a hidden gem in the app and earn 50 points.', 'Points turn into discounts.'], 'شارك مكانًا مخفيًا واربح نقاطًا'],
  ['golden-hour', 'partly-sunny-outline', 'Golden hour', 'What is golden hour?', ['The hour after sunrise and before sunset: soft, warm light that makes every photo glow.'], 'الساعة الذهبية: أجمل ضوء للصور'],
  ['golden-hour', 'moon-outline', 'Blue hour', 'And blue hour?', ['Just before sunrise and after sunset: deep blue skies and city lights.', 'SnapSpotter shows both times for every spot, every day.'], 'الساعة الزرقاء: سماء زرقاء وأضواء'],
  ['golden-hour', 'trail-sign-outline', 'Tip', 'In the mountains, come early', ['In valleys the sun hides behind the mountains before sunset. Arrive 30 minutes before.'], 'في الجبال، تعال قبل الغروب بنصف ساعة'],
  ['for-pros', 'person-circle-outline', 'For photographers & studios', 'Your page, free', ['Portfolio, packages and prices in one page.', 'Clients reach you on WhatsApp.'], 'صفحتك المهنية مجانًا'],
  ['for-pros', 'calendar-outline', 'For pros', 'Mini sessions', ['Announce short sessions on one day (Christmas, Valentine’s, graduation) and fill your spots.'], 'جلسات قصيرة في يوم واحد'],
  ['for-pros', 'pricetag-outline', 'For pros', 'Photo Shop & jobs', ['Sell your photos and equipment', 'Rent out equipment', 'Sell frames', 'Find photography jobs'], 'بيع صورك ومعداتك وابحث عن عمل', true],
  ['film-makers', 'film-outline', 'Film makers', 'A section just for film makers', ['Your own page with your videos from YouTube, Instagram, TikTok and Vimeo.'], 'قسم خاص لصنّاع الأفلام'],
  ['film-makers', 'videocam-outline', 'Film makers', 'Get found for your next project', ['Weddings, ads, music videos, short films: clients find you and contact you on WhatsApp.'], 'يجدك العملاء ويتواصلون معك'],
  ['agencies', 'megaphone-outline', 'Agencies', 'Marketing agencies, welcome', ['Social media, ads, content, branding: show your services on SnapSpotter.'], 'مكان خاص لوكالات التسويق'],
  ['agencies', 'albums-outline', 'Agencies', 'Show your packages', ['Add your packages with prices and what’s included. Clients pick one and message you on WhatsApp.'], 'اعرض باقاتك وأسعارك'],
  ['faq', 'help-circle-outline', 'FAQ', 'Is SnapSpotter free?', ['Yes, browsing and booking are free.', 'Pros start with a free page; paid plans are optional.'], 'هل التطبيق مجاني؟ نعم'],
  ['faq', 'chatbubbles-outline', 'FAQ', 'Do I pay in the app?', ['No. You agree on the price and book directly with the photographer on WhatsApp.'], 'الحجز والدفع مباشرة عبر واتساب'],
  ['faq', 'phone-portrait-outline', 'FAQ', 'When can I download it?', ['Coming soon on Android & iPhone, in English and Arabic.', 'Follow us to be the first to know.'], 'قريبًا على أندرويد وآيفون'],
];

const html = ([, icon, kicker, title, lines, ar, bullets]) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Ion;src:url(${font})}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1920px;font-family:Inter,system-ui,sans-serif;color:#fff;
 background:radial-gradient(circle at 50% 30%,#3a9a3f 0%,#2F7F33 45%,#1d5221 100%);display:flex;flex-direction:column;align-items:center;padding:140px 90px 120px}
.logo{height:150px}
.brand{font-weight:800;font-size:44px;margin-top:18px;letter-spacing:.5px}
.icon{font-family:Ion;font-size:230px;line-height:1;margin-top:150px;width:380px;height:380px;border-radius:50%;background:rgba(255,255,255,.12);border:6px solid rgba(255,255,255,.85);display:flex;align-items:center;justify-content:center}
.kicker{margin-top:90px;font-size:38px;font-weight:600;opacity:.85;text-transform:uppercase;letter-spacing:3px}
h1{margin-top:26px;font-size:92px;line-height:1.08;font-weight:800;text-align:center}
p{margin-top:40px;font-size:46px;line-height:1.4;text-align:center;opacity:.95}
ul{margin-top:44px;list-style:none;font-size:48px;line-height:1.75}
li:before{content:'✓  ';font-weight:800}
.ar{margin-top:48px;font-size:46px;direction:rtl;font-family:'Noto Sans Arabic','Noto Naskh Arabic',sans-serif;opacity:.9}
.foot{margin-top:auto;font-size:38px;font-weight:600;opacity:.85}
</style></head><body>
<img class="logo" src="${logo}"><div class="brand">SnapSpotter</div>
<div class="icon">${g(icon)}</div>
<div class="kicker">${kicker}</div><h1>${title}</h1>
${bullets ? `<ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : lines.map((l) => `<p>${l}</p>`).join('')}
<div class="ar">${ar}</div>
<div class="foot">@snap_spotter · Coming soon</div>
</body></html>`;

(async () => {
  for (const s of S) if (!glyphs[s[1]]) throw new Error('No icon ' + s[1]);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  const n = {};
  for (const s of S) {
    n[s[0]] = (n[s[0]] || 0) + 1;
    await p.setContent(html(s), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(__dirname, 'stories', `${s[0]}-${n[s[0]]}.png`) });
  }
  await b.close();
})();
