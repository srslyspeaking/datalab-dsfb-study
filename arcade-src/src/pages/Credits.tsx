import { HEROES } from '../lib/themes'

/** CC BY needs attribution: every anime model, its author and where it came from. */
export default function Credits() {
  const anime = HEROES.filter(h => h.statue)
  return (
    <section className="frame p-6 grid gap-4">
      <h1 className="px text-[22px] text-[var(--pink)] m-0">素材署名 · CREDITS</h1>
      <p className="m-0">12 首场景器乐使用 OpenAI Sound 生成并剪辑。</p>
      <section>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">对战伙伴</h2>
        <p>以下模型由用户提供，均采用 <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> 许可。针对网页战斗调整了大小、材质与动作。</p>
        <ul className="grid gap-1">
          <li>蓝莓蝙蝠 · <a href="https://sketchfab.com/3d-models/kawaii-bat-188edd81e933434ba14b59675537c755">Kawaii Bat</a> · Robert (@robert22)，原页另署 Carlos Behrens3D。精简网格，分离翅膀并加入扇翼动画。</li>
          <li>焦糖布丁猫 · <a href="https://sketchfab.com/3d-models/flan-kawaii-0f9fd4b5fce04594a4fc53e26a40f3b6">Flan_Kawaii</a> · Mafer Luna。选取主角和两只小鸡，分离尾巴并加入跳跃动画。</li>
          <li>腮红小幽灵 · <a href="https://sketchfab.com/3d-models/kawaii-ghast-minecraft-baaa4decdc6745928f8ac0710e5230c8">Kawaii Ghast Minecraft</a> · autthapinya555。校正贴图方向，加入悬浮和触须摆动。</li>
        </ul>
      </section>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">二次元角色（Sketchfab）</h2>
        <ul className="m-0 pl-5 grid gap-1">
          {anime.map(h => <li key={h.id}>{h.zh}（{h.en}）· 作者 {h.by} · {h.src ? <a href={h.src} target="_blank" rel="noreferrer">原模型页 ↗</a> : '原模型页待补'} · 许可 {h.share ? <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0（含改制模型）</a> : <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>} · {h.id==='sol'?'保留原始骨架，压缩模型和贴图，制作程序动画':'减面、压缩贴图、调整骨骼并加上程序动画'}</li>)}
        </ul>
        <p>绯樱舞姬的露趾高跟鞋采用 Lavisher（@Lavish3r）的 <a href="https://sketchfab.com/3d-models/high-heels-peep-toes-1fce9cf2512a431580ea2c1bdcdd2157">High heels peep toes</a>（Sketchfab Free Standard）。为适配角色，调整了鞋楦与尺寸，精简网格、压缩贴图，分别绑定左右脚。</p>
        <p>绯樱舞姬（Stand pose women）沿用原装造型，补建双腿并调整脚部。白夜游侠（2B The Yo R Ha // Android Warrior）移除了固定武器。两者均重建了手部和部分衣袖。兔女郎荷官重设了右手、纸牌和发丝的绑定权重。曦光舞者（Sol）沿用原有骨架和蒙皮，适配了舞蹈、衣摆和发梢动作。</p>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">武器模型</h2>
        <p><a href="https://sketchfab.com/3d-models/low-poly-stm-556-bd1b7c5385724474b6efff71b0b0bb1a">Low-poly STM-556</a> · D_U · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> · 清理展示零件，重做材质并适配双手握持。</p>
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
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">武器与战斗特效</h2>
        <p><a href="https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Skeletons-1.0" target="_blank" rel="noreferrer">KayKit Skeletons 1.0</a> · Kay Lousberg · CC0。战斧、刀刃与法杖经过重新配色和握点适配。</p>
        <p><a href="https://github.com/2606360985/ThreeJSVFX-Demo" target="_blank" rel="noreferrer">ThreeJSVFX Demo</a> · mohamedachrefelouafi · <a href="./elemental-license.txt" target="_blank" rel="noreferrer">MIT</a>。移植光束、闪电及元素冲击波着色器。</p>
      </div>
      <div>
        <h2 className="px text-[16px] text-[var(--cyan)] m-0 mb-2">题目</h2>
        <p className="m-0">按 Principles of Database Management 课件整理，有原始页码的题目可在解析里打开对应课件。</p>
        <p>公式排版使用 <a href="https://katex.org/">KaTeX</a> · Khan Academy and other contributors · <a href="./katex-license.txt">MIT</a>。</p>
      </div>
    </section>
  )
}
