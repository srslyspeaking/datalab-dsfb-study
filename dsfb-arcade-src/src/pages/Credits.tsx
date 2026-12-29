import { HEROES } from '../lib/themes'

/** CC BY needs attribution: every anime model, its author and where it came from. */
export default function Credits() {
  const anime = HEROES.filter(h => h.statue)
  return (
    <section className="frame p-6 grid gap-4">
      <h1 className="px text-[22px] text-[var(--pink)] m-0">素材署名 · CREDITS</h1>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">二次元角色（Sketchfab · CC BY 4.0）</h2>
        <ul className="m-0 pl-5 grid gap-1">
          {anime.map(h => <li key={h.id}>{h.zh}（{h.en}）· 作者 {h.by} · {h.src ? <a href={h.src} target="_blank" rel="noreferrer">原模型页 ↗</a> : '原模型页待补'} · 许可 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · 改动：减面、压缩贴图、去掉法线贴图、自动绑定骨骼并加上程序动画</li>)}
        </ul>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">武器模型</h2>
        <p className="m-0">暗王魔剑（Darklord Weapons，用户提供的模型文件）· 作者与许可待补 · 改动：只保留剑身和剑柄、压缩贴图。</p>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">场景、小怪与道具（Kenney · CC0）</h2>
        <p className="m-0">Mini Dungeon、Cube Pets、Nature Kit、Furniture Kit 等 Kenney 素材包，<a href="https://kenney.nl" target="_blank" rel="noreferrer">kenney.nl</a>，公共领域（CC0）。</p>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">题目</h2>
        <p className="m-0">按 Data Science for Business 课件整理，出处写在每道题的解析里。</p>
      </div>
    </section>
  )
}
