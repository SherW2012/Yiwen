#!/usr/bin/env node
// 易闻 · 小红书违禁词本地预筛（只用于小红书；X 不需要）。
// 用法：node scripts/check-xhs.mjs <文案.json>
// 扫描范围：小红书各页的文字（slots）、正文页图解里的文字（figure 中的 <text>）、短文案（note：title / body / tags）。
// 结果分两级：必须改（block，渲染会拦）和需要判断（warn）。最终以零克查词（lingkechaci.com，小红书词库）为准。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORDS = JSON.parse(fs.readFileSync(path.join(KIT, 'xhs-words.json'), 'utf8'));
const XHS_COPY = new Set(['xhs-cover', 'xhs-text', 'xhs-body', 'xhs-end']);

const strip = s => String(s ?? '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ');
const svgText = s => [...String(s ?? '').matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map(m => strip(m[1])).join('\n');

/** 收集一份文案 JSON 里所有要发到小红书的文字：[{where, text}] */
export function collect(spec) {
  const out = [];
  (spec.pages || []).forEach((p, i) => {
    if (!XHS_COPY.has(p.template)) return;
    const tag = `第 ${i + 1} 页（${p.template}）`;
    for (const [k, v] of Object.entries(p.slots || {})) if (v && k !== 'page' && k !== 'date') out.push({ where: `${tag} · ${k}`, text: strip(v) });
    if (p.figure) out.push({ where: `${tag} · 配图文字`, text: svgText(p.figure) });
  });
  if (spec.note) {
    if (spec.note.title) out.push({ where: '短文案 · 标题', text: spec.note.title, note: true });
    if (spec.note.body) out.push({ where: '短文案 · 正文', text: spec.note.body, note: true });
    if (spec.note.tags) out.push({ where: '短文案 · 话题', text: [].concat(spec.note.tags).join(' '), note: true });
  }
  return out;
}

const ctx = (t, i, n) => t.slice(Math.max(0, i - 8), i + n + 8).replace(/\n/g, ' ');

/** 扫描：返回 {block:[], warn:[]}；allow 里的词跳过 */
export function check(spec) {
  const allow = new Set(spec.allow || []);
  const block = [], warn = [];
  const items = collect(spec);
  for (const { where, text } of items) {
    for (const [cat, words] of Object.entries(WORDS.block)) for (const w of words) {
      if (allow.has(w)) continue;
      let i = text.indexOf(w);
      while (i >= 0) { block.push({ cat, word: w, where, ctx: ctx(text, i, w.length) }); i = text.indexOf(w, i + w.length); }
    }
    for (const [cat, pats] of Object.entries(WORDS.block_patterns)) for (const p of pats) {
      for (const m of text.matchAll(new RegExp(p, 'g'))) {
        if (allow.has(m[0])) continue;
        block.push({ cat, word: m[0], where, ctx: ctx(text, m.index, m[0].length) });
      }
    }
    for (const [cat, list] of Object.entries(WORDS.warn)) {
      if (!Array.isArray(list)) continue;
      for (const w of list) {
        if (allow.has(w)) continue;
        const i = text.indexOf(w);
        if (i < 0) continue;
        const hint = (WORDS.warn[cat + '_替换'] || {})[w];
        warn.push({ cat, word: w, where, ctx: ctx(text, i, w.length) + (hint ? `  → ${hint}` : '') });
      }
    }
    // 非专有名词的英文：小写开头、不在白名单里的英文单词。
    // 只查中文句子里夹的英文；整段都是英文的（比如封面对阵卡片 pair-*，图区规定只用英文）不算夹杂。
    const hasCJK = /[㐀-鿿]/.test(text);
    if (hasCJK) for (const m of text.matchAll(/(?<![A-Za-z])[a-z][a-z-]{2,}(?![A-Za-z])/g)) {
      if (WORDS.english_allow.includes(m[0]) || allow.has(m[0])) continue;
      const before = text[m.index - 1], after = text[m.index + m[0].length];
      if (before === '/' || after === '/' || /[0-9.]/.test(after || '')) continue;   // 仓库名、文件名、版本号，比如 google/cellgemma-e4b
      warn.push({ cat: '中英夹杂', word: m[0], where, ctx: ctx(text, m.index, m[0].length) });
    }
  }
  // 短文案的数量限制
  const note = spec.note || {};
  const body = note.body || '';
  const me = (body.match(/我/g) || []).length;
  if (me > WORDS.limits['我_max_in_note']) warn.push({ cat: '「我」太多', word: `${me} 次`, where: '短文案 · 正文', ctx: `建议不超过 ${WORDS.limits['我_max_in_note']} 次` });
  const emoji = (body.match(/\p{Extended_Pictographic}/gu) || []).length;
  if (emoji > WORDS.limits['emoji_max_in_note']) warn.push({ cat: 'emoji 太多', word: `${emoji} 个`, where: '短文案 · 正文', ctx: `建议不超过 ${WORDS.limits['emoji_max_in_note']} 个` });
  if (note.title && [...note.title].length > WORDS.limits['note_title_max']) block.push({ cat: '标题超长', word: `${[...note.title].length} 字`, where: '短文案 · 标题', ctx: `小红书标题不超过 ${WORDS.limits['note_title_max']} 字` });
  // 全篇（图上+短文案）高频敏感单字密度限制（仅小红书）：可以用，但不宜密集堆砌
  for (const [ch, hint] of [
    ['习', '可用 RL / 后训练 等自然替代，避免密集出现'],
    ['首', '可用 头一回 / 研究负责人 / 居前 等自然替代，避免密集出现'],
  ]) {
    const max = WORDS.limits[`${ch}_max_in_post`];
    if (max === undefined || allow.has(ch)) continue;
    let total = 0;
    const spots = [];
    for (const { where, text } of items) {
      const n = (text.match(new RegExp(ch, 'g')) || []).length;
      if (n > 0) { total += n; spots.push(`${where}(${n})`); }
    }
    if (total > max) {
      warn.push({ cat: '高频敏感字', word: `${ch}（共 ${total} 次）`, where: '全篇（图上+短文案）', ctx: `建议 ≤ ${max} 次（${hint}）；分布：${spots.slice(0, 6).join('、')}${spots.length > 6 ? '…' : ''}` });
    }
  }
  return { block, warn, scanned: items.length };
}

export function report({ block, warn, scanned }) {
  const lines = [`扫描了 ${scanned} 段文字。`];
  if (block.length) {
    lines.push(`\n✗ 必须改：${block.length} 处`);
    for (const b of block) lines.push(`  [${b.cat}] 「${b.word}」  ${b.where}  …${b.ctx}…`);
  } else lines.push('\n✓ 没有必须改的词。');
  if (warn.length) {
    lines.push(`\n△ 需要判断：${warn.length} 处（${WORDS.warn['说明']}）`);
    for (const w of warn) lines.push(`  [${w.cat}] 「${w.word}」  ${w.where}  …${w.ctx}…`);
  }
  lines.push('\n本地词表只是预筛，可能漏词。发布前用 --export 导出文字，放进零克查词（lingkechaci.com，选小红书词库）复核：违禁词为 0、敏感词不超过 5 个。命中了就改 JSON，重新出图。');
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('check-xhs.mjs')) {
  const f = process.argv.slice(2).find(a => !a.startsWith('--'));
  if (!f) { console.error('用法：node scripts/check-xhs.mjs <文案.json> [--export]'); process.exit(1); }
  const spec = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (process.argv.includes('--export')) {
    // 导出给零克查词检测：图上文字按页排，最后是短文案
    const parts = [];
    let last = '';
    for (const it of collect(spec)) {
      const head = it.where.split(' · ')[0];
      if (head !== last) { parts.push(`\n【${head}】`); last = head; }
      parts.push(it.text.replace(/\n+/g, ' ').trim());
    }
    console.log(parts.join('\n').trim());
    process.exit(0);
  }
  const r = check(spec);
  console.log(report(r));
  process.exit(r.block.length ? 1 : 0);
}
