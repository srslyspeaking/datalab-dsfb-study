import type { ProcKind } from './weapons3d'
// Scenes, heroes, weapons and food rewards for the 3D arena. See Credits for sources.
// A model is named 'pack:file', e.g. 'shop:shelf-boxes' → assets/3d/shop/shelf-boxes.glb.

export interface Prop {
  m: string | string[]          // one model, or several stacked bottom → top
  x: number; z: number; ry?: number
  h?: number                    // target height in scene units (hero ≈ 1.05)
  s?: number                    // or an explicit scale
  y?: number                    // lift (for floating things)
  bob?: number                  // bob amplitude: floats / boats
}
export interface Back { m: string[]; mode: 'wall' | 'tile' | 'scatter'; h?: number; s?: number; z?: number; step?: number; ry?: number }
export interface Theme {
  id: string; zh: string; en: string; chapters: string[]
  bg: [string, string]; fog: number
  hemi: [number, number, number]; sun: [number, number]
  accent: { color: number; power: number; pos: [number, number, number]; flicker?: boolean }
  floor: { m: string[]; rows?: Record<number, string[] | null> }   // '' in a list leaves that cell empty
  ground?: number                                                  // flat colour under the tiles
  back?: Back[]
  props: Prop[]
  water?: number
  snow?: boolean
  // depth layers, placed at random each time the scene is built (the centre lane and the fighters' feet stay clear)
  mid?: Scatter; fore?: Scatter; far?: Scatter
  air?: Air
  mood?: { boss: number }      // fog tint when a BOSS is on stage
}
export interface Scatter { m: string[]; n: number; h: [number, number] }
export interface Air { kind: 'embers' | 'dust' | 'snow' | 'pollen' | 'sparkle'; color: number; n: number }

const P = (m: Prop['m'], x: number, z: number, h?: number, ry = 0, extra: Partial<Prop> = {}): Prop => ({ m, x, z, h, ry, ...extra })

