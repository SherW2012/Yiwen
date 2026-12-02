---
name: yiwen-visuals
description: Turn finished copy into 易闻-style images (小红书 carousels, X Article covers, X post images) for 易闻 · AI-Lab, 易闻 · 人像摄影 or 易闻 Sherwood, following the 易闻 design philosophy and the templates in this repo.
---

# 易闻 · 文案变成图

这份 skill 只管画面。文字另有规矩，见 `skills/yiwen-copywriting/SKILL.md`。写文案和做设计是两码事：画面可以克制，文字必须是干货。如果拿到的还是原始素材，先按 yiwen-copywriting 整理成分页文案，再出图。

## 0. 资料在哪（都在本仓库）

| 文件 | 用途 |
|---|---|
| `design/PHILOSOPHY.md` | 设计哲学：十条原则、七个自问、被否决的做法。每次开工前完整读一遍。 |
| `design/README.md` | 怎么做：配色、字体、墨线、颗粒、插图零件、出图流程。 |
| `design/tokens.json` | 精确数值。颜色、字体、尺寸只从这里取。 |
| `design/templates/*.html` | 9 个模板 |
| `design/scripts/render.mjs` | 渲染脚本 |
| `design/examples/cellgemma.json` | 标准示例 |
| `design/previews/` | 样张 |

## 1. 设计哲学（只用于画面）

**克制，但看得见手。** AI 时代，完美很廉价，人的痕迹才珍贵。

1. 一张图只说一件事。
2. 平涂，不用渐变、发光、投影。这些是「AI 感」最大的来源。
3. 线条像手画的：用贝塞尔曲线，加微抖滤镜。
4. 留一点错位：墨线比色块向右偏 10–16px、向上偏 10–14px。一张图只允许一处冲出边界。
5. 光是唯一的主角：太阳、月亮、窗光、倒影。不画机器人、发光的大脑、电路、人形，不用 3D。唯一例外是 X 头像，它用真人插画像。
6. 克制不等于慢，也不等于冷：不要黑底冷色，不要硬科幻。
7. 科技感只放在等宽小字里。
8. 留白 ≥ 40%，版面节奏固定。
9. 颗粒的不透明度：浅色底 0.1，深色底 0.08，上限 0.12。

**这些只管画面。不要把「克制、留白、光」写进文案。**

## 2. 账号与皮肤

| 账号 | skin | 墙色 / 强调文字 | 前缀 |
|---|---|---|---|
| 易闻 · AI-Lab（X 同用） | `lab` | #D9693A / #B8532A | 01-LAB |
| 易闻 · 人像摄影 | `frames` | #8FA4B8 / #4F6681 | 01-FRAMES |
| 易闻 Sherwood | `diary` | #C99590 / #A0615C | SHERWOOD |

- 没说是哪个账号时，按内容判断；判断不了就用 `lab`，并在交付时说明。
- 一张图里只出现当前账号的强调色。
- 底色用纸色 #F2EDE4，深色用墨色 #24211E，不用纯黑。

## 3. 模板与 slot

| 内容 | 模板 | 尺寸 |
|---|---|---|
| 小红书封面：新闻、工具、模型 | `xhs-cover`，配一张新插图 | 1080×1440 |
| 小红书封面：纯观点 | `xhs-text` | 1080×1440 |
| 人像号封面 | `xhs-cover`，配用户自己拍的照片（`photo`） | 1080×1440 |
| 正文页 / 尾页 | `xhs-body` / `xhs-end` | 1080×1440 |
| X Article 封面 / X 单图 | `x-article` / `x-post` | 1500×600 / 1600×900 |

各模板的 slot：

- **xhs-cover**：`no` `tag` `date` `caption` `title` `lede` `page`；照片用 `photo`
- **xhs-text**：`no` `tag` `label` `title` `accent` `english` `page`
- **xhs-body**：`no` `page` `section` `heading` `body` `key1`–`key4` `key1-label`–`key4-label` `quote`
- **xhs-end**：`no` `page` `take` `cta` `date`
- **x-article**：`no` `meta` `title` `date`
- **x-post**：`no` `tag` `title` `lede` `date`；照片用 `photo`

填写约定：

- 换行写 `<br>`。
- 日期戳的格式是 `'YY MM DD`。
- 页码写成 `01 / 07`。
- `quote` 和要点行留空（`""`）时，整块会自动隐藏。

## 4. 每篇封面画一张新插图

**零件：**
- 平涂的天空
- 纸形圆，叠一个错开的墨线圆
- 穿出画面的地平线
- 用账号色画的短横线倒影
- 手绘的轨道线
- 斜着的窗光平行四边形
- 底部一块平涂地面

**规则：**
- 最多 4 个元素，主体偏离画面中心。
- 颜色只用 `var(--ill-bg|disc|line|dot|ground)`。

**写法：** 在页面 JSON 里加 `"illu": "<svg 内部元素>"`。
- xhs-cover：画布 936×600，滤镜用 `url(#paper-cv)` / `url(#ink-cv)`。
- x-post：画布 680×772，滤镜用 `url(#paper-xp)` / `url(#ink-xp)`。
- 第一层先铺一个填满画布的 `ill-bg` 矩形。

示例见 `design/examples/cellgemma.json` 的第一页。

## 5. 出图流程

1. 读 `design/PHILOSOPHY.md` 和 `design/README.md`。
2. 确认文案已经按 yiwen-copywriting 写好：事实核对过，每页只回答一个问题，每页第一句是事实。
3. 安装 Playwright：`npm i playwright && npx playwright install chromium`。
4. 写文案 JSON，然后运行 `node design/scripts/render.mjs 文案.json out/`。要高清就设 `"scale": 2`。
5. **逐张打开 PNG 检查：**
   - 标题没有折成三行；
   - 只有一个强调色；
   - 没有渐变、发光、纯黑；
   - 颗粒几乎看不见；
   - 页码连续；
   - 不像 AI 生成的：太光滑、太对称、太完美，就加上手的痕迹。
6. 交付 PNG，说明用了哪个皮肤、改了哪些文案。

## 6. 被否决过的（不要再提）

- 圆球加黑线的标志
- 人物剪影
- 硬科幻、黑色冷色调
- 森系配色、教室、黑板
- 重颗粒
- 慢、slowly
- 中二文案
- 照抄歌词做 slogan
- 「零一界」这个名字
- 头像里把人放在红太阳正前方（像日本国旗）
