// Hand-made diagrams attached to specific questions (drawn as SVG by <Figure/>).
export type Fig =
  | { kind: 'decomp'; caption: string; root: string; why: string; children: string[] }
  | { kind: 'graph'; caption: string; nodes: string[]; edges: [string, string, string][]; cycle: boolean }
  | { kind: 'er'; caption: string; left: string; rel: string; right: string; leftCard: string; rightCard: string }

export const FIGURES: Record<string, Fig> = {
  'c06-13': { kind: 'decomp', caption: '2NF 分解（第 6 章 p.48）', root: 'R1(SSN, PNUMBER, PNAME, HOURS)', why: 'PNUMBER → PNAME：只靠半个主键', children: ['R11(SSN, PNUMBER, HOURS)', 'R12(PNUMBER, PNAME)'] },
  'c06-14': { kind: 'decomp', caption: '3NF 分解（第 6 章 p.50）', root: 'R1(SSN, ENAME, DNUMBER, DNAME, DMGRSSN)', why: 'SSN → DNUMBER → DNAME：传递依赖', children: ['R11(SSN, ENAME, DNUMBER)', 'R12(DNUMBER, DNAME, DMGRSSN)'] },
  'c06-16': { kind: 'decomp', caption: 'BCNF 分解（第 6 章 p.56）', root: 'R1(SUPNR, SUPNAME, PRODNR, QUANTITY)', why: 'SUPNR → SUPNAME，但 SUPNR 不是超键', children: ['R11(SUPNR, PRODNR, QUANTITY)', 'R12(SUPNR, SUPNAME)'] },
  'c06-17': { kind: 'decomp', caption: '4NF 分解（第 6 章 p.57–59）', root: 'R1(course, instructor, textbook)', why: 'course →→ textbook，与 instructor 无关', children: ['R11(course, textbook)', 'R12(course, instructor)'] },
  't14-10': { kind: 'graph', caption: '优先图：有环 → 不可串行化（第 14 章 p.29）', nodes: ['T1', 'T2'], edges: [['T1', 'T2', 'T1 写 x 后 T2 读 x'], ['T2', 'T1', 'T2 写 y 后 T1 读 y']], cycle: true },
  't14-14': { kind: 'graph', caption: '等待图：有环 → 死锁（第 14 章 p.45）', nodes: ['T1', 'T2'], edges: [['T1', 'T2', 'T1 等 T2 的锁'], ['T2', 'T1', 'T2 等 T1 的锁']], cycle: true },
  'c03-7': { kind: 'er', caption: '课程记法：基数写在对面那一端（第 3 章 p.23）', left: 'STUDENT', rel: 'ENROLLED FOR', right: 'COURSE', leftCard: '0..N', rightCard: '1..M' },
}
