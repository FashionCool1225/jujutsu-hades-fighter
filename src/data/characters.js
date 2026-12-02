// Fighter roster, Hades visual themes, move data, and Hades-style pre-fight banter

export const CHARACTERS = {
  gojo: {
    id: 'gojo',
    name: '五条 悟',
    enName: 'GOJO SATORU',
    title: '现代最强咒术师 · 无下限术式',
    faction: 'hero',
    factionLabel: '正派 · 咒术高专',
    portrait: 'assets/portraits/gojo.png',
    portraitFacing: 'right',
    sprites: {
      idle: 'assets/sprites/gojo_idle.png',
      run: 'assets/sprites/gojo_run.png',
      run2: 'assets/sprites/gojo_run2.png',
      run3: 'assets/sprites/gojo_run3.png',
      attack: 'assets/sprites/gojo_attack.png',
      heavy: 'assets/sprites/gojo_heavy.png',
      hurt: 'assets/sprites/gojo_hurt.png',
    },
    // Single source of truth for exact sprite-matched melee reach (px from fighter origin)
    reach: {
      attack: { start: 56, end: 204, yOff: 102, h: 112 },
      heavy:  { start: 15, end: 162, yOff: 144, h: 208 },
    },
    fallbackInitials: '五',
    stats: {
      maxHp: 1000,
      speed: 410,
      jumpVel: -760,
      weight: 1.0,
      power: 1.08,
    },
    palette: {
      primary: '#182038',       // dark sorcerer coat
      secondary: '#0b0e19',     // deep ink shadow
      skin: '#f2e4da',
      hair: '#eaf7ff',          // spiky white hair
      accent: '#28e7ff',        // Limitless cyan
      rimLight: '#42f3ff',      // Hades neon cyan rim
      crimson: '#ff2f6e',       // Reversal Red
      purple: '#c44dff',        // Hollow Purple
      aura: 'rgba(40, 231, 255, 0.45)',
      uiBg: 'linear-gradient(135deg, #0d162c 0%, #152b4a 100%)',
    },
    skills: {
      special1: {
        name: '术式顺转「苍」',
        key: 'U',
        cost: 28,
        cooldown: 2.2,
        desc: '发射引力奇点，将敌人向内牵引并引爆',
      },
      special2: {
        name: '术式反转「赫」',
        key: 'I',
        cost: 35,
        cooldown: 3.0,
        desc: '释放高能斥力红光，重击并大幅击飞对手',
      },
      ultimate: {
        name: '领域展开「无量空处」→ 虚式「茈」',
        key: 'O',
        cost: 100,
        desc: '星海降临冻结对手，随即贯穿苍红融合之「茈」',
      },
    },
    domainQuote: '「领域展开 —— 无量空处！」',
    victoryQuote: '「毕竟，我可是最强的啊。」',
  },

  yuji: {
    id: 'yuji',
    name: '虎杖 悠仁',
    enName: 'YUJI ITADORI',
    title: '被黑闪眷顾之子 · 宿傩之器',
    faction: 'hero',
    factionLabel: '正派 · 咒术高专',
    portrait: 'assets/portraits/yuji.png',
    portraitFacing: 'right',
    sprites: {
      idle: 'assets/sprites/yuji_idle.png',
      run: 'assets/sprites/yuji_run.png',
      run2: 'assets/sprites/yuji_run2.png',
      run3: 'assets/sprites/yuji_run3.png',
      attack: 'assets/sprites/yuji_attack.png',
      heavy: 'assets/sprites/yuji_heavy.png',
      hurt: 'assets/sprites/yuji_hurt.png',
    },
    reach: {
      attack: { start: 52, end: 208, yOff: 102, h: 112 },
      heavy:  { start: 15, end: 158, yOff: 140, h: 206 },
    },
    fallbackInitials: '虎',
    stats: {
      maxHp: 1080,
      speed: 455,
      jumpVel: -810,
      weight: 1.02,
      power: 1.04,
    },
    palette: {
      primary: '#1b1d2e',       // jujutsu uniform
      secondary: '#0a0b12',     // ink shadow
      hoodie: '#d92b3a',        // crimson hoodie
      skin: '#f1d3be',
      hair: '#ff8da1',          // coral-pink hair
      accent: '#ff3b4e',        // Black Flash crimson
      rimLight: '#ffaa3b',      // warm amber-gold rim
      cyan: '#32e0ff',          // Divergent Fist cyan
      aura: 'rgba(255, 62, 85, 0.45)',
      uiBg: 'linear-gradient(135deg, #251018 0%, #451524 100%)',
    },
    skills: {
      special1: {
        name: '径庭拳',
        key: 'U',
        cost: 25,
        cooldown: 2.0,
        desc: '重拳命中后产生延迟二段咒力冲击，极难防御',
      },
      special2: {
        name: '疾风蹴 · 突袭',
        key: 'I',
        cost: 30,
        cooldown: 2.6,
        desc: '高速贴地突进并接升龙膝撞，强力破招起手',
      },
      ultimate: {
        name: '极之番「黑闪连击」',
        key: 'O',
        cost: 100,
        desc: '空间歪曲！连续四段红黑雷霆黑闪将敌手轰碎',
      },
    },
    domainQuote: '「在这里超越极限 —— 黑闪！！」',
    victoryQuote: '「哪怕只有一个，我也要把更多人拉向正确的死亡。」',
  },

  sukuna: {
    id: 'sukuna',
    name: '两面 宿傩',
    enName: 'RYOMEN SUKUNA',
    title: '史上最强诅咒之王 · 御厨子',
    faction: 'villain',
    factionLabel: '反派 · 诅咒之王',
    portrait: 'assets/portraits/sukuna.png',
    portraitFacing: 'left',
    sprites: {
      idle: 'assets/sprites/sukuna_idle.png',
      run: 'assets/sprites/sukuna_run.png',
      run2: 'assets/sprites/sukuna_run2.png',
      run3: 'assets/sprites/sukuna_run3.png',
      attack: 'assets/sprites/sukuna_attack.png',
      heavy: 'assets/sprites/sukuna_heavy.png',
      hurt: 'assets/sprites/sukuna_hurt.png',
    },
    reach: {
      attack: { start: 54, end: 206, yOff: 104, h: 122 },
      heavy:  { start: 12, end: 174, yOff: 142, h: 212 },
    },
    fallbackInitials: '傩',
    stats: {
      maxHp: 1060,
      speed: 425,
      jumpVel: -770,
      weight: 1.08,
      power: 1.12,
    },
    palette: {
      primary: '#ece6df',       // pale kimono
      secondary: '#120d14',     // deep ink shadow
      sash: '#b81d33',          // blood crimson obi
      skin: '#ebd3c5',
      hair: '#f2798f',          // swept salmon-pink
      accent: '#ff2442',        // Dismantle blood red
      rimLight: '#ff5c33',      // molten vermilion rim
      gold: '#ffb84d',          // Fuga fire arrow
      aura: 'rgba(255, 36, 66, 0.5)',
      uiBg: 'linear-gradient(135deg, #260910 0%, #4a1019 100%)',
    },
    skills: {
      special1: {
        name: '御厨子「解」',
        key: 'U',
        cost: 24,
        cooldown: 1.9,
        desc: '挥手斩出高速月牙斩击波，全屏压制',
      },
      special2: {
        name: '御厨子「捌」',
        key: 'I',
        cost: 34,
        cooldown: 2.8,
        desc: '瞬身斩出密集猩红交叉斩网，高额削防',
      },
      ultimate: {
        name: '领域展开「伏魔御厨子」→ 灶「开」',
        key: 'O',
        cost: 100,
        desc: '血色神龛降临，千刃凌迟后以炎箭「开」终结',
      },
    },
    domainQuote: '「领域展开 —— 伏魔御厨子！」',
    victoryQuote: '「不过如此。抬起头来吧，你很强。」',
  },

  mahito: {
    id: 'mahito',
    name: '真 人',
    enName: 'MAHITO',
    title: '人类憎恶之咒灵 · 无为转变',
    faction: 'villain',
    factionLabel: '反派 · 特级咒灵',
    portrait: 'assets/portraits/mahito.png',
    portraitFacing: 'right',
    sprites: {
      idle: 'assets/sprites/mahito_idle.png',
      run: 'assets/sprites/mahito_run.png',
      run2: 'assets/sprites/mahito_run2.png',
      run3: 'assets/sprites/mahito_run3.png',
      attack: 'assets/sprites/mahito_attack.png',
      heavy: 'assets/sprites/mahito_heavy.png',
      hurt: 'assets/sprites/mahito_hurt.png',
    },
    reach: {
      attack: { start: 60, end: 226, yOff: 102, h: 110 },
      heavy:  { start: 15, end: 168, yOff: 138, h: 206 },
    },
    fallbackInitials: '真',
    stats: {
      maxHp: 980,
      speed: 440,
      jumpVel: -790,
      weight: 0.96,
      power: 1.02,
    },
    palette: {
      primary: '#1d192b',       // patchwork dark robes
      secondary: '#0a0812',     // ink shadow
      skin: '#cad4df',          // pale ash-blue skin
      hair: '#a3b8d9',          // long pale silver-blue
      accent: '#a84dff',        // transfiguration violet
      rimLight: '#49f2b8',      // toxic emerald rim
      violet: '#c45cff',
      aura: 'rgba(168, 77, 255, 0.48)',
      uiBg: 'linear-gradient(135deg, #170e29 0%, #2a1847 100%)',
    },
    skills: {
      special1: {
        name: '无为转变 · 魂刃鞭',
        key: 'U',
        cost: 24,
        cooldown: 1.9,
        desc: '手臂畸变为锯齿长刃横扫中远距离，附带穿刺僵直',
      },
      special2: {
        name: '遍杀即灵体 · 棘刺冲锋',
        key: 'I',
        cost: 32,
        cooldown: 2.7,
        desc: '全身化作尖刺甲壳高速冲撞，强硬破开对手防线',
      },
      ultimate: {
        name: '领域展开「自闭圆顿裹」',
        key: 'O',
        cost: 100,
        desc: '幽紫巨掌自暗影合十，从灵魂深处碾碎敌手',
      },
    },
    domainQuote: '「领域展开 —— 自闭圆顿裹！」',
    victoryQuote: '「啊哈哈！灵魂的形状，真是越捏越有趣啊！」',
  },
};

