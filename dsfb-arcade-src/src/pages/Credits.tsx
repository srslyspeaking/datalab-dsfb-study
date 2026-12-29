import { HEROES } from '../lib/themes'

/** CC BY needs attribution: every anime model, its author and where it came from. */
export default function Credits() {
  const anime = HEROES.filter(h => h.statue)
  return (
    <section className="frame p-6 grid gap-4">
      <h1 className="px text-[22px] text-[var(--pink)] m-0">素材署名 · CREDITS</h1>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">二次元角色（Sketchfab）</h2>
        <ul className="m-0 pl-5 grid gap-1">
          {anime.map(h => <li key={h.id}>{h.zh}（{h.en}）· 作者 {h.by} · {h.src ? <a href={h.src} target="_blank" rel="noreferrer">原模型页 ↗</a> : '原模型页待补'} · 许可 {h.share ? <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0（含改制模型）</a> : <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>} · 改动：减面、压缩贴图、去掉法线贴图、自动绑定骨骼并加上程序动画</li>)}
        </ul>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">武器模型</h2>
        <p className="m-0">暗王魔剑（Darklord Weapons，用户提供的模型文件）· 作者 Eveston - Elite Big Speakerman - Hugo（@EvesStudio2008）· <a href="https://sketchfab.com/3d-models/darklord-sword-4eeff893eaab4e9fb29eb133c9bbbbab">模型页</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · 改动：只保留剑身和剑柄、压缩贴图。</p>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">远景素材（Sketchfab）</h2>
        <p>以下模型经过取景、材质调整和透明背景渲染，用作分层远景。均采用 <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> 许可。</p>
        <ul className="pl-5 grid gap-1">
          <li><a href="https://sketchfab.com/3d-models/low-poly-forest-74e0a8f713bb4998a678bffe0e40a455">Low Poly Forest</a> · mikeW (@mikewee)</li>
          <li><a href="https://sketchfab.com/3d-models/pine-forest-at-sunset-bef89be6b189456095db79107045d726">Pine Forest at Sunset</a> · Jagobo</li>
          <li><a href="https://sketchfab.com/3d-models/first-snow-fca1d21541724148a38f7636777394fa">First snow</a> · nedo</li>
          <li><a href="https://sketchfab.com/3d-models/dae-villages-ancient-greek-bakery-364b1b220b1943999d69180b5f322ca5">DAE Villages | Ancient Greek Bakery</a> · Bram Verheyen</li>
        </ul>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">小怪、近景与道具（Kenney · CC0）</h2>
        <p className="m-0">Mini Dungeon、Cube Pets、Nature Kit、Furniture Kit 等 Kenney 素材包，<a href="https://kenney.nl" target="_blank" rel="noreferrer">kenney.nl</a>，公共领域（CC0）。</p>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">题目</h2>
        <p className="m-0">按 Data Science for Business 课件整理，出处写在每道题的解析里。</p>
      </div>
    </section>
  )
}
