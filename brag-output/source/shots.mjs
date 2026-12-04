// Capture real Shaffof pages (mock mode). mode=collect: dump visible Russian strings per shot.
// mode=shoot: replace strings with Uzbek (dict + regex rules) and screenshot each shot at 2x.
import puppeteer from 'puppeteer-core';
import fs from 'fs';
const mode = process.argv[2] || 'collect';
const only = process.argv[3] ? process.argv[3].split(',') : null;
const BASE = 'http://localhost:3123';
const sleep = ms => new Promise(r => setTimeout(r, ms));

const clickText = (txt, sel = 'button,a,[role=tab],div,span') => async p => {
  await p.evaluate((txt, sel) => {
    const els = [...document.querySelectorAll(sel)].filter(e => e.textContent.trim().startsWith(txt));
    els.sort((a, b) => a.textContent.length - b.textContent.length);
    els[0]?.click();
  }, txt, sel);
  await sleep(1500);
};
const yOf = (txt) => async p => p.evaluate(txt => {
  const el = [...document.querySelectorAll('h1,h2,h3,div,span')].filter(e => e.textContent.trim() === txt)[0];
  return el ? el.getBoundingClientRect().top + window.scrollY : 0;
}, txt);

export const SHOTS = [
  { id: 'landing_hero', url: '/', y: 0, h: 1080 },
  { id: 'landing_layers', url: '/', yFn: yOf('Четыре группы улик'), dy: -140, h: 1080 },
  { id: 'landing_road', url: '/', yFn: yOf('Три этапа'), dy: -160, h: 1080 },
  { id: 'landing_gap', url: '/', yFn: yOf('Цену заказчика проверяют.'), dy: -160, h: 1080 },
  { id: 'alerts_top', url: '/alerts', y: 0, h: 1080 },
  { id: 'alerts_list', url: '/alerts', y: 560, h: 1293 },
  { id: 'tender_top', url: '/tenders/497687', y: 0, h: 1080 },
  { id: 'tender_evidence', url: '/tenders/497687', y: 700, h: 1500 },
  { id: 'tender_bids', url: '/tenders/497687', act: [clickText('Ставки', 'button,[role=tab]')], y: 700, h: 1300 },
  { id: 'tender_flag', url: '/tenders/497687', act: [clickText('Отметить', 'button')], y: 0, h: 1080 },
  { id: 'groups_list', url: '/groups', y: 0, h: 1080 },
  { id: 'group_top', url: '/groups/g_44', y: 0, h: 1080 },
  { id: 'group_rot', url: '/groups/g_44', y: 880, h: 1000 },
  { id: 'company', url: '/companies/inn:307834024', y: 0, h: 1080 },
  { id: 'market', url: '/market', y: 0, h: 1080 },
  { id: 'market_cat', url: '/market', y: 900, h: 1080 },
  { id: 'documents', url: '/documents', act: [clickText('Заявки одного автора', 'div,button,label')], y: 0, h: 1600 },
  { id: 'dossiers', url: '/dossiers', y: 0, h: 1080 },
  { id: 'dossier', url: '/dossiers/d_26', y: 0, h: 2000 },
  { id: 'validation', url: '/validation', y: 0, h: 1080 },
  { id: 'model', url: '/model', y: 0, h: 1355 },
  { id: 'sources', url: '/sources', y: 0, h: 1080 },
];

const b = await puppeteer.launch({ browser: 'firefox', executablePath: '/usr/bin/firefox', headless: true });
const p = await b.newPage();
await p.evaluateOnNewDocument(() => {
  const tx = s => typeof s === 'string' ? s.replace(/Компания/g, 'Kompaniya').replace(/Заказчик/g, 'Buyurtmachi') : s;
  const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { return f.call(this, tx(t), ...a); };
  const g = CanvasRenderingContext2D.prototype.measureText; CanvasRenderingContext2D.prototype.measureText = function (t) { return g.call(this, tx(t)); };
});
await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: mode === 'shoot' ? 2 : 1 });
await p.goto(BASE + '/sources', { waitUntil: 'networkidle0' });
await p.evaluate(() => { localStorage.setItem('tracer.lang', 'uz'); localStorage.setItem('tracer.demoMask', '1'); localStorage.setItem('shaffof.tour.done', '1'); });

