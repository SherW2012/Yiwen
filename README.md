# 易闻 · Yiwen

易闻的账号视觉与文案规范，供 AI 照着做图、写文案。

账号矩阵：X「易闻 Sherwood」（@SheeranWong），以及小红书「易闻 · AI-Lab」「易闻 · 人像摄影」「易闻 Sherwood」。

> **For the light we haven't seen yet.**
> 往后，还有没见过的天亮。

---

## 给 AI 的阅读顺序

**无论你是 ChatGPT、Gemini、Claude 还是其他 agent，开工前按顺序读完：**

1. **要写文案** → [`skills/yiwen-copywriting/SKILL.md`](skills/yiwen-copywriting/SKILL.md)，再读完整规范 [`design/WRITING.md`](design/WRITING.md)。
2. **要做图** → [`skills/yiwen-visuals/SKILL.md`](skills/yiwen-visuals/SKILL.md)，再读设计哲学 [`design/PHILOSOPHY.md`](design/PHILOSOPHY.md) 和做法 [`design/README.md`](design/README.md)。
3. 两件事都要做，就先写文案，再做图。

**统一的是风格，不是图和字。**
- 每篇都一样的：标志、艺术风格、行文风格。
- 每个主题都要重新画、重新写的：封面插画、正文图解、标题和正文。
- 切忌两篇用同一张图、同一段话。

**小红书要过违禁词这一关。** 小红书会审核图上的字和笔记正文：写完先跑本地预筛，清零后直接出图；发布前再用零克查词复核，命中了就微调重出（见 [`design/XHS-REVIEW.md`](design/XHS-REVIEW.md)）。X 不需要这一步。

**新闻封面要具体。** 封面是钩子：一眼看懂「谁对谁做了什么」。新闻用对阵封面，左右两方加中间的动词；抽象插画只用于概念和观点。封面图区里只用英文，中文写在标题和图注里。

**另一句同样重要：写文案和做设计是两码事。**
- 画面可以克制、留白，可以有手作感和胶片感。
- 文字必须是干货：每页第一句是事实，专业词当场解释，数字有参照，「我的判断」要有立场、理由和边界。
- 不要把设计哲学里的任何审美语言带进文案。

---

## 目录

```
skills/
├── yiwen-copywriting/SKILL.md   素材 → 分页干货文案
└── yiwen-visuals/SKILL.md       分页文案 → 品牌风格的图
design/
├── PHILOSOPHY.md     设计哲学：每个视觉决定背后的"为什么"
├── WRITING.md        文案撰写：只写干货（附 CellGemma 改写前后对照、小红书短文案）
├── XHS-REVIEW.md     小红书审核：违禁词表、零克查词、两步出图（只用于小红书）
├── xhs-words.json    小红书本地违禁词表
├── README.md         怎么做：配色、字体、墨线、颗粒、版式、模板 slot、出图流程
├── tokens.json       颜色、字体、尺寸、滤镜参数（唯一数据源）
├── templates/        11 个纯 HTML 模板：小红书（封面 / 文字封面 / 正文 / 尾页）、X（单图 / 横幅）、
│                     X Article（插画封面 / 文字封面 / 正文图解空白画布）、头像、主页背景
├── scripts/render.mjs  文案 JSON → PNG（Playwright；小红书会先跑本地违禁词预筛）
├── scripts/check-xhs.mjs  小红书违禁词预筛；--export 导出待查文字
├── assets/           标志 SVG、X 头像
├── examples/         示例：cellgemma.json（小红书）、cellgemma-x-article.json（X Article），只示范写法，不要照搬画面和句子
└── previews/         每个模板的渲染样张
```

---

## 怎么用

- **ChatGPT / Gemini 网页版：** 把对应的 `SKILL.md`、`design/WRITING.md`（写文案）或 `design/PHILOSOPHY.md`（做图）贴给它，或者把这个仓库的链接发给它。然后说：「按易闻的规范，把下面的素材写成小红书图文」。
- **Claude Code / Codex / Gemini CLI / Antigravity 等能读仓库的 agent：**
  - 克隆本仓库，它会先读 [`AGENTS.md`](AGENTS.md)。
  - Antigravity 用户可直接将本仓库放入 `~/.gemini/config/plugins/yiwen/`（仓库根目录已附带 [`plugin.json`](plugin.json)）。
  - Claude Code 也可以把 `skills/` 下的两个文件夹复制到 `.claude/skills/`，直接当 skill 用。
- **v4.1 版式升级要点：**
  - **封面自由舞台（`visual: "stage"`）**：保留 `pair` 双窗口用于双边对阵新闻，新增 `stage` 自由构图（档案手稿叠放、单主体聚焦、名人肖像拼贴等），并给封面图片加入正片叠底（`multiply`），白底 Logo/肖像无缝融入纸色卡片。
  - **正文页自然阅读化**：取消默认四行表格式总结，改为 2–3 段流畅正文 + 下半屏真实截图或信息图解。
  - **尾页对齐去落日**：取消居中落日插画与空泛三点总结，子标题位置/字号与正文页像素级对齐，统一沿用序号格式 `0N — 个人观点`。
  - **渲染兜底**：`render.mjs` 在未下载 Playwright Chromium 时自动回退到本机 Chrome / Edge。
- **出图：**
  ```bash
  npm i playwright && npx playwright install chromium
  node design/scripts/render.mjs design/examples/cellgemma.json out/
  # 封面和正文图解必须传入这一篇自己的 illu / svg，否则会报错
  ```

---

## 不要做的事

**画面：**
- 硬科幻、黑色冷色调；渐变、发光、3D。
- 机器人、发光的大脑、电路板。
- 人形剪影（X 头像除外）。
- 两篇用同一张图；照搬模板自带的占位插画或示例里的画面。
- 重颗粒。
- 森系配色、教室、黑板。

**文字：**
- 「慢」「慢生活」「slowly」。
- 震惊、炸裂、颠覆、封神；emoji；连用感叹号。
- 「入口」「方向感」「赋能」这类空词。
- 比喻代替信息；同一个意思反复说。
- 照抄示例里的句子；篇篇同一种开头、同一句金句。