export const CHARACTER_ORDER = ['gojo', 'yuji', 'sukuna', 'mahito'];

// Hades-style pre-fight banter between matchups
export function getPreFightBanter(p1Id, p2Id) {
  const key = `${p1Id}_${p2Id}`;
  const table = {
    gojo_sukuna: [
      { side: 'left', speaker: 'gojo', text: '哟，两面宿傩。听说你在千年前挺威风的？刚好拿你活动一下筋骨。' },
      { side: 'right', speaker: 'sukuna', text: '狂妄的现代术师……就凭你那双眼睛，也敢直视诅咒之王？' },
      { side: 'left', speaker: 'gojo', text: '别紧张嘛——天上天下，唯我独尊。来试试能不能碰到我吧！' },
    ],
    sukuna_gojo: [
      { side: 'left', speaker: 'sukuna', text: '白发小子，你的嚣张到此为止了。我会把你一片片切碎。' },
      { side: 'right', speaker: 'gojo', text: '哇哦，好可怕的台词。不过在「无下限」面前，你的斩击连衣角都碰不到哦。' },
    ],
    yuji_sukuna: [
      { side: 'left', speaker: 'yuji', text: '宿傩！！你在涩谷犯下的罪孽，今天就在这里彻底了结！' },
      { side: 'right', speaker: 'sukuna', text: '可笑的器皿，竟敢对我龇牙咧嘴。让我看看你能撑过几刀，小鬼！' },
    ],
    sukuna_yuji: [
      { side: 'left', speaker: 'sukuna', text: '小鬼，你那点可怜的正义感，真是让人作呕啊。' },
      { side: 'right', speaker: 'yuji', text: '少废话！就算拼上这条命，我也要把你彻底摁下去！' },
    ],
    yuji_mahito: [
      { side: 'left', speaker: 'yuji', text: '真人……只要你还在笑着，无论转生多少次，我都会把你祓除！' },
      { side: 'right', speaker: 'mahito', text: '嘻嘻，虎杖悠仁！我们不是同一种生物吗？你祓除咒灵，我玩弄灵魂——来吧，互相诅咒吧！' },
    ],
    mahito_yuji: [
      { side: 'left', speaker: 'mahito', text: '哎呀呀，这不是最喜欢和我玩捉迷藏的虎杖同学吗？' },
      { side: 'right', speaker: 'yuji', text: '我是你……但我绝不会原谅你。黑闪，收好吧！' },
    ],
    gojo_mahito: [
      { side: 'left', speaker: 'gojo', text: '缝合线脸的特级咒灵？连术式都透着一股让人不爽的味道呢。' },
      { side: 'right', speaker: 'mahito', text: '五条悟……只要触碰到你一次，你的灵魂也会变得超级好玩吧？' },
      { side: 'left', speaker: 'gojo', text: '那你可得先穿过「无限」才行哦。' },
    ],
    mahito_gojo: [
      { side: 'left', speaker: 'mahito', text: '最强咒术师的灵魂，究竟是什么颜色的呢？真想摸一摸啊！' },
      { side: 'right', speaker: 'gojo', text: '想摸我？下辈子再排队吧。' },
    ],
  };

  if (table[key]) return table[key];

  const c1 = CHARACTERS[p1Id];
  const c2 = CHARACTERS[p2Id];
  return [
    { side: 'left', speaker: p1Id, text: `对手是${c2.name}吗……正合我意，全力上吧！` },
    { side: 'right', speaker: p2Id, text: `${c1.name}，让我见识一下你的术式与觉悟！` },
  ];
}
