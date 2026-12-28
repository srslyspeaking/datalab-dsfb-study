// All tunable layout / rule settings live here, so they can be adjusted without touching the pages.
export const STAGES = [
  { id: 'S1', code: 'STAGE 01', title: '数据科学入门与预处理', chapters: ['dsfb-01', 'dsfb-02'], blurb: '数据科学流程、数据类型、抽样、缺失值、WOE 与编码' },
  { id: 'S2', code: 'STAGE 02', title: '决策树与模型评估', chapters: ['dsfb-03', 'dsfb-04'], blurb: '熵与信息增益、剪枝、划分样本、交叉验证、AUC 与数据泄漏' },
  { id: 'S3', code: 'STAGE 03', title: 'KNN、集成、回归与神经网络', chapters: ['dsfb-05', 'dsfb-06'], blurb: '偏差与方差、bagging / 随机森林 / boosting、逻辑回归、反向传播' },
  { id: 'S4', code: 'STAGE 04', title: '时间序列与无监督学习', chapters: ['dsfb-07', 'dsfb-08'], blurb: '自相关、平滑与 ARIMA、聚类、关联规则、序列规则' },
  { id: 'S5', code: 'STAGE 05', title: 'Uplift 与成本敏感', chapters: ['dsfb-09', 'dsfb-10'], blurb: '因果推断、uplift 建模、成本收益矩阵、阈值调优' },
  { id: 'S6', code: 'STAGE 06', title: '信用风险建模', chapters: ['credit-01', 'credit-02'], blurb: '巴塞尔协议、PD / LGD / EAD、申请评分与评级体系' },
  { id: 'S7', code: 'STAGE 07', title: '客座讲座', chapters: ['guest-03', 'guest-04', 'guest-05'], blurb: '（Gen）AI 落地挑战、Data Acceleration、海关欺诈检测' },
] as const

export const CHAPTER_LABEL: Record<string, string> = {
  'dsfb-01': 'Ch1 数据科学', 'dsfb-02': 'Ch2 预处理', 'dsfb-03': 'Ch3 决策树', 'dsfb-04': 'Ch4 后处理与评估',
  'dsfb-05': 'Ch5 KNN 与集成', 'dsfb-06': 'Ch6 回归与神经网络', 'dsfb-07': 'Ch7 时间序列', 'dsfb-08': 'Ch8 聚类与关联规则',
  'dsfb-09': 'Ch9 Uplift 与因果', 'dsfb-10': 'Ch10 成本敏感', 'credit-01': '信用风险 L1', 'credit-02': '信用风险 L2',
  'guest-03': '客座 · GenAI', 'guest-04': '客座 · Data Tribe', 'guest-05': '客座 · 欺诈检测',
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
  // Mock exam defaults (adjustable): 20 questions, 40 minutes, a wrong answer costs 1/3.
  boss: { questions: 20, minutes: 40, wrongPenalty: 1 / 3 },
}

export const ERROR_TAGS = [
  { id: 'misread', label: '审题漏条件' },
  { id: 'confused', label: '概念混淆' },
  { id: 'skipped_step', label: '推导漏步' },
  { id: 'edge_case', label: '边界算错' },
] as const

export const STUDY_SITE = 'https://srslyspeaking.github.io/datalab-dsfb-study/'

// Optional image slots for the battle arena. Put your own PNG/GIF files in public/sprites/
// and write their file names here (e.g. 'sprites/hero.gif'). Empty = use the built-in pixel sprites.
export const SPRITE_FILES = { hero: '', foe1: '', foe2: '', foe3: '' }
