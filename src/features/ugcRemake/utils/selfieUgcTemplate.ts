// 爆款复刻台 · 自拍口播 UGC 模板（OneFlow 原创，标准件 v0.1）
// 原理：本人拿手机自拍口播，12–15 秒切 2 段生成，每段一个动作；
// 段 A 说钩子并指向产品，段 B 说好处 + 行动指令，产品特写用真实图后期贴。
// 只借「自拍口播」格式机制；文案、提示词、清单全部为 OneFlow 原创。
// 示例预填小鱼 + 陶瓷杯（与真实感模板同一已验证示例，只换格式）。
// 纯函数：无随机、无时间、无网络、不调用 API。价格为参考估算，生成前以平台报价为准。

export const SELFIE_STORAGE_KEY = 'oneflow-selfie-ugc-v1';
export const SELFIE_TEMPLATE_VERSION = '自拍口播 v0.1';

/** Muse Video 2 参考价（美元/秒）：fal 促销价与标价，2026-12-24 核，生成前以当日页面为准。 */
export const SELFIE_PROMO_RATE_USD_PER_SEC = 0.04;
export const SELFIE_LIST_RATE_USD_PER_SEC = 0.08;

export type SelfieDurationSec = 12 | 15;
export type SelfieHookId = 'A' | 'B' | 'C';

export type SelfieHook = {
  id: SelfieHookId;
  label: string;
  lineA: string;
  lineB: string;
  lineAEn: string;
  lineBEn: string;
  proofAction: string;
  proofActionEn: string;
};

/** 三条示例钩子：同一人物同一产品，只换开头。钩子 A 含示例价格台词，上线前必须核真实价格。 */
export const SELFIE_HOOKS: SelfieHook[] = [
  {
    id: 'A',
    label: '钩子 A · 反差型',
    lineA: '就一个蓝点，卖我八十九？',
    lineB: '转过来，杯底还有刻痕。手工的，每只都不一样。链接在下面，自己看。',
    lineAEn: 'One blue dot, and it costs this much?',
    lineBEn: "Turn it over — there's a mark on the bottom. Handmade, so no two are alike. Link below.",
    proofAction: '手指点一下杯身钴蓝点，再把杯子转过来露出杯底短刻痕',
    proofActionEn: 'tap the cobalt-blue dot on the mug, then turn the mug to show the short mark on its base',
  },
  {
    id: 'B',
    label: '钩子 B · 吐槽型',
    lineA: '我室友说这杯子像没画完。',
    lineB: '没画完的才对，机器印的才一模一样。想要同款点下面，没有一模一样的啊。',
    lineAEn: 'My roommate says this mug looks unfinished.',
    lineBEn: "That's the point. Machine-printed ones all look the same. Link below — yours won't match mine.",
    proofAction: '举起杯子对镜头轻轻晃一下，杯底刻痕特写用真实图后期贴入',
    proofActionEn: 'lift the mug and give it a small shake to camera; the base-mark close-up is a real photo added in post',
  },
  {
    id: 'C',
    label: '钩子 C · 日常型',
    lineA: '早上喝水就用它，顺手。',
    lineB: '蓝点是手绘的，洗了这么多次也没掉。链接放下面了。',
    lineAEn: 'This is just my morning mug now.',
    lineBEn: "The blue dot is hand-painted, still there after all these washes. Link's below.",
    proofAction: '端杯喝一口放下，再用手指蹭一下杯身蓝点',
    proofActionEn: 'take a sip and set the mug down, then rub the blue dot with one fingertip',
  },
];

export const SELFIE_PRICE_WARNING =
  '价格提醒：钩子 A 台词里的「八十九」是示例价格，不是真价格。上线前核真实价格，没有真实价格就改台词，不编。';

export type SelfieUgcInput = {
  name: string;
  age: string;
  outfit: string;
  wornDetails: string;
  space: string;
  light: string;
  clutter: string;
  product: string;
  productDetail: string;
  /** 一句卖点 */
  sellingPoint: string;
  /** 一个证明镜头 */
  proofShot: string;
  /** 一句行动指令 */
  cta: string;
  hookId: SelfieHookId;
  lineA: string;
  lineB: string;
  durationSec: SelfieDurationSec;
  /** 预算内允许的轮数（第一轮 3 条钩子，质检不过只重抽失败段） */
  rounds: number;
};

