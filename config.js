/* 《寻源小水滴》全部文案与数值，改玩法或换文案只改这里。
   长度统一用「舞台高度」做单位：舞台宽 = 9/16 舞台高度。 */
window.GAME_CONFIG = {
  /* 图片走 jsDelivr 加速；加载失败时自动回退到仓库里的本地文件 */
  cdn: 'https://cdn.jsdelivr.net/gh/1parado/nfsq_html@main/',

  text: {
    brand: '农夫山泉',
    title: '和小水滴一起去寻源',
    start: '开始游戏',
    rulesTitle: '怎么玩',
    rules: [
      { icon: 'drop_player', text: '点一下屏幕，水滴往上浮；不点就往下沉' },
      { icon: 'obstacle_rock', text: '躲开灰色杂物，碰到一次扣 1 次机会' },
      { icon: 'drop_collect', text: '收集蓝色水滴，每颗加 1 分' },
      { icon: 'bottle_home', text: '走到终点的新版水瓶就通关' }
    ],
    go: '出发',
    tapHint: '点屏幕，让水滴浮起来',
    resultWin: '通关 · 抵达水源',
    resultLose: '机会用完了，再试一次也行',
    resultScoreLabel: '收集水滴',
    slogan: '你守护了这滴天然水',
    saveCard: '保存打卡图',
    coupon: '领优惠',
    again: '再玩一次',
    shopTitle: '新版包装已上线',
    shopCoupon: '寻源通关礼',
    shopCouponNote: '演示券 · 不可实际兑换',
    shopGo: '去看看',
    shopBack: '回到首页',
    cardTitle: '寻源小水滴',
    cardStamp: '通关',
    cardSave: '下载图片',
    cardTip: '手机长按图片也能保存',
    cardClose: '关闭',
    demoTitle: '演示按钮',
    demoBody: '当前为演示页面，未接入真实购买链接。',
    demoOk: '知道了'
  },

  /* 水滴可活动的范围：对应背景插画里水面那一段（占舞台高度的比例） */
  play: { top: 0.36, bottom: 0.78 },

  player: {
    x: 0.26,        // 水滴在屏幕上的水平位置
    half: 0.045,    // 上下边界留出的余量
    hit: 0.030,     // 碰撞半径，比画面小一圈，擦边不算撞
    gravity: 1.6,   // 不点时往下沉
    jump: 0.62,     // 点一下的上浮速度
    maxFall: 0.60,
    invuln: 0.9     // 撞到杂物后的保护时间（秒）
  },

  world: {
    speed: 0.30,    // 前进速度
    ramp: 0.22,     // 越往后越快一点
    length: 14.5    // 全程长度
  },

  chance: 3,

  spawn: {
    first: 1.0,       // 第一波出现的位置
    gapStart: 0.62,   // 前段波距
    gapEnd: 0.48,     // 后段波距
    margin: 0.04,     // 杂物离水面上下边的最小距离
    midGap: 0.05,     // 杂物避开正中间，保证总有一侧留出通道
    dropOffset: 0.17, // 收集的水滴放在杂物的另一侧
    dropStart: 0.22,
    dropStep: 0.13,
    maxDrops: 3,
    rewardEvery: 4,   // 每几波给一次只有水滴的奖励波
    clear: 0.9        // 终点前不再生成杂物
  },

  /* 精灵的画面高度与碰撞盒（半宽、半高） */
  sprites: {
    drop_player: { h: 0.125 },
    drop_collect: { h: 0.082, halfW: 0.030, halfH: 0.038 },
    obstacle_rock: { h: 0.095, halfW: 0.050, halfH: 0.030 },
    obstacle_branch: { h: 0.075, halfW: 0.062, halfH: 0.020 },
    obstacle_bag: { h: 0.105, halfW: 0.042, halfH: 0.038 },
    bottle: { h: 0.30, y: 0.60 }
  },

  obstacles: ['obstacle_rock', 'obstacle_branch', 'obstacle_bag']
};