function trail(pines: boolean): Theme {
  return {
    id: pines ? 'pines' : 'mill', zh: pines ? '暮色松林' : '风车面包坊', en: pines ? 'PINES' : 'MILL',
    chapters: [pines ? 'credit-02' : 'credit-01'],
    bg: pines ? ['#ffbc78', '#66475f'] : ['#a7eef8','#659ccc'],
    fog: pines ? 0xbe7885 : 0x9fcee0, hemi: [0xfff8ea, 0x645778, 1.55], sun: [pines ? 0xffc479 : 0xffedd4, 2.1],
    accent: { color: pines ? 0xff9446 : 0xffd695, power: 5, pos: [-1,2.4,.4] },
    floor: { m: ['forest:patch-grass', '', 'forest:patch-grass'], rows: { 0: ['forest:patch-dirt'], 1: ['forest:patch-dirt'] } },
    ground: pines ? 0x837441 : 0x669649,
    props: [
      P('forest:tree-high',-3.1,-2.3,3.8), P('forest:tree',2.95,-2.45,3.05),
      P('forest:tree-high',4.4,-2.25,3.8), P('forest:fence',-1.9,-1.55,.44),
      P('forest:fence',1.9,-1.55,.44), P('forest:flag',2.15,-1.75,1.24),
      P('forest:plant',-.7,-1.55,.25), P('forest:stones',.9,-1.5,.2),
      P('forest:rocks-low',-2.85,2.1,.22), P('forest:plant',2.3,2.1,.19),
    ],
    air: {kind: pines ? 'embers':'pollen', n: 74, color: pines ? 0xffaa45 : 0xfff9cd},
    mood: {boss: pines ? 0x8c4764 : 0x836daa},
  }
}
export const THEMES: Theme[] = [
  trail(false), trail(true),
  {
    id: 'arcade', zh: '街机厅', en: 'ARCADE HALL', chapters: ['dsfb-01'],
    bg: ['#2a1840', '#120a1e'], fog: 0x1a0f26, hemi: [0xe6d6ff, 0x2a1838, 1.15], sun: [0xffffff, 1.4],
    accent: { color: 0xff4fd8, power: 12, pos: [2.4, 1.8, -0.4] },
    floor: { m: ['arcade:floor'] },
    back: [{ m: ['arcade:wall', 'arcade:wall-window', 'arcade:wall', 'arcade:wall'], mode: 'wall', h: 1.5 }],
    props: [
      P('arcade:arcade-machine', -2.4, -1.6, 1.15, 0.3), P('arcade:arcade-machine', -1.55, -1.85, 1.15, 0.1),
      P('arcade:claw-machine', 2.5, -1.5, 1.35, -0.3), P('arcade:prize-wheel', 0.25, -2.0, 1.2),
      P('arcade:basketball-game', 1.45, -1.85, 1.1, -0.1), P('arcade:pinball', -3.2, 0.4, 0.9, 1.2),
      P('arcade:dance-machine', 3.3, 0.5, 0.9, -1.2), P('arcade:vending-machine', -3.6, -1.4, 1.4, 0.6),
      P('arcade:ticket-machine', 3.7, -1.3, 1.0, -0.6), P('arcade:air-hockey', 2.9, 2.0, 0.6, -0.4),
      P('arcade:column', -4.6, -1.9, 1.6), P('arcade:column', 4.6, -1.9, 1.6),
    ],
  },
  {
    id: 'shop', zh: '便利店', en: 'MINI MART', chapters: ['dsfb-02', 'guest-04'],
    bg: ['#203038', '#0f171c'], fog: 0x14202a, hemi: [0xf2f6ff, 0x2a3036, 1.3], sun: [0xfff4e0, 1.5],
    accent: { color: 0xfff1c9, power: 8, pos: [0, 2.2, -0.8] },
    floor: { m: ['shop:floor'], rows: { 2: ['shop:floor-wood'], 3: ['shop:floor-wood'] } },
    back: [{ m: ['shop:wall', 'shop:wall-window', 'shop:wall'], mode: 'wall', h: 1.5 }],
    props: [
      P('shop:shelf-boxes', -2.5, -1.7, 1.2), P('shop:shelf-bags', -1.6, -1.85, 1.2),
      P('shop:freezers-standing', 2.45, -1.75, 1.4), P('shop:display-fruit', -3.2, 0.3, 0.7, 0.4),
      P('shop:display-bread', 3.2, 0.2, 0.8, -0.4), P('shop:cash-register', 0.4, -1.95, 0.8),
      P('shop:shopping-cart', 2.9, 1.6, 0.7, -0.6), P('shop:gacha-machine', -3.6, -1.2, 1.0, 0.5),
      P('shop:display-flowers', 3.8, -1.0, 0.8, -0.5), P('shop:shopping-basket', -2.6, 1.8, 0.3, 0.3),
      P('shop:column', -4.6, -1.9, 1.6), P('shop:column', 4.6, -1.9, 1.6),
    ],
  },
  {
    id: 'space', zh: '太空站', en: 'SPACE STATION', chapters: ['dsfb-06', 'guest-03'],
    bg: ['#16203a', '#0a0f1e'], fog: 0x0d1426, hemi: [0xcfe2ff, 0x1a2236, 1.15], sun: [0xe6f0ff, 1.5],
    accent: { color: 0x38d6ff, power: 12, pos: [-2.0, 1.8, -0.6] },
    floor: { m: ['space:floor', 'space:floor', 'space:floor-detail', 'space:floor-panel'] },
    back: [{ m: ['space:wall', 'space:wall-window', 'space:wall-detail', 'space:wall-window', 'space:wall-pillar'], mode: 'wall', h: 1.6 }],
    props: [
      P('space:computer-wide', -2.4, -1.8, 0.8), P('space:computer-system', -1.5, -1.95, 1.2),
      P('space:container', 2.6, -1.6, 0.8, 0.3), P('space:container-tall', 3.3, -1.85, 1.3),
      P('space:table-display-planet', -3.2, 0.3, 0.9, 0.5), P('space:chair-headrest', 3.1, 0.6, 0.7, -0.9),
      P('space:skip-rocks', 3.6, 1.7, 0.6, -0.3), P('space:rocks', -3.5, 1.6, 0.4),
    ],
  },
  {
    id: 'forest', zh: '森林', en: 'GREEN WOODS', chapters: ['dsfb-03'],
    bg: ['#2c4a3a', '#13201a'], fog: 0x1a2a22, hemi: [0xeaffdc, 0x223322, 1.2], sun: [0xfff2cc, 1.7],
    accent: { color: 0xffd27a, power: 7, pos: [1.5, 2.6, 0.5] },
    floor: { m: ['forest:patch-grass', 'forest:patch-grass', '', 'forest:patch-dirt', ''] }, ground: 0x5f9f4f,
    back: [{ m: ['forest:tree-high', 'forest:tree', 'forest:tree'], mode: 'scatter', h: 1.9, step: 0.85, z: -2.4 }],
    props: [
      P('forest:tent', 2.6, -1.4, 1.0, -0.4), P('forest:rocks-high', -2.7, -1.6, 1.1),
      P('forest:target', 3.3, 0.6, 0.75, -0.8), P('forest:target', 3.7, -0.4, 0.75, -1.0),
      P('forest:flag', -1.8, -1.8, 1.0), P('forest:fence', -3.2, 1.3, 0.45, 0.3),
      P('forest:stones', -2.5, 1.7, 0.25), P('forest:plant', 2.3, 1.9, 0.5),
      P('forest:rocks-low', 0.4, -1.9, 0.4), P('forest:building-platform', -3.6, -0.4, 0.6),
    ],
  },
  {
    id: 'camp', zh: '荒野营地', en: 'WILD CAMP', chapters: ['dsfb-05'],
    bg: ['#3a2a24', '#1a120e'], fog: 0x24180f, hemi: [0xfff0dc, 0x33241a, 1.05], sun: [0xffe2b8, 1.4],
    accent: { color: 0xff8a2a, power: 14, pos: [0.05, 0.7, -1.35], flicker: true },
    floor: { m: ['forest:patch-dirt', '', 'forest:patch-grass', ''] }, ground: 0x8c5e3e,
    back: [{ m: ['survival:tree-autumn-tall', 'survival:tree-tall', 'survival:tree-autumn'], mode: 'scatter', h: 1.8, step: 0.8, z: -2.4 }],
    props: [
      P('survival:campfire-pit', 0.05, -1.4, 0.3), P('survival:tent-canvas', -2.6, -1.5, 1.0, 0.4),
      P('survival:workbench', 2.6, -1.6, 0.7, -0.3), P('survival:barrel', 3.3, 0.4, 0.6),
      P('survival:box-large', -3.2, 0.5, 0.55, 0.4), P('survival:resource-wood', 2.7, 1.6, 0.35, 0.6),
      P('survival:signpost', -3.6, -0.6, 0.9, 0.5), P('survival:rock-a', 3.8, -0.8, 0.5),
      P('survival:bedroll', -2.4, 1.6, 0.18, 0.2),
    ],
  },
  {
    id: 'dungeon', zh: '地下城', en: 'DUNGEON', chapters: ['dsfb-08'],
    bg: ['#2a2638', '#14121c'], fog: 0x14121c, hemi: [0xcfd8ff, 0x2a2233, 1.25], sun: [0xffffff, 1.6],
    accent: { color: 0xffa24a, power: 14, pos: [-2.2, 2.0, -0.6], flicker: true },
    floor: { m: ['dungeon:floor', 'dungeon:floor', 'dungeon:floor', 'dungeon:floor-detail'] },
    back: [{ m: ['dungeon:wall'], mode: 'wall', s: 1 }],
    props: [
      P('dungeon:column', -3.2, -1.6, undefined, 0, { s: 1 }), P('dungeon:column', 3.2, -1.6, undefined, 0, { s: 1 }),
      P('dungeon:banner', -0.9, -2.38, undefined, 0, { s: 1 }), P('dungeon:banner', 0.9, -2.38, undefined, 0, { s: 1 }),
      P('dungeon:barrel', -3.3, 0.2, undefined, 0.4, { s: 0.9 }), P('dungeon:barrel', -2.9, -0.7, undefined, 1.1, { s: 0.8 }),
      P('dungeon:chest', 3.1, -0.5, undefined, -0.6, { s: 0.9 }), P('dungeon:rocks', 2.6, 1.3, undefined, 0.8, { s: 0.8 }),
      P('dungeon:stones', -2.4, 1.4, undefined, 0.3, { s: 1 }), P('dungeon:pot', 3.4, 0.6, undefined, 0, { s: 0.8 }),
    ],
  },
  {
    id: 'towers', zh: '塔防草原', en: 'TOWER FIELDS', chapters: ['dsfb-04'],
    bg: ['#2c4a6a', '#16263a'], fog: 0x1c2c40, hemi: [0xeaf4ff, 0x26331f, 1.25], sun: [0xfff6dc, 1.7],
    accent: { color: 0xfff0b0, power: 6, pos: [0, 2.8, 0.6] },
    floor: { m: ['tower:tile'] },
    back: [{ m: ['tower:tile-tree', 'tower:tile-hill', 'tower:tile-tree-double', 'tower:tile-rock', 'tower:tile-tree-quad', 'tower:tile-crystal'], mode: 'tile', z: -3 }],
    props: [
      P(['tower:tower-round-bottom-a', 'tower:tower-round-middle-a', 'tower:tower-round-roof-a'], -2.7, -1.6, 2.0),
      P(['tower:tower-round-bottom-b', 'tower:tower-round-top-b'], 2.8, -1.7, 1.2),
      P('tower:detail-crystal-large', -3.3, 0.6, 0.6), P('tower:detail-tree-large', 3.4, 0.5, 0.9),
      P('tower:detail-rocks', 2.6, 1.8, 0.3), P('tower:wood-structure', 3.8, -0.7, 0.45),
      P('tower:enemy-ufo-a', 1.8, -1.3, 0.55, 0, { y: 2.0, bob: 0.12 }), P('tower:enemy-ufo-b', -1.2, -1.7, 0.5, 0, { y: 2.3, bob: 0.1 }),
    ],
  },
  {
    id: 'harbor', zh: '港口码头', en: 'HARBOR', chapters: ['dsfb-07', 'guest-05'],
    bg: ['#3a5e86', '#1a2b44'], fog: 0x22344c, hemi: [0xf0f6ff, 0x1e3048, 1.25], sun: [0xffe6c8, 1.6],
    accent: { color: 0xffb36b, power: 7, pos: [2.0, 2.4, 0.4] },
    floor: { m: ['shop:floor-wood'], rows: { [-2]: null } },
    water: 0x2a86c0,
    props: [
      P('water:boat-sail-a', -2.3, -4.3, 2.6, 0.6, { bob: 0.06 }), P('water:boat-fishing-small', 1.9, -3.7, 1.6, -0.4, { bob: 0.07 }),
      P('water:boat-row-small', 3.3, -2.4, 0.45, 0.3, { bob: 0.05 }), P('water:buoy', 0.2, -3.0, 0.7, 0, { bob: 0.08 }),
      P('water:ship-small', 6, -9, 4, -0.3, { bob: 0.04 }),
      P('water:cargo-container-a', -3.4, -0.6, 1.0, 1.57), P('water:cargo-pile-a', 3.5, -0.5, 1.3, -0.3),
      P('survival:barrel', 2.6, 1.6, 0.55), P('survival:box-large', -2.6, 1.7, 0.5, 0.4),
    ],
  },
  {
    id: 'street', zh: '复古街区', en: 'OLD TOWN', chapters: [],
    bg: ['#3a3346', '#17141e'], fog: 0x1d1a26, hemi: [0xf2eaff, 0x2a2430, 1.15], sun: [0xfff0dc, 1.4],
    accent: { color: 0xffd58a, power: 12, pos: [2.4, 1.9, -1.4] },
    floor: { m: ['urban:road-asphalt-pavement'], rows: { 0: ['urban:road-asphalt-center'], 1: ['urban:road-asphalt-center'] } },
    back: [{ m: ['urban:wall-a-flat-window', 'urban:wall-b-door', 'urban:wall-a-garage', 'urban:wall-b-flat-window', 'urban:wall-a-window'], mode: 'wall', h: 1.8, z: -2.6, ry: Math.PI }],
    props: [
      P('cars:taxi', -3.3, 1.6, 0.9, 1.57), P('cars:police', 3.4, -1.0, 0.85, -1.4),
      P('cars:cone', 2.4, 1.4, 0.32), P('cars:cone', 2.0, 1.85, 0.32),
      P('urban:detail-dumpster-closed', -2.4, -1.8, 0.55), P('urban:detail-bench', 1.2, -1.95, 0.35),
      P('urban:tree-park-large', -3.8, -1.6, 1.6), P('urban:detail-light-single', 2.4, -1.8, 1.5),
    ],
  },
  {
    id: 'snow', zh: '雪原', en: 'SNOWFIELD', chapters: ['dsfb-09', 'dsfb-10'],
    bg: ['#4a5a78', '#1e2638'], fog: 0x2a3550, hemi: [0xe8f0ff, 0x3a4660, 1.0], sun: [0xe6f2ff, 1.2],
    accent: { color: 0xbfe6ff, power: 6, pos: [-1.5, 2.6, 0.4] },
    floor: { m: ['tower:snow-tile'] },
    back: [{ m: ['tower:snow-tile-tree', 'tower:snow-tile-hill', 'tower:snow-tile-tree-double', 'tower:snow-tile-rock', 'tower:snow-tile-tree-quad', 'tower:snow-tile-crystal'], mode: 'tile', z: -3 }],
    props: [
      P('tower:snow-detail-crystal-large', -3.2, 0.4, 0.7), P('tower:snow-detail-tree-large', 3.3, 0.4, 1.0),
      P('tower:snow-wood-structure', 2.7, -1.6, 0.45), P(['tower:tower-round-bottom-c', 'tower:tower-round-middle-c', 'tower:tower-round-roof-c'], -2.7, -1.7, 2.0),
      P('tower:enemy-ufo-c', 1.6, -1.4, 0.55, 0, { y: 2.1, bob: 0.12 }), P('tower:snow-detail-rocks', 2.5, 1.8, 0.3),
    ],
  },
  {
    id:'grove',zh:'浮光灵树',en:'LUMEN GROVE',chapters:[],
    bg:['#b8f4ec','#6376a3'],fog:0x96dad9,ground:0x72a287,
    hemi:[0xfffcf5,0xa6c0dc,1.58],sun:[0xffe6b6,1.86],
    accent:{color:0x75fff1,power:4.7,pos:[.6,1.5,-.4]},
    floor:{m:['forest:patch-grass','','forest:patch-grass'],rows:{0:['forest:patch-dirt']}},
    back:[{m:['forest:tree-high','forest:tree'],mode:'scatter',h:2.9,step:1.55,z:-6.9}],
    props:[
      P('relics:dreamtree',-.17,-2.51,1.96,.21),P('relics:dreamtree',2.24,-3.04,2.5,-.83),
      P('relics:dreamtree',-2.95,-3.14,2.62,1.18),P('forest:rocks-high',-2.27,-1.92,.8),
      P('forest:rocks-low',1.64,-1.79,.48),P('forest:plant',-1.42,-1.57,.35),
      P('forest:plant',2.4,-1.7,.54),P('forest:stones',.28,-1.58,.22),
      P('forest:plant',-2.18,-1.58,.59,.22),
      P('forest:plant',2.35,-1.52,.46,-.72),
      P('forest:plant',-.49,-1.4,.31),P('forest:plant',.92,-1.6,.24),
    ],
    air:{kind:'sparkle',n:85,color:0xfff0a3},mood:{boss:0x8173ac},
  },
]