export const SELFIE_DEFAULT_INPUT: SelfieUgcInput = {
  name: '小鱼',
  age: '27',
  outfit: '褪色的鼠尾草绿卫衣',
  wornDetails: '低马尾碎发、左脸一颗小痣',
  space: '小公寓的餐桌边',
  light: '普通吸顶灯的暖光',
  clutter: '半拆的快递盒、贴满磁贴的小冰箱',
  product: '奶油色手工陶瓷杯',
  productDetail: '杯身一颗手绘钴蓝点、杯底一条短刻痕',
  sellingPoint: '手工的，每只都不一样',
  proofShot: '手指点杯身钴蓝点 → 转杯露出杯底短刻痕',
  cta: '链接在下面，自己看',
  hookId: 'A',
  lineA: SELFIE_HOOKS[0].lineA,
  lineB: SELFIE_HOOKS[0].lineB,
  durationSec: 15,
  rounds: 2,
};

/** 标准件的 5 个输入，其余全部锁死。 */
export const SELFIE_INPUTS: Array<{ step: string; title: string; body: string }> = [
  { step: '1', title: '角色锚点包', body: '9 宫格或 3–4 张母版定脸，每次生成只引用母版，不拿生成图的生成图当参考。' },
  { step: '2', title: '产品母版图', body: '全图加小细节特写，要原样保留的细节单独一张。' },
  { step: '3', title: '一句卖点', body: '只说一个好处，说清为什么值得停下来看。' },
  { step: '4', title: '一个证明镜头', body: '卖点必须被画面兑现：指、转、蹭、喝，动作看得见。' },
  { step: '5', title: '一句行动指令', body: '结尾只给一个动作：点链接、看下面、自己看。' },
];

/** 三道质检门，不过不往下走。 */
export const SELFIE_QC_GATES: Array<{ title: string; items: string[] }> = [
  {
    title: '首帧门（花视频钱之前）',
    items: [
      '脸是锚点包里同一个人，没有换脸或网红脸。',
      '标志记号在原位（示例：左脸小痣），发型和衣服与母版一致。',
      '产品在画面里，关键细节在原位（示例：杯身蓝点）。',
      '首帧不过就重抽首帧，不进视频模型硬救。',
    ],
  },
  {
    title: '片段门（抽帧看）',
    items: [
      '两段脸、发型、衣服连贯，是同一个人同一套衣服。',
      '手正常：手指数量对、动作只做一个、没有多余肢体。',
      '口型对得上台词，声音像手机近距离录的，不用广告腔。',
      '无烧录字幕、无水印、无相机界面；字幕后期加。',
    ],
  },
  {
    title: '发布门（发之前）',
    items: [
      'AI 生成标注带了，不冒充真人测评或真人购买。',
      '卖点有证明镜头兑现，台词承诺和画面说同一件事。',
      SELFIE_PRICE_WARNING,
      '矩阵变体只换钩子句和行动指令，同文案不许多账号齐发。',
    ],
  },
];

export const SELFIE_ACCEPTANCE: string[] = [
  '像不像真人自己拿手机拍的？像广告就是不过，改场景和台词，不换模型。',
  '脸前后是不是同一个人、像不像普通中国脸？换脸或网红脸就是不过。',
  '声音和口型在手机外放过不过？听一遍再定。',
  '愿不愿意发到矩阵测试池？不愿意就只重抽失败的那一段。',
];

/** NOP 回执字段：每条视频一条，数据回填后进 NOP-Score。 */
export const SELFIE_RECEIPT_FIELDS: string[] = [
  '意图 ID',
  `模板版本（${SELFIE_TEMPLATE_VERSION}）`,
  '角色锚点 ID',
  '产品 ID',
  '钩子编号',
  '模型与版本',
  '提示词哈希',
  '每段花费',
  '三道门分数',
  '发布账号与时间',
  '24h / 72h 播放、完播、点击、转化回填',
];

export type SelfieCost = {
  durationSec: SelfieDurationSec;
  rounds: number;
  promoPerClipUsd: number;
  listPerClipUsd: number;
  promoPerRoundUsd: number;
  listPerRoundUsd: number;
  promoBudgetUsd: number;
  listBudgetUsd: number;
};

