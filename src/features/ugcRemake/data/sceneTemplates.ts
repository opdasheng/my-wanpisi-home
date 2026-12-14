// 爆款复刻台 · 场景模板库（OneFlow 自有模板）
// 学的是「选已验证场景 → 锁分镜 → 只换钩子」的方法结构；
// 这里的场景、分镜、文案全部为 OneFlow 原创，不含任何第三方素材、数字或文案。
// 墙面展示是程序化动画的模板预览，不是真实成片，也不标注任何播放量。

export type UgcCategory = '美妆' | '食品' | '健身' | 'App' | '家居' | '服饰';

export const UGC_CATEGORIES: Array<'全部' | UgcCategory> = ['全部', '美妆', '食品', '健身', 'App', '家居', '服饰'];

export type UgcShotRole = 'hook' | 'demo' | 'proof' | 'cta';

export type UgcShot = {
  id: string;
  role: UgcShotRole;
  /** 秒，含 */
  startSec: number;
  /** 秒，不含 */
  endSec: number;
  /** 画面描述，{product} 为产品名占位 */
  visual: string;
  camera: string;
  /** 台词位：这一镜头说什么类型的话 */
  lineSlot: string;
};

export type UgcSceneTemplate = {
  id: string;
  name: string;
  category: UgcCategory;
  /** 适用品类说明 */
  fitFor: string;
  durationSec: number;
  /** 钩子示例一句（模板自带，可替换） */
  hookExample: string;
  /** 锁死的人物设定 */
  character: string;
  /** 锁死的场景设定 */
  setting: string;
  /** 锁死的产品出现方式 */
  productPlacement: string;
  /** 英文场景/人物，给视频模型的简单英文提示词用 */
  settingEn: string;
  characterEn: string;
  /** 卡片动态渐变三色（V8 日落色系变体） */
  gradient: [string, string, string];
  /** 产品浮卡上的短词 */
  productTag: string;
  /** 字幕条轮播文案（模板预览用） */
  subtitleLines: string[];
  shots: UgcShot[];
};

function shot(
  id: string,
  role: UgcShotRole,
  startSec: number,
  endSec: number,
  visual: string,
  camera: string,
  lineSlot: string,
): UgcShot {
  return { id, role, startSec, endSec, visual, camera, lineSlot };
}

