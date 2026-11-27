// Screenshot a page in a private headless browser (WebGL via SwiftShader), and report console errors.
// Each call launches its own browser, so several agents can use it at once without interfering.
//
//   node scripts/shot.mjs <url-or-hash> <out.png> [--width 1440] [--height 900] [--wait 2500]
//        [--click "css selector"]... [--after ms-to-wait-after-each-click] [--drag x1,y1,x2,y2] [--full]
//
// <url-or-hash> may be a full URL or just a hash such as "#/figure/systolic-2x2-trace"
// (resolved against http://localhost:5199/). Exit code 1 if the page logged errors.
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const positional = [];
const opts = { width: 1440, height: 900, wait: 2500, clicks: [], drag: null, full: false, after: 600 };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '--width') opts.width = Number(args[++i]);
  else if (a === '--height') opts.height = Number(args[++i]);
  else if (a === '--wait') opts.wait = Number(args[++i]);
  else if (a === '--click') opts.clicks.push(args[++i]);
  else if (a === '--drag') opts.drag = args[++i].split(',').map(Number);
  else if (a === '--full') opts.full = true;
  else if (a === '--after') opts.after = Number(args[++i]);
  else positional.push(a);
}
const [target, out] = positional;
if (!target || !out) {
  console.error('usage: node scripts/shot.mjs <url-or-hash> <out.png> [options]');
  process.exit(2);
}
const url = target.startsWith('http') ? target : `http://localhost:5199/${target.startsWith('#') ? target : `#${target}`}`;

const browser = await chromium.launch({
  channel: 'chromium',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: opts.width, height: opts.height } });
const problems = [];
page.on('console', (m) => {
  if (m.type() === 'error') problems.push(`console.error: ${m.text()}`);
});
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));

await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(opts.wait);
for (const sel of opts.clicks) {
  await page.locator(sel).first().click();
  await page.waitForTimeout(opts.after);
}
if (opts.drag) {
  const [x1, y1, x2, y2] = opts.drag;
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 15 });
  await page.mouse.up();
  await page.waitForTimeout(800);
}
await page.screenshot({ path: out, fullPage: opts.full });
const webgl = await page.evaluate(() => {
  const c = document.querySelector('canvas');
  if (!c) return 'no canvas';
  return c.getContext('webgl2') || c.getContext('webgl') ? 'canvas present' : 'canvas without context';
});
await browser.close();

console.log(`saved ${out} (${opts.width}x${opts.height}) ${webgl}`);
for (const p of problems) console.log(p);
process.exit(problems.length ? 1 : 0);
