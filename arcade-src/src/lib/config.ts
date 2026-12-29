// All tunable layout / rule settings live here, so they can be adjusted without touching the pages.
export const STAGES = [
  { id: 'S1', code: 'STAGE 01', title: 'DB 基础与架构', chapters: ['ch00', 'ch01', 'ch02', 'ch04'], blurb: '数据库方式 vs 文件方式、三层架构、DBMS 组件、数据质量与治理' },
  { id: 'S2', code: 'STAGE 02', title: 'ER / EER 与 UML 建模', chapters: ['ch03a', 'ch03b'], blurb: '基数（看对面）、弱实体、特化/泛化、UML 多重性' },
  { id: 'S3', code: 'STAGE 03', title: '关系模型与范式', chapters: ['ch06a', 'ch06b'], blurb: '键、函数依赖、1NF–4NF、EER 到关系的映射' },
  { id: 'S4', code: 'STAGE 04', title: 'SQL', chapters: ['ch07a', 'ch07b'], blurb: 'DDL、JOIN、GROUP BY/HAVING、子查询、视图与权限' },
  { id: 'S5', code: 'STAGE 05', title: '事务与并发控制', chapters: ['ch14'], blurb: '日志与恢复、并发问题、可串行化、2PL、隔离级别' },
  { id: 'S6', code: 'STAGE 06', title: '数据库 API', chapters: ['ch15'], blurb: '嵌入式 / 调用级 API、早晚绑定、ORM、REST' },
  { id: 'S7', code: 'STAGE 07', title: '数据仓库与 BI', chapters: ['ch17a', 'ch17b'], blurb: '星型/雪花模式、ETL、OLAP 操作、CUBE / ROLLUP' },
] as const

export const CHAPTER_LABEL: Record<string, string> = {
  ch00: 'Ch0 课程介绍', ch01: 'Ch1 基础概念', ch02: 'Ch2 架构与分类', ch03a: 'Ch3 EER/UML (1)', ch03b: 'Ch3 EER/UML (2)',
  ch04: 'Ch4 组织层面', ch06a: 'Ch6 关系模型 (1)', ch06b: 'Ch6 关系模型 (2)', ch07a: 'Ch7 SQL (1)', ch07b: 'Ch7 SQL (2)',
  ch14: 'Ch14 事务管理', ch15: 'Ch15 数据库 API', ch17a: 'Ch17 数仓/BI (1)', ch17b: 'Ch17 数仓/BI (2)',
}

export const KIND_LABEL: Record<string, string> = {
  exam_style: '考试题型', concept_check: '概念速测', exercise_variant: '练习变式', slide_exercise: '课件练习',
}

export const RULES = {
  dailyHp: 5,
  pointsPerCorrect: 100,
  comboEvery: 3,          // every 3 correct in a row raises the multiplier by 1
  maxMultiplier: 4,
  hintCost: 0.5,          // a hinted correct answer earns half points
  masteryForCoin: 0.8,
  graveIntervalsMin: [10, 60 * 24, 60 * 24 * 3, 60 * 24 * 7], // revive schedule
}

export const ARCADE = {
  blitzSeconds: [90, 180],
  blitzWrongPenalty: 2,
  blitzWarnAt: 10,
  hunterRoundSeconds: 180,
  hunterFindSeconds: 25,
  hunterAnswerSeconds: 15,
  hunterMissPenalty: 2,
  // The course slides (Ch0 p.11) only say: multiple choice, guess correction, score out of 20.
  // Exam length and number of questions are NOT in the slides: these defaults are adjustable assumptions.
  boss: { questions: 20, minutes: 40, wrongPenalty: 1 / 3 },
}

export const ERROR_GROUPS = [
  { id: 'read', label: '读题' }, { id: 'concept', label: '概念' }, { id: 'calc', label: '计算' },
  { id: 'judge', label: '判断' }, { id: 'state', label: '状态' },
] as const
export const ERROR_TAGS = [
  { id: 'misread', label: '审题漏条件', group: 'read' },
  { id: 'confused', label: '概念混淆', group: 'concept' },
  { id: 'skipped_step', label: '推导漏步', group: 'calc' },
  { id: 'edge_case', label: '边界算错', group: 'calc' },
  { id: 'negation', label: '没看到 NOT / FALSE', group: 'read' },
  { id: 'term', label: '英文术语没看懂', group: 'read' },
  { id: 'forgot', label: '定义 / 公式记不住', group: 'concept' },
  { id: 'wrong_tool', label: '方法用错场景', group: 'concept' },
  { id: 'formula', label: '公式套错 / 分母错', group: 'calc' },
  { id: 'arith', label: '算术 / 百分比 / 单位错', group: 'calc' },
  { id: 'distractor', label: '被干扰项带偏', group: 'judge' },
  { id: 'two_left', label: '二选一选错', group: 'judge' },
  { id: 'changed', label: '改答案改错了', group: 'judge' },
  { id: 'guess', label: '完全没把握，蒙的', group: 'state' },
  { id: 'rushed', label: '时间太赶', group: 'state' },
  { id: 'careless', label: '手滑点错', group: 'state' },
] as const

export const STUDY_SITE = 'https://srslyspeaking.github.io/datalab-dsfb-study/pdbm/'

// Optional image slots for the battle arena. Put your own PNG/GIF files in public/sprites/
// and write their file names here (e.g. 'sprites/hero.gif'). Empty = use the built-in pixel sprites.
export const SPRITE_FILES = { hero: '', foe1: '', foe2: '', foe3: '' }
