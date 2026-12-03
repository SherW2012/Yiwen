#!/usr/bin/env node
// 易闻 · 模板渲染脚本：把一份文案 JSON 渲染成 PNG。
// 依赖：Node 18+、playwright（npm i playwright && npx playwright install chromium）
// 用法：node scripts/render.mjs examples/cellgemma.json [输出目录]
// JSON 结构见 README「给 agent 的出图流程」。

import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { check, report } from './check-xhs.mjs';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIZES = {
  'xhs-cover': [1080, 1440], 'xhs-text': [1080, 1440], 'xhs-body': [1080, 1440], 'xhs-end': [1080, 1440],
  'x-article': [1500, 600], 'x-post': [1600, 900],
  'avatar': [400, 400], 'x-banner': [1500, 500], 'xhs-bg': [1500, 1200],
  'x-article-illu': [1500, 600],
  'x-figure': [1600, 900],   // X Article 正文图解：默认 16:9，页面里写 "size": [宽, 高] 可改
};

const ARGS = process.argv.slice(2).filter(a => !a.startsWith('--'));
const DRAFT = process.argv.includes('--draft');
const specPath = ARGS[0];
if (!specPath) { console.error('用法：node scripts/render.mjs <文案.json> [输出目录] [--draft]'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const outDir = path.resolve(ARGS[1] || spec.out_dir || 'out');

// ---------- 小红书审核闸门（X 不受影响）----------
// 两步走：① 写完文案 → 本地预筛 + 零克查词 → 用户确认 ② 在 JSON 写 "wordcheck": "passed" 后才出正式图。
// 第 ① 步可以用 --draft 出带「草稿 · 未过查词」水印的预览，给用户对照着看。
const XHS_COPY = new Set(['xhs-cover', 'xhs-text', 'xhs-body', 'xhs-end']);
const hasXhs = spec.pages.some(p => XHS_COPY.has(p.template) && !p.placeholder);
if (hasXhs) {
  const r = check(spec);
  if (DRAFT) {
    console.log(report(r) + '\n\n（草稿模式：照常出图，但每张小红书图都会加水印。）\n');
  } else if (r.block.length) {
    console.error(report(r));
    throw new Error('小红书文案里还有必须改的词（见上）。改完再出图；零克查词确认没问题的词，可以写进 "allow"。');
  } else if (spec.wordcheck !== 'passed') {
    throw new Error('小红书文案还没有通过零克查词。请先把图上文字和短文案（note）交给用户，到 lingkechaci.com 选小红书词库检测；' +
      '用户确认清零后，在 JSON 里写 "wordcheck": "passed" 再出图。只想先看效果，可以加 --draft 出带水印的草稿。');
  }
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
let i = 0;
for (const p of spec.pages) {
  i += 1;
  let size = SIZES[p.template];
  if (!size) throw new Error(`未知模板：${p.template}`);
  if (p.template === 'x-figure' && Array.isArray(p.size)) size = p.size;
  const data = { skin: p.skin || spec.skin || 'lab', visual: p.visual, slots: p.slots || {}, size };
  if (p.photo) data.photo = pathToFileURL(path.resolve(path.dirname(specPath), p.photo)).href;
  // 小红书正文页的可选配图："figure" 是按品牌风格画的图解（画布 936×520），"shot" 是真实截图（相对 JSON 的路径）
  const shot = p.shot ? pathToFileURL(path.resolve(path.dirname(specPath), p.shot)).href : null;
  const page = await browser.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: spec.scale || 1 });
  await page.addInitScript(d => { window.YIWEN = d; }, data);
  await page.goto(pathToFileURL(path.join(KIT, 'templates', `${p.template}.html`)).href, { waitUntil: 'networkidle' });
  const art = p.illu || p.svg;   // x-figure 用 "svg"，封面用 "illu"，效果一样
  // 尾页的「记住三点」和「我的判断」不能留着模板占位文字
  if (p.template === 'xhs-end' && !p.placeholder) {
    const sl = p.slots || {};
    const miss = ['p1', 'p2', 'p3', 'take'].filter(k => sl[k] === undefined);
    if (miss.length) throw new Error(`xhs-end：缺少 ${miss.join('、')}。尾页 = 记住三点（p1–p3，从事实卡里取：是什么 / 最关键的数字 / 最大的局限）+ 我的判断（take）。写法见 WRITING.md 7.5 节；某一点确实不需要就写空字符串。`);
  }
  // 每一篇的图都必须是这一篇自己的。模板里自带的插画只是占位，不能直接发出去。
  const NEEDS_ART = { 'xhs-cover': 'illu（或 photo）', 'x-post': 'illu（或 photo）', 'x-article': 'illu', 'x-article-illu': 'illu', 'x-figure': 'svg' };
  if (NEEDS_ART[p.template] && !art && !p.photo && !p.placeholder) {
    throw new Error(`${p.template}：没有传 ${NEEDS_ART[p.template]}。每个主题的图都不一样，模板自带的图只是占位，不能用来发布。` +
      `请按这篇的内容画一张新的；只是看模板样张时，才可以在这一页写 "placeholder": true。`);
  }
  if (art) {
    // 自定义插图：只替换 <svg class="illu"> 里 <defs> 之后的内容，保留墨线/纸形滤镜（id 见模板）。
    const n = await page.evaluate(src => {
      const el = document.querySelector('svg.illu'); if (!el) return 0;
      const defs = el.querySelector('defs'); el.innerHTML = (defs ? defs.outerHTML : '') + src; return 1;
    }, art);
    if (!n) throw new Error(`${p.template} 没有可替换的插图（svg.illu）`);
  }
  if (p.figure || shot) {
    const ok = await page.evaluate(({ fig, shot }) => {
      const wrap = document.querySelector('.figwrap'); if (!wrap) return 0;
      if (fig) { const el = wrap.querySelector('svg.bfig'); const defs = el.querySelector('defs'); el.innerHTML = (defs ? defs.outerHTML : '') + fig; document.body.dataset.fig = 'svg'; }
      else { wrap.querySelector('[data-slot-img="shot"]').src = shot; document.body.dataset.fig = 'shot'; }
      return 1;
    }, { fig: p.figure || null, shot });
    if (!ok) throw new Error(`${p.template} 没有配图区（只有 xhs-body 支持 figure / shot）`);
    if (shot) await page.waitForFunction(() => { const i = document.querySelector('[data-slot-img="shot"]'); return i && i.complete; });
  }
  if (DRAFT && XHS_COPY.has(p.template) && !p.placeholder) {
    await page.evaluate(() => {
      const w = document.createElement('div');
      w.style.cssText = 'position:absolute;inset:-20%;display:flex;flex-direction:column;justify-content:space-around;align-items:center;transform:rotate(-24deg);pointer-events:none;z-index:99';
      for (let i = 0; i < 4; i++) { const t = document.createElement('div'); t.textContent = '草稿 · 未过查词'; t.style.cssText = 'font:500 92px "JetBrains Mono",monospace;color:rgba(217,105,58,.26);white-space:nowrap'; w.appendChild(t); }
      document.querySelector('.board').appendChild(w);
    });
  }
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(outDir, p.out || `${String(i).padStart(2, '0')}-${p.template}.png`);
  await page.locator('.board').screenshot({ path: file });
  console.log('✓', file);
  await page.close();
}
await browser.close();
