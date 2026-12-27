# PDBM ARCADE · 复古像素街机复习站

Principles of Database Management (D0I62A) 的街机风复习站：按关卡刷题、错题复活队列、三种限时街机模式，还有能在浏览器里真正运行的 SQL 终端。

- 线上地址：https://srslyspeaking.github.io/datalab-dsfb-study/arcade/
- 完全静态，不需要登录、密码或后端。进度只存在浏览器的 localStorage 里，可以在「存档」页导出和导入 JSON。

## 本地运行

```bash
cd arcade-src
npm ci
npm run dev       # 开发服务器
npm run build     # 打包到 arcade-src/dist
npm run check     # 校验题库 + 隐私扫描
npm run deploy    # 打包并复制到仓库根目录的 arcade/（手动发布时用）
```

## 项目结构

```
src/data/questions.json   选择题题库（每题一条，带 source_file / origin）
src/data/sql.json         SQL 终端：建表语句、示例数据、题目和参考答案
src/lib/config.ts         关卡划分、计分规则、街机模式的时间、BOSS 套卷题数和时长
src/lib/figures.ts        挂在某些题上的 SVG 图（范式分解树、优先图、ER）
src/lib/sprites.ts        战斗舞台的原创像素角色（光标骑士、NULL 史莱姆、JOIN 魔像、死锁魔龙）
public/sprites/           战斗舞台的图片插槽，说明见里面的 README.txt
src/pages/                大厅、练习、复活、街机三模式、SQL、存档
scripts/                  check-bank.mjs（题库校验）、privacy-scan.mjs（隐私扫描）
```

## 加新题的流程（改 JSON → git push → 自动重新部署）

1. 打开 `src/data/questions.json`，在数组里加一条。必填字段：

```json
{
  "id": "exam23-07",
  "stage": "S3",
  "chapter": "ch06a",
  "type": "mcq",
  "difficulty": 2,
  "origin": "past_exam",
  "kind": "exam_style",
  "source_file": "Exam June 2023.pdf",
  "source_page": 3,
  "q": "Which normal form is violated by …?",
  "options": [
    { "text": "1NF", "note": "✗ 为什么错" },
    { "text": "2NF", "note": "✗ 为什么错" },
    { "text": "3NF", "note": "✓ 为什么对" },
    { "text": "BCNF", "note": "✗ 为什么错" }
  ],
  "answer": 2,
  "oneLine": "C 正确：一句话说明。",
  "steps": [{ "label": "判定", "text": "分步推导的一步" }],
  "traps": ["考场上容易掉进去的坑"],
  "refs": [{ "lesson": "ch06a", "page": 50, "file": "Chapter 6 Relational Databases - Part 1.pdf", "title": "Third Normal Form (3 NF)" }],
  "hint": "",
  "keys": ["violated"]
}
```

   - `stage`：S1 基础与架构 · S2 ER/EER/UML · S3 关系模型与范式 · S4 SQL · S5 事务 · S6 数据库 API · S7 数仓/BI
   - `origin`：真考卷上的题写 `"past_exam"`，按课件出的同构题写 `"generated"`
   - `answer`：正确选项的下标，从 0 开始
   - `keys`：题干里的关键约束词，要原样出现在 `q` 里。至少 2 个，这道题才会进入「审题拆弹」模式

2. 本地跑一次 `npm run check`，确认题库格式和隐私扫描都通过。
3. `git add` → `git commit` → `git push`。
4. 推送后，`.github/workflows/arcade.yml` 会自动打包，把结果提交到仓库根目录的 `arcade/`，并触发 GitHub Pages 重新发布。一两分钟后刷新线上地址就能看到新题。

SQL 题加在 `src/data/sql.json` 的 `challenges` 里：写好 `prompt` 和 `solution`，判分时会把你的结果集和参考答案的结果集逐行比较。`ordered: true` 表示连顺序也要一致。

## 关于题目来源

- 本地文件夹里没有往年考卷，所以现有的 360 道题都标为 `origin: "generated"`。`kind` 字段再细分：`exam_style`（按考试题型出的题）、`concept_check`（中文概念速测）、`exercise_variant`（课程练习的变式）、`slide_exercise`（课件里的练习）。
- 每道题的 `refs` 记着对应的课件文件和页码，解析里可以一键跳到复习站上的原页。
- SQL 终端用的是第 7 章课件 p.18–23 的酒类供应商表结构，里面的数据是示例数据。
- 课件第 0 章 p.11 只写了考试是选择题、答错倒扣、满分 20 分。BOSS 套卷默认 20 题 / 40 分钟、答错扣 ⅓ 分，这些是可调的假设，改 `src/lib/config.ts` 里的 `ARCADE.boss` 就行。

## 战斗舞台（Battle Arena）

练习、复活战、排雷冲刺和审题拆弹的题目右边（手机上在题目下面）有一个回合制像素战斗舞台：答对是光标骑士出招，答错或超时是怪物反击。怪物按题目难度切换：★ NULL 史莱姆、★★ JOIN 魔像、★★★ 死锁魔龙（BOSS）。

- 顶部的 `FX` 按钮在 FULL（完整动画）、LITE（精简）、OFF（隐藏舞台）之间切换。
- 仿真套卷不放战斗舞台：考试交卷前不判对错，打斗会提前泄露答案。
- 想换成自己画的角色：把 PNG/GIF 放进 `public/sprites/`，再在 `src/lib/config.ts` 的 `SPRITE_FILES` 里写上文件名。网站是公开的，只放你自己画的或有权使用的图。

## 3D battle arena assets

The battle arena is a small three.js diorama (`src/lib/stage3d.ts`, loaded lazily). All models are Kenney packs (CC0),
in `public/assets/3d/<pack>/` (see `CREDITS.txt`).

- Scenes: one per chapter, defined as data in `src/lib/themes.ts` (floor tiles, back row, props, lights). With mixed
  chapters the scene changes when a new monster appears.
- Heroes and weapons: chosen on the Settings page (`#/settings`), saved in the browser.
- Rewards: every KO drops food (better food from harder monsters), plus a snack every 5-hit combo; collected food is
  shown in the pantry on the Settings page.
- To change which models are copied, edit `themes.ts` and run the copy script used during development
  (it reads `allModels()`).

## Battle economy

- Every correct answer heals the hero a little (+6 battle HP) and pays gold (5/8/12 by monster tier). A 3+ streak adds
  lifesteal (+12 HP); a 5+ streak doubles the gold. A KO pays a pile of gold and throws a healing potion (full heal for a BOSS).
- A wrong answer or time-out: the monster counter-attacks (12/18/26 HP). At 0 HP the hero is knocked down and gets back up
  with 50 HP — a run never ends because of it.
- Gold buys, from the bar under the arena: a potion (+40 HP), an elixir (full HP + one daily heart back), and shields
  (max 3; each one blocks a counter-attack AND keeps the daily heart for that wrong answer).
- Scenes are rebuilt with a fresh random scatter (mid layer, dark foreground framing, far silhouettes in the fog, floating
  embers / dust / pollen / snow) every time they load; the centre lane and the fighters' spots are always kept clear.
  Extra props come from Kenney Nature Kit and Furniture Kit (CC0).

## Cloud sync

`../cloud-sync.js` (repo root, loaded by every study page) copies the whole site's localStorage into one secret Gist
on the owner's GitHub account and merges it back on other devices (three-way merge against the last synced copy; the
ARCADE save is merged field by field). Connect it on the Save page with a GitHub token that has only the `gist` scope.
The token stays in that browser's localStorage under `pdbm-sync-token` and is never uploaded.