const dict = mode === 'shoot' ? JSON.parse(fs.readFileSync('../uz.json', 'utf8')) : {};
const rules = mode === 'shoot' ? JSON.parse(fs.readFileSync('../uz_rules.json', 'utf8')) : [];
const out = {}; const boxes = {}; const TARGETS = {"landing_hero": ["Открыть дело, улики и досье"], "landing_layers": ["Четыре группы улик"], "landing_road": ["Пилот на открытых данных", "Данные оператора", "Реестры и рынки"], "alerts_top": ["Сегодня в приоритете", "Высокий риск"], "alerts_list": ["Все дела", "Главные улики", "Сортировка"], "tender_top": ["Почему это подозрительно", "Сформировать досье", "Отметить", "Вклад", "Стартовая цена"], "tender_evidence": ["Закрепление за заказчиком", "Одинаковые цены", "Цена у стартовой", "Переплата", "Группа победителя"], "tender_bids": ["Лестница ставок", "Подача заявок", "Цена с НДС"], "tender_flag": ["Подтверждён", "Ложная тревога"], "groups_list": ["Группы компаний"], "group_top": ["Граф совместных торгов", "Участники", "Ротация побед"], "group_rot": ["Победы по очереди", "Вечные проигравшие", "Главные заказчики"], "company": ["С кем ходит на торги", "Заказчики", "Участий в торгах"], "market": ["Насколько падает цена", "Устойчивые пары «заказчик — поставщик»"], "market_cat": ["Категории", "Где больше всего алертов"], "documents": ["Демо-наборы", "Сильный сигнал", "Что проверили"], "dossiers": ["Дела · досье сформировано: 0"], "dossier": ["Mohiyat", "Ishga tushgan belgilar", "Ortiqcha to'lov bahosi", "Huquqiy baho"], "validation": ["Сколько сговоров находит?", "Проверено на настоящих картелях?", "Почему система так решает?"], "model": ["Текущая версия", "Как модель живёт после обучения", "Инспектор отмечает: подтверждено / ложная тревога"], "sources": ["Подключено", "Журнал обновлений", "Расписание"]};
fs.mkdirSync('../shots', { recursive: true });
for (const s of SHOTS) {
  if (only && !only.includes(s.id)) continue;
  await p.goto(BASE + s.url, { waitUntil: 'networkidle0', timeout: 120000 });
  await sleep(1200);
  const H = await p.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < H; y += 600) { await p.evaluate(y => window.scrollTo(0, y), y); await sleep(120); }
  await p.evaluate(() => window.scrollTo(0, 0)); await sleep(500);
  for (const a of s.act || []) await a(p);
  let y = s.y ?? 0;
  if (s.yFn) y = Math.max(0, (await s.yFn(p)) + (s.dy || 0));
  const h = Math.min(s.h, H - y);
  // freeze animations
  await p.addStyleTag({ content: '*{animation-play-state:paused!important;transition:none!important;caret-color:transparent!important} nextjs-portal{display:none!important}' }).catch(() => {});
  if (mode === 'collect') {
    out[s.id] = await p.evaluate((y0, y1) => {
      const res = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
      while ((n = w.nextNode())) {
        const t = n.nodeValue.trim(); if (!/[А-Яа-яЁё]/.test(t)) continue;
        const r = n.parentElement.getBoundingClientRect(); const top = r.top + window.scrollY;
        if (top + r.height < y0 || top > y1 || r.width === 0) continue;
        res.add(t);
      }
      document.querySelectorAll('[placeholder]').forEach(e => res.add(e.getAttribute('placeholder')));
      return [...res];
    }, y, y + h);
  } else {
    await p.evaluate((ts) => {
      ts.forEach((t, i) => {
        const cands = [...document.querySelectorAll('body *')].filter(e => e.childElementCount <= 3 && e.textContent.trim().startsWith(t) && e.textContent.trim().length < t.length + 60);
        cands.sort((a, b) => a.textContent.length - b.textContent.length);
        const el = cands[0]; if (!el) return; el.setAttribute('data-k', i);
        let c = el; while (c && c !== document.body) { const cs = getComputedStyle(c); if (parseFloat(cs.borderTopLeftRadius) >= 12 && (cs.boxShadow !== 'none' || cs.borderTopWidth !== '0px') && c.getBoundingClientRect().width > 200) break; c = c.parentElement; }
        if (c && c !== document.body) c.setAttribute('data-kc', i);
      });
    }, TARGETS[s.id] || []);
    const missing = await p.evaluate((dict, rules) => {
      const rx = rules.map(([a, b]) => [new RegExp(a, 'g'), b]);
      const tr = s => {
        const k = s.trim(); if (dict[k] != null) return s.replace(k, dict[k]);
        let o = s; for (const [r, b] of rx) o = o.replace(r, b); return o;
      };
      const miss = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; const nodes = [];
      while ((n = w.nextNode())) nodes.push(n);
      for (const n of nodes) { if (!/[А-Яа-яЁё]/.test(n.nodeValue)) continue; n.nodeValue = tr(n.nodeValue); if (/[А-Яа-яЁё]/.test(n.nodeValue)) miss.add(n.nodeValue.trim()); }
      document.querySelectorAll('[placeholder]').forEach(e => e.setAttribute('placeholder', tr(e.getAttribute('placeholder'))));
      new MutationObserver(ms => { for (const m of ms) { const ns = m.type === 'characterData' ? [m.target] : [...m.addedNodes].flatMap(x => x.nodeType === 3 ? [x] : (() => { const a = []; const w2 = document.createTreeWalker(x, NodeFilter.SHOW_TEXT); let q; while ((q = w2.nextNode())) a.push(q); return a; })());
        for (const n of ns) if (/[А-Яа-яЁё]/.test(n.nodeValue)) n.nodeValue = tr(n.nodeValue); } }).observe(document.body, { subtree: true, childList: true, characterData: true });
      return [...miss];
    }, dict, rules);
    await sleep(1500);
    await p.screenshot({ path: `../shots/${s.id}.png`, clip: { x: 0, y, width: 1920, height: h }, captureBeyondViewport: true });
    out[s.id] = missing;
    boxes[s.id] = await p.evaluate((ts, y0) => ts.map((t, i) => { const r = q => { const e = document.querySelector(q); if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.left + scrollX), Math.round(b.top + scrollY - y0), Math.round(b.width), Math.round(b.height)]; };
      return { t, el: r(`[data-k="${i}"]`), card: r(`[data-kc="${i}"]`) }; }), TARGETS[s.id] || [], y);
    console.log('shot', s.id, y, h, 'missing', missing.length);
  }
}
if (mode === 'shoot') fs.writeFileSync('../boxes.json', JSON.stringify(boxes, null, 1));
fs.writeFileSync(mode === 'collect' ? '../collect.json' : '../missing.json', JSON.stringify(out, null, 1));
await b.close();
