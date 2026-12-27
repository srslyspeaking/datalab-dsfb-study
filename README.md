# Data+Lab — DSFB Study Space

Static GitHub Pages edition of the Data Science for Business study companion.

Open the published site: https://srslyspeaking.github.io/datalab-dsfb-study/

The published site keeps study progress in the current browser. ChatGPT sign-in and cross-device synchronization are not included in this static edition.

The optional AI tutor is connected through a rate-limited Cloudflare Worker. The OpenAI API key is stored only as a Cloudflare Worker Secret and is never committed to this repository. Worker source and deployment configuration live in [`worker/`](worker/).


## Question bank: 500 exam-style questions

`extra-questions.js` adds 500 original exam-style multiple-choice questions (Chapters 1–10 and Credit Risk lectures 1–2), modelled on the SERIES 4 exam format and linked to the matching slide page. They appear in the 题库 → 真题同型 tab.

## PDBM 复习站（Principles of Database Management, D0I62A）

Open: https://srslyspeaking.github.io/datalab-dsfb-study/pdbm/

A separate study companion in the same Data+Lab style, kept in [`pdbm/`](pdbm/): 619 lecture slides page by page with short Chinese explanations, 61 checkpoints with quizzes, a 292-question bank with a wrong-answer book, a 20-question mock exam (+1 / −⅓ / 0), open exercises and flashcards. Progress is stored in the current browser only.

## PDBM Arcade（像素街机复习站）

- 线上地址：https://srslyspeaking.github.io/datalab-dsfb-study/arcade/
- 源码在 `arcade-src/`（React + Vite + TypeScript + Tailwind），打包结果在 `arcade/`。
- 改 `arcade-src/src/data/questions.json` 并 push 后，`.github/workflows/arcade.yml` 会自动重新打包并发布。完整步骤见 `arcade-src/README.md`。

## PDBM 复习站 · 战斗动画版

- 线上地址：https://srslyspeaking.github.io/datalab-dsfb-study/pdbm-combat/
- 原 PDBM 站的完整复制，题库逐字节一致，只在刷题和错题集里加了写实西幻风的答题战斗动画（可精简或关闭）。说明和对账脚本见 `pdbm-combat/README.md`。
