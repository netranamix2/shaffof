import puppeteer from 'puppeteer-core';
import fs from 'fs';
const [,, url, outDir, mode, ...rest] = process.argv;
fs.mkdirSync(outDir, {recursive:true});
const browser = await puppeteer.launch({browser:'firefox', executablePath:'/usr/bin/firefox', headless:true, args:['--width=1920','--height=1080']});
const page = await browser.newPage();
await page.setViewport({width:1920, height:1080, deviceScaleFactor:1});
await page.goto(url, {waitUntil:'load'});
await page.evaluate(() => window.ready);
const times = mode === 'stills' ? rest.map(Number) : Array.from({length: Math.round(Number(rest[0])*30)}, (_, i) => i/30);
let i = 0;
for (const t of times) {
  await page.evaluate(async t => { window.render(t); await Promise.all([...document.images].map(i => i.complete && i.naturalWidth ? 0 : i.decode().catch(() => 0))); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, t);
  const name = mode === 'stills' ? `t${t.toFixed(2)}.png` : `f${String(i).padStart(4,'0')}.png`;
  await page.screenshot({path: `${outDir}/${name}`, clip:{x:0,y:0,width:1920,height:1080}});
  i++;
  if (mode !== 'stills' && i % 60 === 0) console.log(i);
}
await browser.close();
