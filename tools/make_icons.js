// Renders the home-screen and favicon PNGs from the SVG masters in icons/ (and favicon.ico from favicon.svg).
// Run from the repo root after editing an SVG: node tools/make_icons.js   (needs Playwright's Chromium)
const { chromium } = require('playwright');
const { readFileSync, writeFileSync } = require('node:fs');

(async () => {
const jobs = [
  ['icons/icon.svg', 'icon-512.png', 512],           // lock screen / media artwork (app.js) and manifest "any"
  ['icons/icon.svg', 'icons/icon-192.png', 192],
  ['icons/icon.svg', 'icons/apple-touch-icon.png', 180],
  ['icons/maskable.svg', 'icons/maskable-512.png', 512],
  ['icons/maskable.svg', 'icons/maskable-192.png', 192],
];
const browser = await chromium.launch();
const page = await browser.newPage();
const render = async (svg, size) => {
  const uri = 'data:image/svg+xml;base64,' + readFileSync(svg).toString('base64');
  await page.setViewportSize({ width: size, height: size });
  // opaque white under the art, so a PNG never carries an alpha channel iOS would turn black
  await page.setContent(`<style>html,body{margin:0;background:#fff}img{display:block}</style><img src="${uri}" width="${size}" height="${size}">`);
  await page.waitForFunction(() => document.images[0].complete);
  return page.screenshot({ type: 'png', omitBackground: false });
};
for (const [svg, out, size] of jobs) { writeFileSync(out, await render(svg, size)); console.log(out, size); }
// favicon.ico for browsers and crawlers that only ask for /favicon.ico: PNG entries in an ICO wrapper.
// Rendered with a transparent background so the rounded corners of favicon.svg stay rounded.
const ico = [];
for (const s of [16, 32, 48]) {
  const uri = 'data:image/svg+xml;base64,' + readFileSync('favicon.svg').toString('base64');
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<style>html,body{margin:0;background:transparent}img{display:block}</style><img src="${uri}" width="${s}" height="${s}">`);
  await page.waitForFunction(() => document.images[0].complete);
  ico.push([s, await page.screenshot({ type: 'png', omitBackground: true })]);
}
const head = Buffer.alloc(6 + 16 * ico.length);
head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(ico.length, 4);
let off = head.length;
ico.forEach(([s, png], i) => {
  const o = 6 + 16 * i;
  head.writeUInt8(s, o); head.writeUInt8(s, o + 1); head.writeUInt16LE(1, o + 4); head.writeUInt16LE(32, o + 6);
  head.writeUInt32LE(png.length, o + 8); head.writeUInt32LE(off, o + 12); off += png.length;
});
writeFileSync('icons/favicon-32.png', ico[1][1]);
writeFileSync('favicon.ico', Buffer.concat([head, ...ico.map(x => x[1])]));
console.log('icons/favicon-32.png 32');
console.log('favicon.ico', ico.map(x => x[0]).join(','));
await browser.close();
})();
