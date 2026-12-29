import type { Fig } from '../lib/figures'

const C = { cyan: 'var(--cyan)', green: 'var(--green)', amber: 'var(--amber)', red: 'var(--red)', text: 'var(--text)', muted: 'var(--muted)', panel: 'var(--panel2)' }
const T = (p: { x: number; y: number; s?: number; c?: string; a?: 'start' | 'middle' | 'end'; children: string }) =>
  <text x={p.x} y={p.y} fill={p.c || C.text} fontSize={p.s || 13} textAnchor={p.a || 'middle'} fontFamily="JetBrains Mono, PingFang SC, sans-serif">{p.children}</text>

export function Figure({ fig }: { fig: Fig }) {
  if (fig.kind === 'decomp') {
    const w = 620, n = fig.children.length, cw = w / n
    return <figure className="frame p-3 mt-3"><svg viewBox={`0 0 ${w} 190`} className="w-full" role="img" aria-label={fig.caption}>
      <rect x={110} y={8} width={400} height={34} fill={C.panel} stroke={C.red} strokeWidth={3} />
      <T x={310} y={30}>{fig.root}</T>
      <T x={310} y={66} s={12} c={C.amber}>{'✂ ' + fig.why}</T>
      {fig.children.map((c, i) => {
        const cx = cw * i + cw / 2
        return <g key={c}>
          <path d={`M310 76 V96 H${cx} V128`} stroke={C.cyan} strokeWidth={3} fill="none" />
          <rect x={cx - cw / 2 + 10} y={130} width={cw - 20} height={34} fill={C.panel} stroke={C.green} strokeWidth={3} />
          <T x={cx} y={152} s={12}>{c}</T>
        </g>
      })}
    </svg><figcaption className="px text-[13px] text-[var(--muted)] mt-1">{fig.caption}</figcaption></figure>
  }
  if (fig.kind === 'graph') {
    const pos: Record<string, [number, number]> = { [fig.nodes[0]]: [150, 85], [fig.nodes[1]]: [470, 85] }
    return <figure className="frame p-3 mt-3"><svg viewBox="0 0 620 175" className="w-full" role="img" aria-label={fig.caption}>
      <defs><marker id="ar" markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={fig.cycle ? C.red : C.cyan} /></marker></defs>
      {fig.edges.map(([a, b, label], i) => {
        const [x1] = pos[a], [x2] = pos[b], up = i === 0, y = up ? 45 : 125
        return <g key={i}><path d={`M${x1 + (x2 > x1 ? 36 : -36)} 85 Q 310 ${up ? 5 : 165} ${x2 + (x2 > x1 ? -38 : 38)} 85`} stroke={fig.cycle ? C.red : C.cyan} strokeWidth={3} fill="none" markerEnd="url(#ar)" />
          <T x={310} y={up ? y - 14 : y + 24} s={12} c={C.amber}>{label}</T></g>
      })}
      {fig.nodes.map(n => <g key={n}><rect x={pos[n][0] - 34} y={65} width={68} height={40} fill={C.panel} stroke={C.text} strokeWidth={3} /><T x={pos[n][0]} y={90} s={15}>{n}</T></g>)}
    </svg><figcaption className="px text-[13px] text-[var(--muted)] mt-1">{fig.caption}</figcaption></figure>
  }
  return <figure className="frame p-3 mt-3"><svg viewBox="0 0 620 130" className="w-full" role="img" aria-label={fig.caption}>
    <rect x={20} y={45} width={140} height={44} fill={C.panel} stroke={C.cyan} strokeWidth={3} /><T x={90} y={72}>{fig.left}</T>
    <polygon points="310,30 400,67 310,104 220,67" fill={C.panel} stroke={C.amber} strokeWidth={3} /><T x={310} y={72} s={11}>{fig.rel}</T>
    <rect x={460} y={45} width={140} height={44} fill={C.panel} stroke={C.cyan} strokeWidth={3} /><T x={530} y={72}>{fig.right}</T>
    <line x1={160} y1={67} x2={220} y2={67} stroke={C.text} strokeWidth={3} /><line x1={400} y1={67} x2={460} y2={67} stroke={C.text} strokeWidth={3} />
    <T x={190} y={58} s={12} c={C.green}>{fig.leftCard}</T><T x={430} y={58} s={12} c={C.green}>{fig.rightCard}</T>
    <T x={310} y={124} s={11} c={C.muted}>{`${fig.leftCard} 写在 STUDENT 旁，描述的是对面 COURSE 每门课有多少学生`}</T>
  </svg><figcaption className="px text-[13px] text-[var(--muted)] mt-1">{fig.caption}</figcaption></figure>
}