// depth layers + ambience, merged into the themes above
const LAYERS: Record<string, Partial<Theme>> = {
  arcade: {"mid": {"m": ["furniture:stoolBar", "furniture:stoolBarSquare", "furniture:speaker", "furniture:speakerSmall", "furniture:trashcan", "furniture:pottedPlant", "furniture:lampRoundFloor", "furniture:cardboardBoxClosed", "arcade:prizes"], "n": 9, "h": [0.35, 0.9]}, "fore": {"m": ["furniture:speaker", "furniture:stoolBar", "furniture:cardboardBoxOpen"], "n": 3, "h": [0.22, 0.5]}, "air": {"kind": "sparkle", "color": 16743397, "n": 90}, "mood": {"boss": 3804464}},
  shop: {"mid": {"m": ["furniture:cardboardBoxClosed", "furniture:cardboardBoxOpen", "furniture:pottedPlant", "furniture:plantSmall1", "furniture:plantSmall2", "furniture:trashcan", "furniture:books", "shop:shopping-basket", "shop:display-small", "shop:bottle-return"], "n": 10, "h": [0.25, 0.8]}, "fore": {"m": ["furniture:cardboardBoxClosed", "furniture:pottedPlant"], "n": 3, "h": [0.22, 0.5]}, "air": {"kind": "dust", "color": 16773840, "n": 70}, "mood": {"boss": 3806228}},
  space: {"mid": {"m": ["furniture:computerScreen", "furniture:laptop", "furniture:cardboardBoxClosed", "furniture:chairDesk", "furniture:speakerSmall", "space:container-flat", "space:pipe-ring", "space:rocks", "space:chair"], "n": 9, "h": [0.25, 0.8]}, "fore": {"m": ["space:container", "space:rocks", "space:container-flat"], "n": 3, "h": [0.22, 0.5]}, "air": {"kind": "sparkle", "color": 8381439, "n": 110}, "mood": {"boss": 2755870}},
  forest: {"mid": {"m": ["nature:tree_default", "nature:tree_oak", "nature:tree_detailed", "nature:tree_fat", "nature:tree_pineRoundA", "nature:plant_bush", "nature:plant_bushLarge", "nature:mushroom_redGroup", "nature:mushroom_tanGroup", "nature:flower_redA", "nature:flower_yellowB", "nature:flower_purpleA", "nature:rock_smallA", "nature:rock_largeB", "nature:stump_round", "nature:log", "nature:grass_large"], "n": 26, "h": [0.2, 1.9]}, "fore": {"m": ["nature:plant_bushLarge", "nature:grass_leafsLarge", "nature:rock_largeC", "nature:tree_pineGroundA"], "n": 4, "h": [0.22, 0.5]}, "far": {"m": ["nature:cliff_large_rock", "nature:cliff_block_rock", "nature:tree_pineTallA", "nature:tree_pineTallB", "nature:tree_tall"], "n": 18, "h": [2.2, 4.5]}, "air": {"kind": "pollen", "color": 15400880, "n": 80}, "mood": {"boss": 3021332}},
  camp: {"mid": {"m": ["nature:tree_default_fall", "nature:tree_oak_fall", "nature:tree_fat_fall", "nature:stump_old", "nature:stump_roundDetailed", "nature:log_stack", "nature:log", "nature:mushroom_tanTall", "nature:rock_smallB", "nature:rock_largeD", "nature:plant_bushSmall", "nature:grass", "nature:tent_smallOpen", "nature:campfire_stones"], "n": 22, "h": [0.2, 1.8]}, "fore": {"m": ["nature:log_large", "nature:rock_largeE", "nature:plant_bushTriangle"], "n": 4, "h": [0.22, 0.5]}, "far": {"m": ["nature:cliff_large_rock", "nature:cliff_blockHalf_rock", "nature:tree_tall_fall", "nature:tree_cone_fall"], "n": 16, "h": [2.4, 4.5]}, "air": {"kind": "embers", "color": 16752704, "n": 90}, "mood": {"boss": 3804426}},
  dungeon: {"mid": {"m": ["nature:statue_columnDamaged", "nature:statue_block", "nature:statue_head", "nature:rock_smallC", "nature:rock_smallFlatA", "nature:stone_smallB", "nature:stone_tallC", "dungeon:barrel", "dungeon:pot", "dungeon:rocks", "dungeon:stones", "dungeon:chest", "dungeon:coin"], "n": 16, "h": [0.2, 1.1]}, "fore": {"m": ["nature:stone_largeA", "nature:rock_largeA", "nature:statue_block"], "n": 4, "h": [0.22, 0.5]}, "air": {"kind": "embers", "color": 16747066, "n": 70}, "mood": {"boss": 3803666}},
  towers: {"mid": {"m": ["nature:plant_bush", "nature:plant_bushDetailed", "nature:flower_yellowA", "nature:flower_redC", "nature:rock_smallD", "nature:rock_smallG", "nature:stump_square", "nature:tree_simple", "nature:tree_small", "nature:grass_leafs", "tower:detail-tree", "tower:detail-rocks", "tower:detail-crystal", "tower:detail-dirt"], "n": 22, "h": [0.2, 1.2]}, "fore": {"m": ["nature:plant_bushLarge", "nature:rock_largeF", "nature:grass_large"], "n": 4, "h": [0.22, 0.5]}, "far": {"m": ["nature:cliff_large_stone", "nature:cliff_block_stone", "nature:statue_obelisk", "nature:tree_pineTallC"], "n": 16, "h": [2.0, 4.5]}, "air": {"kind": "pollen", "color": 16774848, "n": 60}, "mood": {"boss": 3807764}},
  harbor: {"mid": {"m": ["survival:barrel", "survival:box-large", "survival:box", "water:buoy", "water:cargo-container-b", "water:arrow-standing", "furniture:cardboardBoxClosed"], "n": 9, "h": [0.3, 1.0]}, "fore": {"m": ["survival:barrel", "survival:box"], "n": 3, "h": [0.22, 0.5]}, "far": {"m": ["nature:cliff_large_rock", "nature:cliff_block_rock", "nature:rock_tallA", "nature:rock_tallD", "water:ship-cargo-a", "water:boat-sail-b"], "n": 12, "h": [2.0, 4.5]}, "air": {"kind": "dust", "color": 16777215, "n": 50}, "mood": {"boss": 2757668}},
  street: {"mid": {"m": ["furniture:trashcan", "furniture:pottedPlant", "furniture:cardboardBoxClosed", "furniture:cardboardBoxOpen", "furniture:bench", "urban:pallet-small", "urban:detail-barrier-type-a", "cars:cone", "urban:tree-shrub", "urban:planks"], "n": 10, "h": [0.3, 0.9]}, "fore": {"m": ["furniture:trashcan", "furniture:cardboardBoxClosed", "cars:cone"], "n": 3, "h": [0.22, 0.5]}, "air": {"kind": "dust", "color": 16770736, "n": 70}, "mood": {"boss": 3804436}},
  snow: {"mid": {"m": ["nature:stone_tallA", "nature:stone_tallE", "nature:stone_smallC", "nature:stone_largeB", "nature:statue_obelisk", "nature:stump_old", "tower:snow-detail-tree", "tower:snow-detail-crystal", "tower:snow-detail-rocks", "tower:snow-detail-tree-large"], "n": 18, "h": [0.2, 1.3]}, "fore": {"m": ["nature:stone_largeC", "nature:stone_smallFlatA", "tower:snow-detail-rocks-large"], "n": 4, "h": [0.22, 0.5]}, "far": {"m": ["nature:cliff_large_stone", "nature:cliff_block_stone", "nature:stone_tallH", "nature:stone_tallJ"], "n": 16, "h": [2.4, 5.0]}, "air": {"kind": "snow", "color": 16777215, "n": 260}, "mood": {"boss": 3810352}},
}
for (const t of THEMES) Object.assign(t, LAYERS[t.id] || {})
export const THEME_BY_ID = Object.fromEntries(THEMES.map(t => [t.id, t])) as Record<string, Theme>
export function themeForChapter(ch?: string) {
  const key = ch || ''
  return THEMES.find(t => t.chapters.includes(key)) || THEME_BY_ID.dungeon
}

