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
const specPath = ARGS[0];
if (!specPath) { console.error('用法：node scripts/render.mjs <文案.json> [输出目录]'); process.exit(1); }
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
const outDir = path.resolve(ARGS[1] || spec.out_dir || 'out');

// ---------- 小红书：本地违禁词预筛（X 不受影响）----------
// 一遍出图：先过本地预筛，必须改的词清零就直接出正式图；发布前再用零克查词复核，命中了就改 JSON 重出。
const XHS_COPY = new Set(['xhs-cover', 'xhs-text', 'xhs-body', 'xhs-end']);
if (spec.pages.some(p => XHS_COPY.has(p.template) && !p.placeholder)) {
  const r = check(spec);
  if (r.block.length) {
    console.error(report(r));
    throw new Error('小红书文案里还有必须改的词（见上）。改完再出图；零克查词确认没问题的词，可以写进 "allow"。');
  }
  if (r.warn.length) console.log(report(r) + '\n');
}
fs.mkdirSync(outDir, { recursive: true });

let browser;
try { browser = await chromium.launch(); }
catch {
  try { browser = await chromium.launch({ channel: 'chrome' }); }
  catch { browser = await chromium.launch({ channel: 'msedge' }); }
}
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
  // 尾页必须有核心观点（take），不再强制空泛的三点总结
  if (p.template === 'xhs-end' && !p.placeholder) {
    const sl = p.slots || {};
    if (!sl.take) throw new Error('xhs-end：缺少 take（尾页核心观点标题）。');
  }
  // 每一篇的图都必须是这一篇自己的。模板里自带的插画只是占位，不能直接发出去。
  const NEEDS_ART = { 'xhs-cover': 'illu（或 photo，或 "visual": "pair" / "stage"）', 'x-post': 'illu（或 photo）', 'x-article': 'illu', 'x-article-illu': 'illu', 'x-figure': 'svg' };
  const isPair = p.visual === 'pair';
  const isStage = p.visual === 'stage' && Boolean(p.stage);
  // 封面图区里不出现中文（看起来掉价）：对阵卡片的名字、身份说明、动词，以及封面插画/舞台里的文字，都用英文和数字。
  // 中文信息写在图外的标题、引子、图注里。
  const COVER_ART = new Set(['xhs-cover', 'x-post', 'x-article-illu', 'x-article']);
  if (COVER_ART.has(p.template) && !p.placeholder) {
    const CJK = /[\u3400-\u9fff\uf900-\ufaff\u3000-\u303f\uff00-\uffef]/;
    const inArt = Object.entries(p.slots || {}).filter(([k]) => k.startsWith('pair-')).map(([k, v]) => [k, String(v)]);
    for (const m of String(art || '').matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)) inArt.push(['插画文字', m[1]]);
    if (p.stage) inArt.push(['封面舞台文字', String(p.stage).replace(/<[^>]+>/g, ' ')]);
    const bad = inArt.filter(([, v]) => CJK.test(v));
    if (bad.length) throw new Error(`${p.template}：封面图区里不能有中文 → ${bad.map(([k, v]) => `${k}「${v}」`).join('，')}。` +
      '请改成英文（动词用大写等宽，如 RESUMED / ACQUIRED / SUED / PARTNERED / OPEN-SOURCED）；中文写在标题、引子或图注里。');
  }
  if (NEEDS_ART[p.template] && !art && !p.photo && !isPair && !isStage && !p.placeholder) {
    throw new Error(`${p.template}：没有传 ${NEEDS_ART[p.template]}。每个主题的图都不一样，模板自带的图只是占位，不能用来发布。` +
      `请按这篇的内容画一张新的；只是看模板样张时，才可以在这一页写 "placeholder": true。`);
  }
  if (isStage) {
    await page.evaluate(html => { const el = document.querySelector('.stage'); if (el) el.innerHTML = html; }, p.stage);
  }
  if (art) {
    // 自定义插图：只替换 <svg class="illu"> 里 <defs> 之后的内容，保留墨线/纸形滤镜（id 见模板）。
    const n = await page.evaluate(src => {
      const el = document.querySelector('svg.illu'); if (!el) return 0;
      const defs = el.querySelector('defs'); el.innerHTML = (defs ? defs.outerHTML : '') + src; return 1;
    }, art);
    if (!n) throw new Error(`${p.template} 没有可替换的插图（svg.illu）`);
  }
  if (p.images) {
    // 对阵封面左右卡片的 logo / 照片：{"left": "路径", "right": "路径"}（路径相对 JSON 文件）
    const imgs = Object.fromEntries(Object.entries(p.images).map(([k, v]) => [k, pathToFileURL(path.resolve(path.dirname(specPath), v)).href]));
    await page.evaluate(imgs => { for (const [k, src] of Object.entries(imgs)) { const el = document.querySelector(`[data-slot-img="${k}"]`); if (el) el.src = src; } }, imgs);
    await page.waitForFunction(() => [...document.querySelectorAll('img.pimg[src]')].every(i => i.complete));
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
  await page.evaluate(() => document.fonts.ready);
  const file = path.join(outDir, p.out || `${String(i).padStart(2, '0')}-${p.template}.png`);
  await page.locator('.board').screenshot({ path: file });
  console.log('✓', file);
  await page.close();
}
await browser.close();