export type SelfieUgcPlan = {
  input: SelfieUgcInput;
  hook: SelfieHook;
  hooks: SelfieHook[];
  inputs: typeof SELFIE_INPUTS;
  qcGates: typeof SELFIE_QC_GATES;
  acceptance: string[];
  receiptFields: string[];
  priceWarning: string;
  cost: SelfieCost;
  prompts: {
    anchorSheetZh: string;
    anchorSheetEn: string;
    productRefZh: string;
    productRefEn: string;
    segmentAZh: string;
    segmentAEn: string;
    segmentBZh: string;
    segmentBEn: string;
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

export function getSelfieHook(id: unknown): SelfieHook {
  return SELFIE_HOOKS.find((hook) => hook.id === id) ?? SELFIE_HOOKS[0];
}

export function normalizeSelfieInput(
  input: Partial<SelfieUgcInput> | null | undefined,
): SelfieUgcInput {
  const d = SELFIE_DEFAULT_INPUT;
  const hook = getSelfieHook(input?.hookId);
  const roundsRaw = typeof input?.rounds === 'number' ? Math.round(input.rounds) : d.rounds;
  return {
    name: pick(input?.name, d.name),
    age: pick(input?.age, d.age),
    outfit: pick(input?.outfit, d.outfit),
    wornDetails: pick(input?.wornDetails, d.wornDetails),
    space: pick(input?.space, d.space),
    light: pick(input?.light, d.light),
    clutter: pick(input?.clutter, d.clutter),
    product: pick(input?.product, d.product),
    productDetail: pick(input?.productDetail, d.productDetail),
    sellingPoint: pick(input?.sellingPoint, d.sellingPoint),
    proofShot: pick(input?.proofShot, d.proofShot),
    cta: pick(input?.cta, d.cta),
    hookId: hook.id,
    lineA: pick(input?.lineA, hook.lineA),
    lineB: pick(input?.lineB, hook.lineB),
    durationSec: input?.durationSec === 12 ? 12 : 15,
    rounds: Math.min(3, Math.max(1, roundsRaw)),
  };
}

export function buildSelfieUgcPlan(
  rawInput: Partial<SelfieUgcInput> | null | undefined,
): SelfieUgcPlan {
  const input = normalizeSelfieInput(rawInput);
  const hook = getSelfieHook(input.hookId);
  const segA = input.durationSec === 15 ? '0–7s' : '0–6s';
  const segB = input.durationSec === 15 ? '7–15s' : '6–12s';

  const promoPerClip = roundUsd(input.durationSec * SELFIE_PROMO_RATE_USD_PER_SEC);
  const listPerClip = roundUsd(input.durationSec * SELFIE_LIST_RATE_USD_PER_SEC);
  const cost: SelfieCost = {
    durationSec: input.durationSec,
    rounds: input.rounds,
    promoPerClipUsd: promoPerClip,
    listPerClipUsd: listPerClip,
    promoPerRoundUsd: roundUsd(promoPerClip * SELFIE_HOOKS.length),
    listPerRoundUsd: roundUsd(listPerClip * SELFIE_HOOKS.length),
    promoBudgetUsd: roundUsd(promoPerClip * SELFIE_HOOKS.length * input.rounds),
    listBudgetUsd: roundUsd(listPerClip * SELFIE_HOOKS.length * input.rounds),
  };

  const baseZh =
    `${input.age} 岁中国女生${input.name}，${input.wornDetails}，穿${input.outfit}，` +
    `在${input.space}自己拿手机自拍口播，眼平距离，轻微手持晃动，${input.light}，` +
    `背景有${input.clutter}。竖屏 9:16。人物参考图只作身份参考，忽略灰底和多视图。` +
    '不要美化成网红脸，不要换衣服，不要多手指，' +
    `产品是${input.product}，原样保留${input.productDetail}，位置不变。` +
    '声音像手机近距离录的，带一点犹豫，不用广告腔。无字幕、无水印、无相机界面。';
  const baseEn =
    `A ${input.age}-year-old Chinese woman (${input.name}), ${input.wornDetails}, ` +
    `wearing ${input.outfit}, filming herself selfie-style at ${input.space}, ` +
    `eye-level phone distance, slight handheld shake, ${input.light}, ` +
    `background: ${input.clutter}. Vertical 9:16. Reference images are identity ` +
    'reference only; ignore grey background and multi-view layout. No influencer-face ' +
    'beautification, no outfit change, no extra fingers. ' +
    `Product: ${input.product}; keep exactly: ${input.productDetail}. ` +
    'Voice recorded close on a phone, slightly hesitant, no ad voice. ' +
    'No subtitles, no watermark, no camera interface.';

  const prompts = {
    anchorSheetZh:
      `角色锚点包：同一位普通中国女生 9 宫格定妆图——正脸、左右侧脸、3/4 脸、抬头、低头、微笑、说话、近景。` +
      `${input.age} 岁，普通长相，不是模特；${input.wornDetails}；穿${input.outfit}，每格同一套衣服和同一个标志记号。` +
      '真实皮肤：毛孔、自然泛红，不要磨皮，不要蜡像感。纯色背景，自然色，无文字、无 logo、无水印。关掉提示词美化。',
    anchorSheetEn:
      'Character anchor sheet: a 3x3 grid of the same ordinary Chinese woman — front, left and right profile, ' +
      `three-quarter view, looking up, looking down, smiling, speaking, close-up. She is ${input.age}, ` +
      `ordinary-looking, not a model. Details: ${input.wornDetails}. Same outfit in every cell: ${input.outfit}, ` +
      'same distinguishing marks in the same place. Real skin with pores and natural redness, never airbrushed ' +
      'or waxy. Plain background, natural colour, no text, no logo, no watermark.',
    productRefZh:
      `产品母版图：${input.product}，一张全图加一张小细节特写，纯色背景，普通日光。` +
      `必须原样保留：${input.productDetail}。无品牌、无文字、无 logo。真实材质质感，不要广告精修。`,
    productRefEn:
      `Product master: ${input.product}. One full view plus one close-up of the small detail, plain background, ` +
      `ordinary daylight. Keep exactly: ${input.productDetail}. No brand, no text, no logo. ` +
      'Real material texture, no ad retouching.',
    segmentAZh:
      `${baseZh}段 A（${segA}）只做一个动作：近景自拍说钩子，手指或视线指向产品。` +
      `台词：「${input.lineA}」说完停半拍，不解释。`,
    segmentAEn:
      `${baseEn} Segment A (${segA}), one action only: close-up selfie hook line, finger or gaze pointing ` +
      `at the product. Line: "${hook.lineAEn}" Then a half-beat pause, no explaining.`,
    segmentBZh:
      `${baseZh}段 B（${segB}）只做一个动作：${input.proofShot}。` +
      `台词：「${input.lineB}」卖点只说一句：${input.sellingPoint}。` +
      `结尾行动指令：「${input.cta}」。产品特写用真实图后期贴，不让模型画手和标签。`,
    segmentBEn:
      `${baseEn} Segment B (${segB}), one action only: ${hook.proofActionEn}. ` +
      `Line: "${hook.lineBEn}" One selling point only. End on the call to action. ` +
      'The product close-up is a real photo added in post; do not let the model draw hands or labels.',
  };

  const costLine =
    `成本门：${input.durationSec} 秒单条参考价 促销 $${cost.promoPerClipUsd.toFixed(2)} / ` +
    `标价 $${cost.listPerClipUsd.toFixed(2)}（$${SELFIE_PROMO_RATE_USD_PER_SEC}/秒促销、` +
    `$${SELFIE_LIST_RATE_USD_PER_SEC}/秒标价，2026-12-24 核，生成前以平台当日报价为准）；` +
    `3 条钩子一轮 促销 $${cost.promoPerRoundUsd.toFixed(2)} / 标价 $${cost.listPerRoundUsd.toFixed(2)}；` +
    `上限 ${input.rounds} 轮，总预算 促销 $${cost.promoBudgetUsd.toFixed(2)} / 标价 $${cost.listBudgetUsd.toFixed(2)}，超了就停。` +
    '顺序门：先做钩子 A 一条，首帧门和片段门都过，再做 B、C。';

  const copyText = [
    `自拍口播 UGC × ${input.product}（${input.durationSec} 秒竖屏，2 段，${SELFIE_TEMPLATE_VERSION}）`,
    '原理：本人自拍口播，段 A 钩子指产品，段 B 好处 + 行动指令；只换钩子做矩阵变体。',
    SELFIE_PRICE_WARNING,
    '',
    '【角色锚点包】',
    prompts.anchorSheetZh,
    `EN: ${prompts.anchorSheetEn}`,
    '',
    '【产品母版图】',
    prompts.productRefZh,
    `EN: ${prompts.productRefEn}`,
    '',
    `【段 A ${segA} · ${hook.label}】`,
    prompts.segmentAZh,
    `EN: ${prompts.segmentAEn}`,
    '',
    `【段 B ${segB} · 好处 + 行动指令】`,
    prompts.segmentBZh,
    `EN: ${prompts.segmentBEn}`,
    '',
    '【三条钩子（矩阵变体只换开头）】',
    ...SELFIE_HOOKS.map((h) => `${h.label}：A「${h.lineA}」B「${h.lineB}」证明：${h.proofAction}`),
    '',
    costLine,
    '合规：发布标注 AI 生成；真实中国脸不精修；不冒充真人测评或真人购买；学机制不抄素材。',
  ].join('\n');

  const markdown = [
    `# 自拍口播 UGC 制作包：${input.product}（${SELFIE_TEMPLATE_VERSION}）`,
    '',
    `- 人物：${input.name}（${input.age} 岁）｜场景：${input.space}｜时长：${input.durationSec} 秒竖屏，2 段`,
    `- 产品：${input.product}｜小细节：${input.productDetail}`,
    `- 卖点：${input.sellingPoint}｜证明镜头：${input.proofShot}｜行动指令：${input.cta}`,
    `- 当前钩子：${hook.label}`,
    `- ${SELFIE_PRICE_WARNING}`,
    '',
    '## 5 个输入（其余锁死）',
    '',
    ...SELFIE_INPUTS.map((item) => `${item.step}. **${item.title}**：${item.body}`),
    '',
    '## 三条钩子（同一人物同一产品，只换开头）',
    '',
    ...SELFIE_HOOKS.flatMap((h) => [
      `### ${h.label}`,
      '',
      `- 段 A 台词：「${h.lineA}」`,
      `- 段 B 台词：「${h.lineB}」`,
      `- EN: A "${h.lineAEn}" / B "${h.lineBEn}"`,
      `- 证明镜头：${h.proofAction}`,
      '',
    ]),
    '## 提示词（中英对照）',
    '',
    '### 角色锚点包',
    '',
    `- 中文：${prompts.anchorSheetZh}`,
    `- EN: ${prompts.anchorSheetEn}`,
    '',
    '### 产品母版图',
    '',
    `- 中文：${prompts.productRefZh}`,
    `- EN: ${prompts.productRefEn}`,
    '',
    `### 段 A（${segA}）`,
    '',
    `- 中文：${prompts.segmentAZh}`,
    `- EN: ${prompts.segmentAEn}`,
    '',
    `### 段 B（${segB}）`,
    '',
    `- 中文：${prompts.segmentBZh}`,
    `- EN: ${prompts.segmentBEn}`,
    '',
    '## 成本门',
    '',
    `- ${costLine}`,
    '',
    '## 三道质检门',
    '',
    ...SELFIE_QC_GATES.flatMap((gate) => [
      `### ${gate.title}`,
      '',
      ...gate.items.map((item) => `- [] ${item}`),
      '',
    ]),
    '## 验收（手机上看 / 听）',
    '',
    ...SELFIE_ACCEPTANCE.map((item) => `- [] ${item}`),
    '',
    '## NOP 回执字段（每条一条）',
    '',
    SELFIE_RECEIPT_FIELDS.join(' / '),
    '',
    '提醒：发布时标注 AI 生成。学机制，不抄素材。',
    '',
    '由 OneFlow 爆款复刻台「自拍口播 UGC」模板生成，文案与提示词为 OneFlow 原创。',
  ].join('\n');

  return {
    input,
    hook,
    hooks: SELFIE_HOOKS,
    inputs: SELFIE_INPUTS,
    qcGates: SELFIE_QC_GATES,
    acceptance: SELFIE_ACCEPTANCE,
    receiptFields: SELFIE_RECEIPT_FIELDS,
    priceWarning: SELFIE_PRICE_WARNING,
    cost,
    prompts,
    copyText,
    markdown,
  };
}
