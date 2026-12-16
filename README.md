# 一起认 (`idea_nb_cn`)

给 5 岁、中文听说流利但零识字孩子的轻量木玩风中文识字启蒙 Web App（姊妹项目：[`idea10_nb_math`](https://github.com/sung1011/idea10_nb_math)「一起算」）。

## 核心玩法（MVP v0.1.0）

- **🍎 摘果子**：听音摘字果，按需「看图」提示，误选温和朗读该字顺带学习。
- **🖼️ 魔术窗**：24 个经典象形字 SVG 手绘简画，按需「变一变」叠加象形轮廓提示。
- **🧺 逛超市**：看小熊图画心愿卡 + 听双字词组，在 6 格木货架上挑出 2 块汉字木牌放进购物篮结账。
- **⭐ 汉字贴纸册**：25 款手绘贴纸，点击弹跳并朗读对应汉字与词组。
- **🔤 拼音显示开关**：设置页一键开启/隐藏拼音，实时生效并本地持久化。

## 本地开发与校验

```bash
npm install
npm run dev
npm test
npm run build
```

## 技术栈

- Vue 3 + TypeScript + Vite 7 + Vitest (`happy-dom`) + `vue-tsc`
- 零后端纯静态站点，GitHub Actions 自动部署到 GitHub Pages（`/idea_nb_cn/`）
- 支持手机浏览器「添加到主屏幕」独立窗口打开，本地 `localStorage` 自动保存进度
