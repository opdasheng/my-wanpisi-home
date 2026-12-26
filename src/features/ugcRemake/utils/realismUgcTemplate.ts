// 爆款复刻台 · 真实感 UGC 模板（OneFlow 原创）
// 原理：不让模型生成「一张漂亮的图」，而是生成「一个真实生活瞬间，被在场的人随手拍下来」。
// 只借 10 模块骨架的机制想法；文案、提示词、清单全部为 OneFlow 原创。
// 2026-12-24 测试成片（杭州陶瓷杯）经 Luffy 手机验收「过关」后进站为标准模板。
// 纯函数：无随机、无时间、无网络、不调用 API。价格为参考估算，生成前以平台报价为准。

export const REALISM_STORAGE_KEY = 'oneflow-realism-ugc-v1';

/** Muse Video 2 参考价（美元/秒）：fal 促销价与标价，2026-12-24 核，生成前以当日页面为准。 */
export const REALISM_PROMO_RATE_USD_PER_SEC = 0.04;
export const REALISM_LIST_RATE_USD_PER_SEC = 0.08;

export type RealismDurationSec = 10 | 15;

export type RealismUgcInput = {
  city: string;
  space: string;
  when: string;
  name: string;
  age: string;
  outfit: string;
  wornDetails: string;
  filmer: string;
  product: string;
  productDetail: string;
  light: string;
  clutter: string;
  sounds: string;
  line1: string;
  line2: string;
  line3: string;
  line4: string;
  durationSec: RealismDurationSec;
  /** 预算内允许的重抽总次数（含第一次） */
  tries: number;
};

export const REALISM_DEFAULT_INPUT: RealismUgcInput = {
  city: '杭州',
  space: '小公寓的餐桌边',
  when: '周四晚上',
  name: '小鱼',
  age: '27',
  outfit: '褪色的鼠尾草绿卫衣和深灰卫裤',
  wornDetails: '低马尾碎发、袖口起球、左脸一颗小痣',
  filmer: '室友',
  product: '奶油色手工陶瓷杯',
  productDetail: '杯身一颗手绘钴蓝点、杯底一条短刻痕',
  light: '普通吸顶灯的暖光',
  clutter: '半拆的快递盒和揉皱的包装纸、半碗没吃完的面、贴满磁贴的小冰箱',
  sounds: '包装纸摩擦声、冰箱嗡嗡声、隔壁隐约的电视声、杯子碰桌面的轻响',
  line1: '就一个蓝点啊？',
  line2: '你再转过来看看。',
  line3: '等一下…',
  line4: '这也太手工了吧！',
  durationSec: 15,
  tries: 3,
};

export type RealismModule = { step: string; title: string; body: string };

export const REALISM_MODULES: RealismModule[] = [
  { step: '1', title: '纪录片开场', body: '不设防的真实生活片段，像亲近的人随手拍进自己相册的竖屏手机视频。' },
  { step: '2', title: '具体地点时刻', body: '城市 + 空间 + 星期几 + 时段，不写「温馨的房间」这种空话。' },
  { step: '3', title: '人物', body: '名字、年龄、引用人物设定图，同一套衣服，带 worn 细节（起球、碎发、旧妆）。' },
  { step: '4', title: '谁在拍', body: '画外的人拿手机拍，本人不入镜；诚实的手持感，不用稳定器。' },
  { step: '5', title: '产品', body: '逐张引用产品参考图，写明每张要原样保留什么，小细节单独特写。' },
  { step: '6', title: '活的背景', body: '普通顶灯、生活杂物、痕迹都在；背景保持活着，不虚化成广告布景。' },
  { step: '7', title: '镜头瑕疵', body: '构图慢半拍、一次失误变焦、推向镜头时对焦犹豫一次；不摆拍、不推销、不演。' },
  { step: '8', title: '房间的声音', body: '不用音乐不用广告腔；列具体环境声，两个声音带犹豫呼吸，拿手机的人更近。' },
  { step: '9', title: '三段计时', body: '三段各一个动作加一句短台词，台词可以没说完，结尾落自发小动作。' },
  { step: '10', title: '自然收尾', body: '事情还在继续录制就停；普通曝光，无慢动作、无字幕、无 logo、无相机界面。' },
];

