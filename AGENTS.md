# AGENTS.md

这个仓库是易闻账号的视觉和文案规范。你被要求写易闻的文案或者做图时，按下面的顺序来。

## 写文案

1. 读 `skills/yiwen-copywriting/SKILL.md`。
2. 读 `design/WRITING.md`，第 9 节的 CellGemma 改写对照一定要看。
3. 核对事实（看官方来源），先写事实卡，再拆页。
4. 交付前，逐条回答 `design/WRITING.md` 第 8 节的自检问题。

## 小红书：一遍出图，发布前复核（X 不需要）

1. 写完图上文字和短文案（`note`），本地预筛清零：`node design/scripts/check-xhs.mjs 文案.json`；然后直接出正式图。
2. 发布前用 `--export` 导出文字，放进零克查词（lingkechaci.com）复核：违禁词为 0、敏感词不超过 5 个。能操作浏览器的 agent，可以在用户登录后自己去查。
3. 命中了就改 JSON，重出那几张图。规则见 `design/XHS-REVIEW.md`。

## 做图

1. 读 `skills/yiwen-visuals/SKILL.md`。
2. 读 `design/PHILOSOPHY.md`（为什么）和 `design/README.md`（怎么做）。
3. 用 `design/templates/` 的模板和 `design/scripts/render.mjs` 出图，不要从零画版式。
4. 逐张检查 PNG 再交付。

## 规则

- 统一的是风格，不是图和字。每个主题都要画自己的封面插画和图解、写自己的句子。不要照搬模板占位图，不要照搬示例里的画面和句子，也不要两篇共用一张图。
- 写文案和做设计是两码事：画面克制，文字要干货。不要把设计哲学里的审美语言写进文案。
- 封面图区里只用英文（卡片名字、身份说明、箭头上的动词）。中文写在标题、引子和图注里。
- **v4.1 版式矫正**：封面只统一易闻手作艺术形式，不强制每篇都用 `pair` 双窗口（双边对阵用 `pair`，单主体/研究文稿/人物类用 `visual: "stage"` 自由构图，优先嵌入官方 Logo、名人真实照片或原件）；正文页采用自然分段文字 + 真实截图/结构图解，禁用无意义四行表格式总结；尾页去掉居中落日与空泛三点，子标题高度、字号与正文页完全对齐，沿用序号写作 `0N — 个人观点`。
- 颜色、字体、尺寸只从 `design/tokens.json` 取值，不要自己发明。
- 不修改 `design/PHILOSOPHY.md` 和 `design/WRITING.md`，除非 Sherwood 明确要求。
