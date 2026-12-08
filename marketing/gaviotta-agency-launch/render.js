// Renders the six posts in posts.html to 1080x1350 PNGs: node render.js
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 1500 }, deviceScaleFactor: 1 });
  await p.goto('file://' + path.join(__dirname, 'posts.html'));
  await p.evaluate(async () => { await document.fonts.ready; for (const i of document.images) await i.decode().catch(() => {}); });
  for (let n = 1; n <= 6; n++) {
    await p.locator('#p' + n).screenshot({ path: path.join(__dirname, `post-${n}.png`) });
  }
  await b.close();
  console.log('done');
})();
