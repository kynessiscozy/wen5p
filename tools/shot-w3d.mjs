import puppeteer from 'puppeteer';

const scenes = process.argv.slice(2).length ? process.argv.slice(2) : ['astro', 'horo', 'num'];
const tag = process.env.TAG || 'before';
const port = process.env.PORT || 5173;

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
         '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox'],
});

for (const scene of scenes) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 700, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://localhost:${port}/w3d-harness.html?scene=${scene}`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  // 等待场景构建 + 渲染若干帧
  await page.waitForFunction(() => {
    const el = document.querySelector('.w3d-hero canvas');
    return el && el.width > 0;
  }, { timeout: 15000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 4200));
  await page.screenshot({ path: `/home/user/shots/${tag}-${scene}.png` });
  const frames = await page.evaluate(() => {
    const b = window._w3d && window._w3d.built;
    if (!b) return null;
    const k = Object.keys(b)[0];
    return k ? b[k].frames : null;
  });
  console.log(`[${scene}] frames=${frames} errors=${errors.length ? JSON.stringify(errors.slice(0,3)) : 'none'}`);
  await page.close();
}
await browser.close();