export const REALISM_PRE_CHECKLIST: string[] = [
  '人物设定图已备：同一人四视图（特写 / 正面全身 / 侧面 / 背面），穿视频里同一套衣服。',
  '设定图写普通人特征（痣、眉毛不对称、泛红、碎发），不写「漂亮 / 模特」，真实中国脸不精修。',
  '关掉提示词美化（prompt enhancer），否则普通人会被美化回去。',
  '产品参考图已备：每个要保真的元素一张图，每个小细节（刻字 / 扣件 / 图案）单独一张特写。',
  '首帧四项质检（脸 / 痣记 / 头发 / 服装配饰）全过才进视频，不过就重抽首帧，不硬救。',
  '人物图在提示词里声明「只作身份参考，忽略灰底和多视图」，防模型把灰底或两个人一起生成。',
  '台词是人话：短、可以没说完、带犹豫；不写广告腔，不堆卖点。',
  '成本门已定：单条价 × 重抽上限写死，超了就停，不追加。',
];

export const REALISM_ACCEPTANCE: string[] = [
  '第一秒像不像广告？像广告就是不过，改场景和台词，不换模型。',
  '脸前后是不是同一个人、像不像普通中国脸？换脸或网红脸就是不过。',
  '产品小细节有没有变形、增减或串位？变形就是不过。',
  '声音像不像房间里真录的、两个声音分得清、口型对得上？在手机外放听一遍再定。',
];

export type RealismCost = {
  durationSec: RealismDurationSec;
  tries: number;
  promoPerClipUsd: number;
  listPerClipUsd: number;
  promoBudgetUsd: number;
  listBudgetUsd: number;
};

export type RealismUgcPlan = {
  input: RealismUgcInput;
  modules: RealismModule[];
  preChecklist: string[];
  acceptance: string[];
  cost: RealismCost;
  prompts: {
    characterSheetZh: string;
    characterSheetEn: string;
    productRefZh: string;
    productRefEn: string;
    videoZh: string;
    videoEn: string;
  };
  copyText: string;
  markdown: string;
};

