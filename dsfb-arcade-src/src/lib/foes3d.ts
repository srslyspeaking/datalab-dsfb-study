// Tiered pixel roster and the optional guest rotation.
export type Tier = 1 | 2 | 3
export interface FoeInfo { id: string; name: string; zh: string; file: string; scale: number; statue?: boolean; yaw?: number; custom?:boolean; winged?:boolean; animated?:boolean }
const pet = (id: string, zh: string, scale = 1): FoeInfo => ({ id, name: id.toUpperCase(), zh, file: `pets/animal-${id}.glb`, scale,winged:['bee','parrot','mallard','chick','eagle','dragon'].includes(id) })
export const POOLS: Record<Tier, FoeInfo[]> = {
  1: [pet('chick', '小鸡'), pet('bunny', '兔兔'), pet('hamster', '仓鼠'), pet('mouse', '小鼠'), pet('bee', '蜜蜂'), pet('caterpillar', '毛毛虫'), pet('fish', '小鱼'),
    pet('penguin', '企鹅'), pet('axolotl', '六角恐龙'), pet('mallard', '小野鸭'), pet('squirrel', '松鼠'), pet('crab', '螃蟹'), pet('beetle', '甲虫'), pet('parrot', '鹦鹉')],
  2: [pet('fox', '狐狸'), pet('dog', '小狗'), pet('cat', '猫咪'), pet('raccoon', '浣熊'), pet('pig', '小猪'), pet('goat', '山羊'), pet('hog', '野猪'), pet('monkey', '猴子'),
    pet('koala', '考拉'), pet('skunk', '臭鼬'), pet('cow', '奶牛'), pet('deer', '小鹿'), pet('donkey', '毛驴'), pet('zebra', '斑马'), pet('eagle', '老鹰'),
    pet('tapir', '貘'), pet('platypus', '鸭嘴兽'), pet('beaver', '河狸'), pet('panda', '熊猫'), pet('jackalope', '鹿角兔'), pet('hyena', '鬣狗')],
  3: [pet('dragon', '小龙', 1.55), pet('crystal-golem', '水晶魔像', 1.55), pet('yeti', '雪怪', 1.5), pet('lion', '狮子', 1.5), pet('tiger', '老虎', 1.5),
    pet('buffalo', '水牛', 1.5), pet('elephant', '大象', 1.45), pet('unicorn', '独角兽', 1.5), pet('polar', '北极熊', 1.5), pet('giraffe', '长颈鹿', 1.35)],
}
export function pickFoe(tier: Tier, seed: number, heroModel = ''): FoeInfo {
  const p = POOLS[tier].filter(f => !heroModel || f.file !== heroModel.replace(':', '/') + '.glb')
  return p[Math.abs(seed * 2654435761 | 0) % p.length]
}

export const GUESTS:FoeInfo[]=[
  {id:'seraph',name:'SERAPH',zh:'守焰天使像',file:'relics:seraph',scale:1.04,custom:true,winged:true,yaw:1.83},
  {id:'scrap',name:'ONYX',zh:'小黑龙',file:'relics:scrap',scale:.91,custom:true,winged:true,yaw:1.93},
  {id:'nocturne',name:'NOCTURNE',zh:'夜翼蝙蝠',file:'relics:nocturne',scale:.68,custom:true,winged:true,animated:true,yaw:1.94},
  {id:'angler',name:'ANGLER',zh:'灯笼鮟鱇鱼',file:'relics:angler',scale:.85,custom:true,animated:true,yaw:1.78},
  {id:'bat',winged:true,name:'BAT',zh:'蓝莓蝙蝠',file:'kawaii/bat.glb',scale:.62,custom:true,yaw:2.02},
  {id:'flan',name:'FLAN',zh:'焦糖布丁猫',file:'kawaii/flan.glb',scale:.86,custom:true,yaw:2.04},
  {id:'ghast',name:'GHAST',zh:'腮红小幽灵',file:'kawaii/ghast.glb',scale:.93,custom:true,yaw:2.52},
]

export function encounter(tier:Tier,seed:number,kos:number,look:string,hero:string){
  const fixed=GUESTS.find(p=>p.id===look)
  if(fixed)return fixed
  const mixed=look!=='guest'&&look!=='pixel'
  const turn=mixed?Math.floor(kos/2):kos
  // Alternate groups only on a KO. Cycle through every visitor and
  // advance one slot per pixel turn, including pools of even length.
  if(look==='pixel'||(mixed&&kos%2===1)){
    const pool=POOLS[tier].filter(f=>f.file!==hero.replace(':','/')+'.glb')
    return pool[(seed+turn)%pool.length]
  }
  return GUESTS[(seed+turn)%GUESTS.length]
}