export interface Hero { share?:boolean; id: string; zh: string; en: string; m: string; preview: string; statue?: boolean; h?: number; yaw?: number; by?: string; src?: string; style?: 'sword' | 'gun' | 'magic' | 'bow'; cast?: 'L' | 'R'; fx?: number; busy?: ('L' | 'R')[]; base?: Record<string, [number, number, number]>; tip?: [number, number, number] }
// tip: where her own spell / throw leaves from (the staff's crystal, the cards), in the model's raw coordinates
export const HEROES: Hero[] = [
  // anime heroines (Sketchfab, CC BY; auto-rigged here; the credits page lists the authors)
  { id:'merc', zh:'沙海佣兵', en:'MERC', busy:['R'], cast:'L', m:'anime:merc', preview:'heroes/merc.png', statue:true, h:1.56, yaw:0, style:'sword', fx:0xffb653, by:'Wen Eriksen', src:'https://sketchfab.com/models/52ebd30caf494c36abfb0275476802de' },
  { id:'queen', zh:'魔域女王', en:'QUEEN', busy:['R'], cast:'L', m:'anime:queen', preview:'heroes/queen.png', statue:true, h:1.56, yaw:0, style:'magic', fx:0xba61ff, by:'ineshart', src:'https://sketchfab.com/models/a22c18796dae4101b69d28785052286d' },
  { id:'ruby', zh:'赤绶剑士', en:'RUBY',  m:'anime:ruby', preview:'heroes/ruby.png', statue:true, h:1.56, yaw:0, style:'sword', fx:0xff404f, by:'Anders Mehta', src:'https://sketchfab.com/models/c79c965d6b66439b962c27d32d117c29' },
  { id:'summer', zh:'夏日潮汐', en:'TIDE',  m:'anime:summer', preview:'heroes/summer.png?v=2', statue:true, h:1.56, yaw:0, style:'magic', fx:0x55dbff, by:'LessaB3D / 31_UserTs-', src:'https://sketchfab.com/models/f8cbafcf1c744bcd8e94e26c03261cae' },
  { id:'bentham', zh:'边沁', en:'BENTHAM', share:true, m:'anime:bentham', preview:'heroes/bentham.png', statue:true, h:1.56, yaw:0, style:'sword', fx:0xc1afff, by:'collector-x', src:'https://sketchfab.com/models/00cfc84c2a644a54893d2abf1970e7bf' },
  { id:'alf', zh:'阿尔芙', en:'ALF', share:true, m:'anime:alf', preview:'heroes/alf.png', statue:true, h:1.44, yaw:0, style:'gun', fx:0xff9476, by:'collector-x', src:'https://sketchfab.com/models/7980dd2cb5bd42249afb8922594b19e4' },
  { id:'sylvaris', zh:'霜影之刃', en:'SYLVARIS', m:'anime:sylvaris', preview:'heroes/sylvaris.png', statue:true, h:1.55, yaw:0, style:'sword', cast:'R', fx:0x84e7ff, by:'用户提供 · Sylvaris – The Glacial Shadowblade' },
  { id:'vaelshira', zh:'绯影之刃', en:'VAELSHIRA', m:'anime:vaelshira', preview:'heroes/vaelshira.png', statue:true, h:1.54, yaw:0, style:'sword', cast:'R', fx:0xff5569, by:'用户提供 · Vaelshira – The Crimson Shadowblade' },
  { id:'ravenyth', zh:'鎏金夜后', en:'RAVENYTH', m:'anime:ravenyth', preview:'heroes/ravenyth.png', statue:true, h:1.58, yaw:0, style:'magic', cast:'R', fx:0xffbf55,
    base:{UpperArmR:[.18,0,.07],LowerArmR:[-.21,0,-.36],UpperArmL:[-.35,0,.07],LowerArmL:[0,0,-2.86]}, by:'用户提供 · Ravenyth – The Gilded Night Empress' },
  { id: 'neon', busy: ['L'], zh: '霓虹赛车少女', en: 'NEON', m: 'anime:neon', preview: 'heroes/neon.png', statue: true, h: 1.55, yaw: 0, style: 'sword', fx: 0xff7ad9, by: 'hfischer7', src: 'https://sketchfab.com/3d-models/neon-racer-girl-image-to-3d-snapshapy-1733723cb5a0410e90fca9a55667d4d1' },
  { id: 'shinobi', zh: '紫发忍者', en: 'SHINOBI', m: 'anime:shinobi-v2', preview: 'heroes/shinobi.png', statue: true, h: 1.55, yaw: 0, style: 'sword', fx: 0xb388ff, by: 'saramarin', src: 'https://sketchfab.com/3d-models/purple-haired-shinobi-0bd8e186912a422c83164f143f427ffc' },
  { id: 'maid', busy: ['R'], zh: '猫耳女仆枪手', en: 'MAID', m: 'anime:maid', preview: 'heroes/maid.png', statue: true, h: 1.5, yaw: 0, style: 'gun', fx: 0xffd36e, by: 'benvidal18', src: 'https://sketchfab.com/3d-models/cat-eared-maid-gunner-png-to-stl-snapshapy-f5ef3c1dab814f798a510010f5b2022e' },
  { id: 'sorceress', busy: ['L'], zh: '沙漠女术士', en: 'SORCERESS', m: 'anime:sorceress', preview: 'heroes/sorceress.png', statue: true, h: 1.55, yaw: 0, style: 'magic', cast: 'L', fx: 0xffb347, by: 'zoekimura94', src: 'https://sketchfab.com/3d-models/desert-sorceress-ca1e0859b36f478bb951ee7236cac537' },
  { id: 'sol', zh: '曦光舞者', en: 'SOL', m: 'anime:sol', preview: 'heroes/sol.png', statue: true, h: 1.65, yaw: 0, style: 'magic', cast: 'R', fx: 0xffc054, by: 'Vasian-Digital3D', src: 'https://sketchfab.com/3d-models/sol-3652c66adbf142438de2c8e7ad877e94' },
  { id: 'ivory', zh: '绯樱舞姬', en: 'IVORY', m: 'anime:ivory', preview: 'heroes/ivory.png?v=2', statue: true, h: 1.55, yaw: 0, style: 'magic', cast: 'R', fx: 0xff84bb, by: 'YØD', src: 'https://sketchfab.com/3d-models/stand-pose-women-0540b523d0544e99aa0cd20387379367' },
  { id: 'visor', zh: '白夜游侠', en: 'VISOR', m: 'anime:visor', preview: 'heroes/visor.png', statue: true, h: 1.55, yaw: 0, style: 'gun', cast: 'R', fx: 0x7ae2ff, by: '6 (@Atahan3D)', src: 'https://sketchfab.com/3d-models/2b-the-yo-r-ha-android-warrior-bcb0eb51c3964c36b4a74763fd44aa5e' },
  { id: 'phoenix', zh: '凤凰舞姬', en: 'PHOENIX', m: 'anime:phoenix', preview: 'heroes/phoenix.png', statue: true, h: 1.55, yaw: 0, style: 'magic', cast: 'R', fx: 0xff5a1f, by: 'luciaeriksen16', src: 'https://sketchfab.com/3d-models/phoenix-flame-dancer-image-to-3d-snapshapy-1266c374be19456eb747aec8fa246207' },
  { id: 'mielsie', zh: '雪莓甜心', en: 'MIELSIE', m: 'anime:mielsie', preview: 'heroes/mielsie.png?v=2', statue: true, h: 1.45, yaw: 0, style: 'magic', cast: 'L', fx: 0x8fd8ff, by: 'Atahan3D', src: 'https://sketchfab.com/3d-models/mielsie-the-snowberry-sweetheart-56147abbb9a94431939196379517515a' },
  { id: 'snowqueen', busy: ['R'], tip: [0.42, 0.8, 0.47], zh: '冰雪女王', en: 'SNOW QUEEN', m: 'anime:snowqueen', preview: 'heroes/snowqueen.png', statue: true, h: 1.6, yaw: 0, style: 'magic', cast: 'R', fx: 0x9fe8ff, by: '作者待补（Sketchfab 下载，snow-queen-png-to-stl-snapshapy）' },
  { id: 'bunny', busy: ['R'], tip: [0.255, 0.685, 0.263], zh: '兔女郎荷官', en: 'BUNNY DEALER', m: 'anime:bunny', preview: 'heroes/bunny.png', statue: true, h: 1.55, yaw: 0, style: 'magic', cast: 'R', fx: 0xff5fa2, by: 'Luca Nygaard', src: 'https://sketchfab.com/models/39ee596997434b48b365c1a118de1d72' },
  { id: 'mint', zh: '薄荷', en: 'MINT', m: 'shop:character-employee', preview: 'heroes/mint.png' },
  { id: 'tangerine', zh: '橘子', en: 'TANGERINE', m: 'arcade:character-employee', preview: 'heroes/tangerine.png' },
  { id: 'cap', zh: '小帽', en: 'CAP', m: 'arcade:character-gamer', preview: 'heroes/cap.png' },
]
export type WeaponKind = 'own' | 'melee' | 'gun' | 'bow' | 'magic'
export interface Weapon { id: string; zh: string; m: string; len: number; grip: number; tilt?: [number, number, number]; kind: WeaponKind; proc?: ProcKind; icon?: string; two?: boolean }
/** two-handed weapons need both hands free: a hand that holds something in the sculpt (helmet, orb, her own gun) can't take one */
export const canHold = (h: Hero | undefined, w: Weapon | undefined) => !w?.two || !(h?.busy?.length)
// len: length in the character's own units; grip: share of the length below the hand
export const WEAPONS: Weapon[] = [
  { id: 'own', zh: '自带', m: '', len: 0, grip: 0, kind: 'own', icon: '✦' },
  { id: 'sword', zh: '短剑', m: 'dungeon:weapon-sword', len: 0.5, grip: 0.22, kind: 'melee' },
  { id: 'spear', zh: '长矛', m: 'dungeon:weapon-spear', len: 0.75, grip: 0.35, kind: 'melee' },
  { id: 'hammer', zh: '锤子', m: 'survival:tool-hammer-upgraded', len: 0.46, grip: 0.12, kind: 'melee' },
  { id: 'axe', zh: '斧头', m: 'survival:tool-axe-upgraded', len: 0.5, grip: 0.12, kind: 'melee' },
  { id: 'pickaxe', zh: '十字镐', m: 'survival:tool-pickaxe-upgraded', len: 0.5, grip: 0.12, kind: 'melee' },
  { id: 'darklord', zh: '暗王魔剑', m: 'extra:darklord-sword', len: 1.25, grip: 0.07, kind: 'melee' },
  { id:'ember',zh:'炎狱战斧',kind:'melee',m:'relics:axe',len:1.06,grip:.2003,icon:'🪓' },
  { id:'tempest',zh:'霆光裂刃',kind:'melee',m:'relics:blade',len:1.16,grip:.2200,icon:'⚡' },
  { id:'eclipse',zh:'蚀月法杖',kind:'magic',m:'relics:staff',len:1.29,grip:.4027,icon:'🔮' },
  { id:'moonfang',zh:'夜牙匕首',m:'relics:moonfang',len:1.1,grip:.195,kind:'melee' },
  { id:'wildaxe',zh:'荒林战斧',m:'relics:wildaxe',len:1.52,grip:.215,kind:'melee' },
  { id:'starlace',zh:'星弦长弓',m:'relics:starlace',len:.65,grip:.5,two:true,kind:'bow',proc:'bow' },
  { id:'aether',zh:'天蓝无托步枪',m:'relics:aether',len:.63,grip:0,two:true,kind:'gun' },
  { id: 'pan', zh: '平底锅', m: 'food:frying-pan', len: 0.32, grip: 0.15, tilt: [-Math.PI / 2, 0, 0], kind: 'melee' },
  // ranged weapons (built from shapes in weapons3d.ts; for the anime heroines)
  { id: 'pistol', zh: '手枪', m: '', len: 0, grip: 0, kind: 'gun', proc: 'pistol', icon: '🔫' },
  { id: 'glock19', zh: 'GLOCK 19 Gen6 · 粉黑', m: 'relics:glock19', len: .185, grip: 0, kind: 'gun' },
  { id: 'matchax', two: true, zh: '白曜 X 霰弹枪', m: 'relics:matchax', len: .64, grip: 0, kind: 'gun' },
  { id: 'rosebolt', two: true, zh: '樱粉重炮 · Rosebolt', m: 'relics:rosebolt', len: .63, grip: 0, kind: 'gun' },
  { id: 'stm556', two: true, zh: 'STM-556 步枪', m: 'relics:stm556', len: .63, grip: 0, kind: 'gun' },
  { id: 'rifle', two: true, zh: '步枪', m: '', len: 0, grip: 0, kind: 'gun', proc: 'rifle', icon: '︻' },
  { id: 'blaster', zh: '光线枪', m: '', len: 0, grip: 0, kind: 'gun', proc: 'blaster', icon: '⚡' },
  { id: 'bow', two: true, zh: '长弓', m: '', len: 0, grip: 0, kind: 'bow', proc: 'bow', icon: '🏹' },
  { id: 'crossbow', two: true, zh: '弩', m: '', len: 0, grip: 0, kind: 'bow', proc: 'crossbow', icon: '➶' },
  { id: 'staff', zh: '法杖', m: '', len: 0, grip: 0, kind: 'magic', proc: 'staff', icon: '🔮' },
  { id: 'wand', zh: '魔杖', m: '', len: 0, grip: 0, kind: 'magic', proc: 'wand', icon: '🪄' },
]
export const HERO_BY_ID = Object.fromEntries(HEROES.map(h => [h.id, h])) as Record<string, Hero>
export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map(w => [w.id, w])) as Record<string, Weapon>