export const UGC_SCENE_TEMPLATES: UgcSceneTemplate[] = [
  {
    id: 'surprise-reaction',
    name: '惊讶反应',
    category: '美妆',
    fitFor: '护肤、彩妆、个护',
    durationSec: 15,
    hookExample: '等一下……这个效果是真的吗？',
    character: '25 岁左右女生，素颜感妆容，居家卫衣',
    setting: '明亮卧室梳妆台前，窗边自然光',
    productPlacement: '第 2 镜头才入画，手持举到脸侧',
    settingEn: 'bright bedroom vanity by a window, natural light',
    characterEn: 'a woman in her mid-20s, fresh no-makeup look, cozy hoodie',
    gradient: ['#FF5A2E', '#E11D63', '#7C3AED'],
    productTag: '新品',
    subtitleLines: ['等一下……', '这个效果是真的吗？', '我再试一次给你看', '链接在下面'],
    shots: [
      shot('s1', 'hook', 0, 3, '人物盯着镜子突然瞪大眼睛，捂嘴，产品还没出现', '手机前置中近景，轻微手持晃动', '钩子台词：先抛反应，不提产品'),
      shot('s2', 'demo', 3, 8, '把 {product} 举到脸侧，边说边在手背/脸颊演示一次', '固定中近景，产品与脸同框', '演示台词：边做边说卖点'),
      shot('s3', 'proof', 8, 12, '凑近镜头展示使用后的状态，转头左右各一次', '推近到特写', '证明台词：指出看得见的变化'),
      shot('s4', 'cta', 12, 15, '指一下屏幕下方，点头笑，产品停在画面中心', '中近景定格感', '行动台词：一句引导，不喊价'),
    ],
  },
  {
    id: 'skincare-apply',
    name: '护肤上脸',
    category: '美妆',
    fitFor: '精华、面霜、面膜',
    durationSec: 18,
    hookExample: '我把晚间护肤砍到只剩这一步',
    character: '30 岁左右女生，头发扎起，睡衣',
    setting: '浴室镜前，暖色顶灯，台面只有一件产品',
    productPlacement: '开场就在台面，挤压/取用动作给特写',
    settingEn: 'bathroom mirror at night, warm light, one product on the counter',
    characterEn: 'a woman around 30, hair tied up, pajamas',
    gradient: ['#F59E0B', '#FF5A2E', '#DB2777'],
    productTag: '晚间一步',
    subtitleLines: ['只剩这一步', '质地先看清楚', '上脸不粘', '明早看状态'],
    shots: [
      shot('s1', 'hook', 0, 3, '对镜子叹气，把一排瓶子推开，只留 {product}', '镜面反射中景', '钩子台词：先讲烦恼或反常识结论'),
      shot('s2', 'demo', 3, 9, '取适量在手心，展示质地，再均匀上脸按摩', '手部特写切脸部中近景', '演示台词：用量和手法说清'),
      shot('s3', 'proof', 9, 14, '侧脸对光，手指轻按脸颊展示吸收状态', '侧面特写，缓慢横移', '证明台词：只说看得见的，不承诺功效'),
      shot('s4', 'cta', 14, 18, '关灯前对镜头比个晚安手势，产品在台面入画', '中景，灯光渐暗', '行动台词：适合谁用，一句说完'),
    ],
  },
  {
    id: 'drink-first-sip',
    name: '饮料畅饮',
    category: '食品',
    fitFor: '饮料、咖啡、茶饮',
    durationSec: 12,
    hookExample: '冰镇后第一口，我直接愣住了',
    character: '20 多岁男生，T 恤，刚运动完的样子',
    setting: '便利店门口/阳台，强日光，背景虚化',
    productPlacement: '开场手持，瓶身水珠给特写',
    settingEn: 'sunny balcony, strong daylight, blurred background',
    characterEn: 'a man in his 20s, t-shirt, just finished a workout',
    gradient: ['#F97316', '#FACC15', '#16A34A'],
    productTag: '冰镇',
    subtitleLines: ['冰镇后第一口', '气泡声听到了吗', '不齁甜', '囤一箱放冰箱'],
    shots: [
      shot('s1', 'hook', 0, 3, '拧开 {product}，气泡声放大，仰头喝一大口后愣住', '低角度中近景', '钩子台词：第一口的反应先行'),
      shot('s2', 'demo', 3, 7, '把杯子/瓶身举到镜头前展示颜色和气泡，再喝一口', '产品特写切人物', '演示台词：口感用具体词，不用空话'),
      shot('s3', 'proof', 7, 10, '和朋友碰杯，两人同时点头', '双人中景', '证明台词：第二个人替你确认'),
      shot('s4', 'cta', 10, 12, '把空瓶倒扣展示喝完，竖大拇指', '中近景', '行动台词：场景一句话收尾'),
    ],
  },
  {
    id: 'snack-taste',
    name: '零食试吃',
    category: '食品',
    fitFor: '零食、速食、烘焙',
    durationSec: 15,
    hookExample: '撕开包装这个声音，我先输了',
    character: '25 岁左右女生，家居服，坐在地毯上',
    setting: '客厅茶几前，暖光，背景有沙发和绿植',
    productPlacement: '包装正面先给镜头，撕开动作完整保留',
    settingEn: 'cozy living room coffee table, warm light, sofa and plant behind',
    characterEn: 'a woman in her mid-20s, home clothes, sitting on a rug',
    gradient: ['#E11D63', '#F59E0B', '#FACC15'],
    productTag: '试吃',
    subtitleLines: ['这个声音先输了', '料是真的多', '脆到收音', '追剧必备'],
    shots: [
      shot('s1', 'hook', 0, 3, '把 {product} 包装凑近镜头慢慢撕开，声音拉满', '包装特写', '钩子台词：用声音或悬念开场'),
      shot('s2', 'demo', 3, 8, '拿出一块掰开展示内馅/层次，咬一口闭眼点头', '手部特写切脸部', '演示台词：口感层次逐个说'),
      shot('s3', 'proof', 8, 12, '把剩下的倒在盘子里展示分量，和手掌比大小', '俯拍中景', '证明台词：分量看得见'),
      shot('s4', 'cta', 12, 15, '抱着包装对镜头晃一晃，指向下方', '中近景', '行动台词：适合什么场景吃'),
    ],
  },
  {
    id: 'fitness-before-after',
    name: '健身前后',
    category: '健身',
    fitFor: '健身器材、蛋白食品、运动服饰',
    durationSec: 20,
    hookExample: '同一个动作，30 天前我做不了 3 个',
    character: '28 岁左右男生，运动背心，身材普通不夸张',
    setting: '家中客厅一角，瑜伽垫，窗边光',
    productPlacement: '动作中自然出现，不单独摆拍',
    settingEn: 'home workout corner, yoga mat, window light',
    characterEn: 'a man around 28, athletic tank top, average build',
    gradient: ['#0EA5E9', '#2563EB', '#7C3AED'],
    productTag: '30 天',
    subtitleLines: ['30 天前做不了 3 个', '现在一组做完', '关键是这个细节', '跟练表在下面'],
    shots: [
      shot('s1', 'hook', 0, 4, '画面标注「第 1 天」，动作做到第 3 个就撑不住倒下', '全身固定机位', '钩子台词：先给失败现场'),
      shot('s2', 'demo', 4, 11, '标注「第 30 天」，同一机位完整做完一组，{product} 在动作中入画', '与上一镜头完全同机位', '演示台词：说清每天怎么做'),
      shot('s3', 'proof', 11, 16, '对镜头展示计数/计时记录，喘着气笑', '中近景', '证明台词：数字自己说话，不夸大'),
      shot('s4', 'cta', 16, 20, '擦汗，指向下方，产品放在垫子边入画', '中景', '行动台词：邀请一起跟练'),
    ],
  },
  {
    id: 'app-reaction',
    name: 'App 反应',
    category: 'App',
    fitFor: 'App、小程序、AI 工具',
    durationSec: 15,
    hookExample: '我把这张照片丢进去，3 秒后傻眼了',
    character: '24 岁左右女生，戴耳机，卫衣',
    setting: '书桌前，显示器微光，桌面整洁',
    productPlacement: '手机屏幕内容占画面一半，手指操作可见',
    settingEn: 'desk setup, soft monitor glow, tidy desktop',
    characterEn: 'a woman in her mid-20s, headphones, hoodie',
    gradient: ['#7C3AED', '#2563EB', '#06B6D4'],
    productTag: '3 秒',
    subtitleLines: ['丢进去 3 秒', '结果出来了', '细节放大看', '入口在下面'],
    shots: [
      shot('s1', 'hook', 0, 3, '人物把素材拖进 {product}，盯着屏幕屏住呼吸', '过肩镜头，屏幕与侧脸同框', '钩子台词：先给悬念，不解释原理'),
      shot('s2', 'demo', 3, 8, '结果生成，人物瞪大眼，把手机转向镜头展示', '手机屏幕特写', '演示台词：一步操作说清'),
      shot('s3', 'proof', 8, 12, '手指放大结果细节，和原图左右滑动对比', '屏幕录制感特写', '证明台词：指出具体差别'),
      shot('s4', 'cta', 12, 15, '人物对镜头点头，手机停在结果页', '中近景', '行动台词：谁适合用，一句'),
    ],
  },
  {
    id: 'kitchen-gadget',
    name: '厨房神器',
    category: '家居',
    fitFor: '厨房小电、收纳、清洁用品',
    durationSec: 18,
    hookExample: '切洋葱不流泪的方法，被我找到了',
    character: '35 岁左右女生，围裙，头发利落扎起',
    setting: '明亮厨房台面，食材摆好，顶光干净',
    productPlacement: '台面中央，操作动作完整不剪辑跳步',
    settingEn: 'bright kitchen counter, ingredients ready, clean top light',
    characterEn: 'a woman in her mid-30s, apron, hair tied back neatly',
    gradient: ['#16A34A', '#84CC16', '#FACC15'],
    productTag: '省时',
    subtitleLines: ['切洋葱不流泪', '十秒搞定', '水一冲就干净', '厨房小白也行'],
    shots: [
      shot('s1', 'hook', 0, 3, '人物被老办法折腾的狼狈瞬间，摇头把旧工具推开', '台面中景', '钩子台词：痛点现场先行'),
      shot('s2', 'demo', 3, 10, '用 {product} 完整操作一遍，动作不跳剪，计时感拉满', '俯拍台面特写', '演示台词：步骤边做边报'),
      shot('s3', 'proof', 10, 14, '展示成品状态，再把工具水冲洗净举到镜头前', '成品特写切工具特写', '证明台词：结果和好打理一起给'),
      shot('s4', 'cta', 14, 18, '把工具收进抽屉不占地，对镜头比 OK', '中景', '行动台词：适合什么厨房'),
    ],
  },
  {
    id: 'clean-compare',
    name: '实测对比',
    category: '家居',
    fitFor: '清洁、家电、个护电器',
    durationSec: 20,
    hookExample: '左边用了，右边没用，你自己看',
    character: '30 岁左右男生，家居 T 恤，袖子挽起',
    setting: '阳台/卫生间，待清洁区域一半一半分界明显',
    productPlacement: '只作用于画面左半边，右半边留作对照',
    settingEn: 'balcony or bathroom, a surface split into two halves',
    characterEn: 'a man around 30, home t-shirt, sleeves rolled up',
    gradient: ['#06B6D4', '#0EA5E9', '#2563EB'],
    productTag: '左右对比',
    subtitleLines: ['左边用了右边没用', '同一块地方', '分界线在这', '自己看'],
    shots: [
      shot('s1', 'hook', 0, 4, '镜头扫过脏污全貌，手指在中间划一条分界线', '缓慢横移中景', '钩子台词：先立对照规则'),
      shot('s2', 'demo', 4, 12, '只对左半边用 {product}，完整过程加速但不跳步', '固定机位全程', '演示台词：用量和时间报清'),
      shot('s3', 'proof', 12, 17, '镜头推近分界线，左右状态同框停留 2 秒', '推近特写', '证明台词：少说话，让画面说话'),
      shot('s4', 'cta', 17, 20, '把右半边也处理完，全景展示，点头收尾', '拉回中景', '行动台词：一句总结适用场景'),
    ],
  },
  {
    id: 'unboxing-first-look',
    name: '开箱第一眼',
    category: '服饰',
    fitFor: '服饰、鞋包、配饰',
    durationSec: 15,
    hookExample: '拆开快递那一秒，我就知道留下了',
    character: '23 岁左右女生，休闲穿搭，笑容自然',
    setting: '玄关/卧室地毯，快递箱在脚边，日光',
    productPlacement: '从箱中取出时正面朝镜头，吊牌可见但不特写价格',
    settingEn: 'bedroom rug by the door, delivery box on the floor, daylight',
    characterEn: 'a woman in her early 20s, casual outfit, natural smile',
    gradient: ['#DB2777', '#9333EA', '#2563EB'],
    productTag: '开箱',
    subtitleLines: ['拆开那一秒', '质感先摸给你看', '上身效果', '尺码参考在下面'],
    shots: [
      shot('s1', 'hook', 0, 3, '划开快递箱，探头看进去，眼睛亮起来', '俯拍切脸部反应', '钩子台词：第一眼的反应先行'),
      shot('s2', 'demo', 3, 8, '取出 {product} 抖开，手掌抚过面料展示质感', '中景，面料特写插入', '演示台词：面料和做工说具体'),
      shot('s3', 'proof', 8, 12, '快速上身，镜前转一圈，拉近看版型细节', '全身镜面镜头', '证明台词：身高体重和尺码报清'),
      shot('s4', 'cta', 12, 15, '对镜头比心，产品上身状态定格', '中近景', '行动台词：适合什么身材/场合'),
    ],
  },
  {
    id: 'outfit-turn',
    name: '穿搭转身',
    category: '服饰',
    fitFor: '女装、鞋履、配饰',
    durationSec: 12,
    hookExample: '同一件外套，3 种穿法差这么多',
    character: '26 岁左右女生，妆容精致，长发',
    setting: '落地镜前，背景简洁，暖光',
    productPlacement: '全程上身，转身时下摆动态给足',
    settingEn: 'full-length mirror, clean background, warm light',
    characterEn: 'a woman in her mid-20s, polished makeup, long hair',
    gradient: ['#9333EA', '#E11D63', '#FF5A2E'],
    productTag: '3 种穿法',
    subtitleLines: ['同一件外套', '第一种通勤', '第二种约会', '你选哪种'],
    shots: [
      shot('s1', 'hook', 0, 3, '人物穿着基础款站在镜前，摇头，字幕抛出问题', '全身固定机位', '钩子台词：先给问题或反差'),
      shot('s2', 'demo', 3, 8, '卡点转身两次，每次换一种搭配，{product} 始终是主角', '同机位卡点剪辑', '演示台词：每种穿法一句点评'),
      shot('s3', 'proof', 8, 10, '走近镜头展示面料垂感和细节', '推近中景', '证明台词：细节看得见'),
      shot('s4', 'cta', 10, 12, '定格最满意的一种，指向下方', '全身定格', '行动台词：让观众投票选'),
    ],
  },
];

export function getSceneTemplate(id: string): UgcSceneTemplate {
  return UGC_SCENE_TEMPLATES.find((scene) => scene.id === id) ?? UGC_SCENE_TEMPLATES[0];
}