function pick(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function roundUsd(value: number): number {
  return Math.round(value * 100) / 100;
}

export function normalizeRealismInput(
  input: Partial<RealismUgcInput> | null | undefined,
): RealismUgcInput {
  const d = REALISM_DEFAULT_INPUT;
  const triesRaw = typeof input?.tries === 'number' ? Math.round(input.tries) : d.tries;
  return {
    city: pick(input?.city, d.city),
    space: pick(input?.space, d.space),
    when: pick(input?.when, d.when),
    name: pick(input?.name, d.name),
    age: pick(input?.age, d.age),
    outfit: pick(input?.outfit, d.outfit),
    wornDetails: pick(input?.wornDetails, d.wornDetails),
    filmer: pick(input?.filmer, d.filmer),
    product: pick(input?.product, d.product),
    productDetail: pick(input?.productDetail, d.productDetail),
    light: pick(input?.light, d.light),
    clutter: pick(input?.clutter, d.clutter),
    sounds: pick(input?.sounds, d.sounds),
    line1: pick(input?.line1, d.line1),
    line2: pick(input?.line2, d.line2),
    line3: pick(input?.line3, d.line3),
    line4: pick(input?.line4, d.line4),
    durationSec: input?.durationSec === 10 ? 10 : 15,
    tries: Math.min(5, Math.max(1, triesRaw)),
  };
}

export function buildRealismUgcPlan(
  rawInput: Partial<RealismUgcInput> | null | undefined,
): RealismUgcPlan {
  const input = normalizeRealismInput(rawInput);
  const seg = input.durationSec === 15 ? ['0–4s', '4–9s', '9–15s'] : ['0–3s', '3–6s', '6–10s'];

  const cost: RealismCost = {
    durationSec: input.durationSec,
    tries: input.tries,
    promoPerClipUsd: roundUsd(input.durationSec * REALISM_PROMO_RATE_USD_PER_SEC),
    listPerClipUsd: roundUsd(input.durationSec * REALISM_LIST_RATE_USD_PER_SEC),
    promoBudgetUsd: roundUsd(input.durationSec * REALISM_PROMO_RATE_USD_PER_SEC * input.tries),
    listBudgetUsd: roundUsd(input.durationSec * REALISM_LIST_RATE_USD_PER_SEC * input.tries),
  };

  const prompts = {
    characterSheetZh: [
      '人物设定图：一张横图，纯色浅灰背景，同一位普通中国女生四个视图并排——',
      '左：头肩特写正对镜头；右三张同比例全身：正面、右侧面、背面。',
      `${input.age} 岁，普通长相，不是模特；${input.wornDetails}；穿${input.outfit}。`,
      '真实皮肤：毛孔、细小绒毛、自然泛红，不要磨皮，不要蜡像感，不要塑料感。',
      '衣物有真实褶皱和磨损。自然色，低饱和。无文字、无标签、无 logo、无水印。',
      '生成 2 张，挑年龄对的那张；关掉提示词美化。',
    ].join(''),
    characterSheetEn: [
      'Character reference sheet: one wide photo on a plain light-grey backdrop, four views of the same ordinary Chinese woman side by side.',
      'Left: head-and-shoulders close-up facing camera. Then three full-length views at the same scale: front, right profile, back.',
      `She is ${input.age}, ordinary-looking, not a model. Worn details: ${input.wornDetails}. She wears: ${input.outfit}.`,
      'Real skin with visible pores and natural redness. Never airbrushed, never waxy, never plastic.',
      'Fabric with real creases and wear. Natural colour, restrained saturation. No text, no labels, no logos, no watermark.',
    ].join(' '),
    productRefZh: [
      `产品参考图：${input.product}，一张全图加一张小细节特写，纯色背景，普通日光。`,
      `必须原样保留：${input.productDetail}。`,
      '每个要保真的元素一张图，每个小细节单独一张特写；无品牌、无文字、无 logo。',
      '真实材质质感，不要广告精修，不要倒影棚拍感。',
    ].join(''),
    productRefEn: [
      `Product reference: ${input.product}. One full view plus one close-up of the small detail, plain background, ordinary daylight.`,
      `Keep exactly: ${input.productDetail}.`,
      'One photo per element that must stay faithful, one close-up per small detail. No brand, no text, no logo.',
      'Real material texture. No ad retouching, no studio product-shot look.',
    ].join(' '),
    videoZh: [
      `${input.durationSec} 秒不设防的真实生活。竖屏 9:16 手机随手拍，像${input.filmer}拍进自己相册的片段。`,
      `${input.city}一间${input.space}，${input.when}。`,
      `${input.name}，${input.age} 岁，是 @Image1 里的人：同一张脸、眼睛、皮肤、发型和${input.outfit}（忽略灰底与多视图，仅作身份参考）。她侧坐在桌边，${input.wornDetails}。`,
      `${input.filmer}在对面拿手机拍她，本人不入镜。诚实手持，一次判断失误的变焦。`,
      `她手里是 @Image2 的${input.product}，原样保留${input.productDetail}，不要增减细节。`,
      `${input.light}，桌边有${input.clutter}。皮肤不精修。背景保持活着，不要虚化成布景。`,
      '构图跟随她慢半拍；她把产品推向镜头时对焦犹豫一次。不摆拍、不对镜头推销、不演，她只是在拆东西、看东西。',
      `现场声：${input.sounds}。中文对话，两个自然声音，拿手机的人更近更响，口型准确，无配乐无旁白。台词各说一次、按顺序、像刚想到的；保留犹豫和呼吸，有一句接在笑声尾巴上。`,
      `${seg[0]}：她把${input.product}在手里转了转，有点好笑，说「${input.line1}」${input.filmer}忍着笑回「${input.line2}」。`,
      `${seg[1]}：她转到小细节那一面，安静下来，吸一口气，「${input.line3}」。`,
      `${seg[2]}：她把${input.product}举近镜头，小细节看得清，笑出声说「${input.line4}」，然后推一下${input.filmer}的手，手机晃一下。`,
      '他们继续做原来的事，录制停止。自然动作，普通曝光，无慢动作、无字幕、无 logo、无相机界面、无水印。',
    ].join(''),
    videoEn: [
      `An unguarded ${input.durationSec} seconds of real life. Candid vertical 9:16 phone footage, the kind of clip a ${input.filmer} films for their own camera roll.`,
      `A small place in ${input.city} (${input.space}), ${input.when}.`,
      `${input.name}, ${input.age}, is the woman in @Image1: same face, eyes, skin, hair and outfit (${input.outfit}; ignore the grey backdrop and the several views, identity reference only). Worn details: ${input.wornDetails}.`,
      `Her ${input.filmer} films her from across the table and stays off camera. Honest handheld footage, one slightly misjudged zoom in.`,
      `In her hands: the ${input.product} from @Image2. Keep exactly: ${input.productDetail}. Do not add or remove details.`,
      `${input.light}. Around her: ${input.clutter}. Unretouched skin. Leave the background alive, no ad-style blur.`,
      'Framing responds to her a fraction late. Autofocus hunts once when she pushes the product towards the lens. No poses, no presenting to camera, no theatrical acting.',
      `Live room sound only: ${input.sounds}. Mandarin dialogue, two distinct natural voices, the person holding the phone closer and louder, accurate lip sync, no music, no narration. Each line once, in order, as if just thought of; keep hesitations and breaths, one reply starts on the tail of a laugh.`,
      `${seg[0]}: she turns the product in her hands, amused, says "${input.line1}" The ${input.filmer}, trying not to laugh: "${input.line2}"`,
      `${seg[1]}: she rotates it to the small detail, goes quiet, breathes in, "${input.line3}"`,
      `${seg[2]}: she holds it close to the lens, detail visible, laughs, says "${input.line4}", then nudges the filmer's hand and the phone shakes.`,
      'They carry on with what they are doing as recording stops. Natural motion, ordinary exposure, no slow motion, no subtitles, no logos, no camera interface, no watermark.',
    ].join(' '),
  };

  const costLine = `成本门：${input.durationSec} 秒单条参考价 促销 $${cost.promoPerClipUsd.toFixed(2)} / 标价 $${cost.listPerClipUsd.toFixed(2)}（$${REALISM_PROMO_RATE_USD_PER_SEC}/秒促销、$${REALISM_LIST_RATE_USD_PER_SEC}/秒标价，2026-12-24 核，生成前以平台当日报价为准）；预算上限 ${input.tries} 次含重抽，总预算 促销 $${cost.promoBudgetUsd.toFixed(2)} / 标价 $${cost.listBudgetUsd.toFixed(2)}，超了就停。`;

  const copyText = [
    `真实感 UGC × ${input.product}（${input.durationSec} 秒竖屏，10 模块）`,
    '原理：拍一个真实生活瞬间，不拍一张漂亮的图；拍反应，不拍演示。',
    '',
    '【人物设定图】',
    prompts.characterSheetZh,
    `EN: ${prompts.characterSheetEn}`,
    '',
    '【产品参考图】',
    prompts.productRefZh,
    `EN: ${prompts.productRefEn}`,
    '',
    '【视频提示词】',
    prompts.videoZh,
    `EN: ${prompts.videoEn}`,
    '',
    costLine,
    '合规：发布标注 AI 生成；真实中国脸不精修；不冒充真人测评或真人购买；学机制不抄素材。',
  ].join('\n');

  const markdown = [
    `# 真实感 UGC 制作包：${input.product}`,
    '',
    `- 场景：${input.city} · ${input.space} · ${input.when}`,
    `- 人物：${input.name}（${input.age} 岁）｜拍摄者：${input.filmer}（画外）｜时长：${input.durationSec} 秒竖屏`,
    `- 产品：${input.product}｜小细节：${input.productDetail}`,
    '',
    '## 10 模块骨架',
    '',
    ...REALISM_MODULES.map((m) => `${m.step}. **${m.title}**：${m.body}`),
    '',
    '## 提示词（中英对照）',
    '',
    '### 人物设定图',
    '',
    `- 中文：${prompts.characterSheetZh}`,
    `- EN: ${prompts.characterSheetEn}`,
    '',
    '### 产品参考图',
    '',
    `- 中文：${prompts.productRefZh}`,
    `- EN: ${prompts.productRefEn}`,
    '',
    `### 视频（${input.durationSec} 秒）`,
    '',
    `- 中文：${prompts.videoZh}`,
    `- EN: ${prompts.videoEn}`,
    '',
    '## 成本门',
    '',
    `- ${costLine}`,
    '',
    '## 生成前检查清单',
    '',
    ...REALISM_PRE_CHECKLIST.map((item) => `- [] ${item}`),
    '',
    '## 验收四项（手机上看 / 听）',
    '',
    ...REALISM_ACCEPTANCE.map((item) => `- [] ${item}`),
    '',
    '提醒：发布时标注 AI 生成。学机制，不抄素材。',
    '',
    '由 OneFlow 爆款复刻台「真实感 UGC」模板生成，文案与提示词为 OneFlow 原创。',
  ].join('\n');

  return {
    input,
    modules: REALISM_MODULES,
    preChecklist: REALISM_PRE_CHECKLIST,
    acceptance: REALISM_ACCEPTANCE,
    cost,
    prompts,
    copyText,
    markdown,
  };
}