export interface Food { id: string; zh: string; tier: 1 | 2 | 3 }
const F = (tier: 1 | 2 | 3, list: string): Food[] => list.split(',').map(x => { const [id, zh] = x.split('='); return { id, zh, tier } })
export const FOODS: Food[] = [
  ...F(1, 'apple=苹果,banana=香蕉,cherries=樱桃,strawberry=草莓,grapes=葡萄,pear=梨,orange=橙子,watermelon=西瓜,carrot=胡萝卜,corn=玉米,cookie=曲奇,donut-sprinkles=彩糖甜甜圈,lollypop=棒棒糖,popsicle=冰棍,cupcake=纸杯蛋糕,egg-cooked=煎蛋,muffin=玛芬,croissant=可颂'),
  ...F(2, 'burger=汉堡,pizza=披萨,fries=薯条,hot-dog=热狗,taco=塔可,sandwich=三明治,sushi-salmon=三文鱼寿司,maki-salmon=三文鱼卷,dim-sum=小笼包,rice-ball=饭团,pancakes=松饼,waffle=华夫饼,ice-cream=冰淇淋,frappe=星冰乐,bowl-soup=一碗汤,chinese=中餐外卖,skewer=烤串,donut-chocolate=巧克力甜甜圈'),
  ...F(3, 'cake-birthday=生日蛋糕,cake=奶油蛋糕,burger-cheese-double=双层芝士堡,whole-ham=整只火腿,turkey=烤火鸡,pie=水果派,sundae=圣代,pudding=布丁'),
]
export const FOOD_BY_ID = Object.fromEntries(FOODS.map(f => [f.id, f])) as Record<string, Food>
export function pickFood(tier: 1 | 2 | 3) {
  // the higher the monster's tier, the better the loot; a small chance of one tier up
  const t = Math.min(3, tier + (Math.random() < 0.18 ? 1 : 0)) as 1 | 2 | 3
  const pool = FOODS.filter(f => f.tier === t)
  return pool[Math.floor(Math.random() * pool.length)]
}

/** Every model file the arena can load, for the asset copy script. */
export function allModels(): string[] {
  const s = new Set<string>()
  for (const t of THEMES) {
    t.floor.m.forEach(m => s.add(m)); Object.values(t.floor.rows || {}).forEach(r => r?.forEach(m => s.add(m)))
    t.back?.forEach(b => b.m.forEach(m => s.add(m)))
    t.props.forEach(p => (Array.isArray(p.m) ? p.m : [p.m]).forEach(m => s.add(m)))
    ;[t.mid, t.fore, t.far].forEach(l => l?.m.forEach(m => s.add(m)))
  }
  HEROES.forEach(h => s.add(h.m)); WEAPONS.forEach(w => w.m && s.add(w.m)); FOODS.forEach(f => s.add('food:' + f.id))
  s.add('dungeon:character-orc'); s.add('dungeon:coin'); s.add('dungeon:potion')
  return [...s].filter(Boolean)
}
