// 角色锁定：OneFlow 导演台「选角」阶段的纯逻辑。
// 把同一个人锁成 FACE / BODY / HAIR 三张标准参考卡，以后每条片都拿卡当锚，
// 脸不再一条一个样。这里只组装提示词、清单与角色包，不调用任何生图 API，
// 也不上传或存储用户照片——生成在 Gemini / ChatGPT 里由用户自己完成。
//
// 默认路由 Nano Banana 3 的依据：2026-12-14 同一张虚构测试角色定妆照、
// 同一段提示词、各生成 1 张的同图实测——Nano Banana 3（Gemini）49/60，
// 分辨率 2720×1530、标签在格外留白可直接裁切；ChatGPT（账号界面
// GPT-6.2 High）46.5/60，身份与仰/低头角度更准，作第二意见与漂移重试。
// 提示词为我们自己的改写版（v2，含实测后追加的真实感与角度护栏）。

export const CHARACTER_LOCK_STORAGE_KEY = 'oneflow-character-lock-v1';
export const DIGITAL_HUMAN_STORAGE_KEY = 'oneflow-digital-human-v1';

export type CharacterLockTierId = 'face' | 'face-body' | 'full';
export type CharacterLockRouteId = 'nano' | 'gpt';
export type CharacterLockCardId = 'FACE-01' | 'BODY-01' | 'HAIR-01';

export const DEFAULT_CHARACTER_LOCK_ROUTE: CharacterLockRouteId = 'nano';
export const DEFAULT_CHARACTER_LOCK_TIER: CharacterLockTierId = 'face';

export type CharacterLockTier = {
  id: CharacterLockTierId;
  label: string;
  description: string;
  cardIds: CharacterLockCardId[];
};

export const CHARACTER_LOCK_TIERS: CharacterLockTier[] = [
  {
    id: 'face',
    label: '数字人口播 / 创始人 IP',
    description: '只做 FACE-01 脸部锁定，再从中裁正脸做定妆照。最省生成次数。',
    cardIds: ['FACE-01'],
  },
  {
    id: 'face-body',
    label: '带货 / 小红书换装',
    description: 'FACE-01 + BODY-01：脸和身材比例一起锁，换装换场景不换人。',
    cardIds: ['FACE-01', 'BODY-01'],
  },
  {
    id: 'full',
    label: '妆造 / 发型测试',
    description: 'FACE-01 + BODY-01 + HAIR-01 三卡全做，发型妆造怎么变都是同一个人。',
    cardIds: ['FACE-01', 'BODY-01', 'HAIR-01'],
  },
];

export function getCharacterLockTier(tierId: CharacterLockTierId): CharacterLockTier {
  return CHARACTER_LOCK_TIERS.find((tier) => tier.id === tierId) ?? CHARACTER_LOCK_TIERS[0];
}

export type CharacterLockRoute = {
  id: CharacterLockRouteId;
  label: string;
  toolLabel: string;
  url: string;
  badge: string;
  description: string;
};

export const CHARACTER_LOCK_ROUTES: CharacterLockRoute[] = [
  {
    id: 'nano',
    label: 'Nano Banana 3（默认）',
    toolLabel: '打开 Gemini',
    url: 'https://gemini.google.com',
    badge: '实测 49/60',
    description:
      '默认走这条。2026-12-14 同图实测胜出：输出 2720×1530，每格约 645px，标签在格外留白、格间有间隔，裁格直接当参考图用。',
  },
  {
    id: 'gpt',
    label: 'ChatGPT（第二意见）',
    toolLabel: '打开 ChatGPT',
    url: 'https://chatgpt.com',
    badge: '实测 46.5/60',
    description:
      '身份和仰/低头角度更准，但分辨率 1774×887、标签压在图上。角色漂移时换这条重试，或拿它复核 Nano 的结果是不是同一个人。',
  },
];

export function getCharacterLockRoute(routeId: CharacterLockRouteId): CharacterLockRoute {
  return CHARACTER_LOCK_ROUTES.find((route) => route.id === routeId) ?? CHARACTER_LOCK_ROUTES[0];
}

export type CharacterLockCard = {
  id: CharacterLockCardId;
  title: string;
  purpose: string;
  prompt: string;
};

// 三卡共用的真实感与版式护栏（v2）：实测里两家都会偷偷美化，
// 所以把「保留什么」写具体；标签必须在格外留白，否则裁格会带上文字。
const REALISM_GUARD =
  'Keep the under-eye bags, stubble density, skin freckles, moles, hairline, and messy stray hairs exactly as in the photo. Tired, ordinary, unretouched. Do not beautify, slim, smooth the skin, enlarge the eyes, or change the apparent age.';
const LAYOUT_GUARD =
  'Put each label in the margin below its cell, never on top of the person. Leave clear gutters between cells so each cell can be cropped cleanly. Output the highest resolution available.';

const FACE_PROMPT = [
  'Use the attached photo as the only identity source for this person.',
  'Make one reference sheet: a 4 by 2 grid on a plain neutral gray background, soft even studio light, same camera distance and head size in every cell, head and shoulders filling most of each cell.',
  'Cells: front view, left three-quarter, right three-quarter, left profile, right profile, chin slightly up, chin slightly down, gentle closed-mouth smile.',
  'Chin up cell: camera below eye level looking up, chin raised about 20 degrees. Chin down cell: camera above eye level looking down, chin lowered about 20 degrees. These two cells must not look like the front view.',
  'Keep the exact same person in all cells: same face shape, age, skin texture with visible pores, and natural left-right asymmetry. Do not change the hairstyle or clothing.',
  REALISM_GUARD,
  LAYOUT_GUARD,
].join('\n');

const BODY_PROMPT = [
  'Use the attached photo as the only identity source for this person.',
  'Make one reference sheet: a 4 by 2 grid on a plain neutral gray background, soft even studio light, full body visible head to shoes, same scale in every cell.',
  'Show eight standing views turning 45 degrees at a time, neutral relaxed pose, arms at the sides, each cell labeled with its angle.',
  'Wear simple opaque fitted neutral clothing with no logo.',
  'Keep the exact same person, face, age, height, and body proportions in all cells. Do not reshape the body, lengthen the legs, or beautify the face.',
  REALISM_GUARD,
  LAYOUT_GUARD,
].join('\n');

const HAIR_PROMPT = [
  'Use the attached photo as the only identity source for this person.',
  'Make one reference sheet: a 4 by 2 grid on a plain neutral gray background, soft even studio light, identical framing, expression, and head size in every cell, head and shoulders filling most of each cell.',
  'Cell 1 keeps the original hairstyle. The other seven cells change only the hairstyle, each cell labeled with the hairstyle name.',
  'Keep the exact same face, age, skin texture, and clothing in all cells.',
  REALISM_GUARD,
  LAYOUT_GUARD,
].join('\n');

export const CHARACTER_LOCK_CARDS: Record<CharacterLockCardId, CharacterLockCard> = {
  'FACE-01': {
    id: 'FACE-01',
    title: 'FACE-01 · 脸部锁定',
    purpose: '只锁脸：正脸、左右 45°、左右侧脸、仰头、低头、微笑共 8 格。所有用途必做。',
    prompt: FACE_PROMPT,
  },
  'BODY-01': {
    id: 'BODY-01',
    title: 'BODY-01 · 全身锁定',
    purpose: '只锁身材比例：全身转圈 8 个角度，中性站姿、简单不透的参考服。带货 / 换装时做。',
    prompt: BODY_PROMPT,
  },
  'HAIR-01': {
    id: 'HAIR-01',
    title: 'HAIR-01 · 发型锁定',
    purpose: '只变发型：原发型 + 7 种发型，脸、表情、光线全不变。妆造测试时做。',
    prompt: HAIR_PROMPT,
  },
};

export function getCardsForTier(tierId: CharacterLockTierId): CharacterLockCard[] {
  return getCharacterLockTier(tierId).cardIds.map((cardId) => CHARACTER_LOCK_CARDS[cardId]);
}

export type CharacterLockChecklistItem = {
  id: string;
  title: string;
  detail: string;
};

/** 生成步骤：每张卡单独生成一次，一次要多张图容易合并或漏图。 */
export function buildCharacterLockSteps(
  tierId: CharacterLockTierId,
  routeId: CharacterLockRouteId,
): CharacterLockChecklistItem[] {
  const route = getCharacterLockRoute(routeId);
  const cards = getCardsForTier(tierId);
  const steps: CharacterLockChecklistItem[] = [
    {
      id: 'step-reference',
      title: '准备一张清晰参考照',
      detail:
        '从人像素材库选一张，或用自己的清晰正脸照。照片只上传到生图工具，OneFlow 不上传、不存储你的照片。只用虚构角色或本人 / 已明确授权的人物。',
    },
    {
      id: 'step-open-tool',
      title: `打开 ${route.label} 新建对话`,
      detail:
        routeId === 'nano'
          ? '在 Gemini 里上传参考照。OneFlow 只组装提示词和清单，不假装自己能直接生图。'
          : '在 ChatGPT 里上传参考照。OneFlow 只组装提示词和清单，不假装自己能直接生图。',
    },
  ];
  for (const card of cards) {
    steps.push({
      id: `step-generate-${card.id.toLowerCase()}`,
      title: `单独生成 ${card.id}`,
      detail: `复制 ${card.id} 提示词提交，一次只生成这一张卡。生成后下载最高分辨率原图，不要截图凑合。`,
    });
  }
  steps.push(
    {
      id: 'step-review',
      title: '按验收清单逐格检查',
      detail: '8 格逐格对：是不是同一个人、年龄有没有漂移、有没有磨皮。过不了就整卡重做，不修修补补。',
    },
    {
      id: 'step-crop',
      title: '裁出正脸 + 45° 两格',
      detail:
        '把 FACE-01 的正脸格和一张 45° 格裁出来单独存为参考图。整张 4×2 图不要直接喂给后续生成，每格太小、脸部细节会被稀释。',
    },
    {
      id: 'step-archive',
      title: '按命名规范归档',
      detail: '角色名-FACE-01-v1 这样命名，版本号递增、旧版不覆盖。锁定卡是后台锚点不是成片首帧，首帧仍按真实感标准另行生成。',
    },
  );
  return steps;
}

/** 验收清单：BODY 相关项只在档位包含 BODY-01 时出现。 */
export function buildCharacterLockAcceptance(
  tierId: CharacterLockTierId,
): CharacterLockChecklistItem[] {
  const items: CharacterLockChecklistItem[] = [
    {
      id: 'accept-same-person',
      title: '8 格是同一个人',
      detail: '眼距、鼻形、嘴形、发际线逐格对，没有哪一格换了脸。',
    },
    {
      id: 'accept-age',
      title: '年龄感没漂移',
      detail: '没有越做越年轻或显老，眼袋、胡茬、碎发这些真实痕迹还在。',
    },
    {
      id: 'accept-skin',
      title: '皮肤有毛孔质感',
      detail: '没有磨皮娃娃脸，没有放大眼睛、瘦脸。',
    },
    {
      id: 'accept-marks',
      title: '识别点位置一致',
      detail: '痣、疤等识别点在各格位置对得上，左右脸不对称保留。',
    },
  ];
  if (getCharacterLockTier(tierId).cardIds.includes('BODY-01')) {
    items.push({
      id: 'accept-body',
      title: 'BODY 身高比例一致',
      detail: '8 格身高比例一致，没有拉长腿、改体型，参考服不透、无 logo。',
    });
  }
  items.push({
    id: 'accept-labels',
    title: '标签齐全、能干净裁格',
    detail: '标签在格外留白、格子对齐、灰底统一，每格能单独裁出来用。',
  });
  return items;
}

export type CharacterLockPlanState = {
  characterName: string;
  tierId: CharacterLockTierId;
  routeId: CharacterLockRouteId;
  checkedStepIds: string[];
  checkedAcceptanceIds: string[];
};

export const EMPTY_CHARACTER_LOCK_PLAN: CharacterLockPlanState = {
  characterName: '',
  tierId: DEFAULT_CHARACTER_LOCK_TIER,
  routeId: DEFAULT_CHARACTER_LOCK_ROUTE,
  checkedStepIds: [],
  checkedAcceptanceIds: [],
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

/** 解析角色锁定本地计划；脏数据一律回退默认值（路由回退 Nano），绝不抛错。 */
export function parseCharacterLockPlan(raw: unknown): CharacterLockPlanState {
  const parsed = asRecord(raw);
  return {
    characterName: typeof parsed.characterName === 'string' ? parsed.characterName : '',
    tierId: CHARACTER_LOCK_TIERS.some((tier) => tier.id === parsed.tierId)
      ? (parsed.tierId as CharacterLockTierId)
      : DEFAULT_CHARACTER_LOCK_TIER,
    routeId: CHARACTER_LOCK_ROUTES.some((route) => route.id === parsed.routeId)
      ? (parsed.routeId as CharacterLockRouteId)
      : DEFAULT_CHARACTER_LOCK_ROUTE,
    checkedStepIds: asStringArray(parsed.checkedStepIds),
    checkedAcceptanceIds: asStringArray(parsed.checkedAcceptanceIds),
  };
}

function sanitizeCharacterName(characterName: string): string {
  const cleaned = characterName.trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '-');
  return cleaned || '角色';
}

/** 归档命名表：整卡 + 裁出的正脸 / 45° 参考图，版本号递增不覆盖旧版。 */
export function buildCharacterLockFileNames(
  characterName: string,
  tierId: CharacterLockTierId,
): string[] {
  const name = sanitizeCharacterName(characterName);
  const names = getCharacterLockTier(tierId).cardIds.map(
    (cardId) => `${name}-${cardId}-v1.png`,
  );
  names.push(`${name}-FACE-01-front-v1.png`, `${name}-FACE-01-45deg-v1.png`);
  return names;
}

/**
 * 把角色名交接给数字人工具：只改 characterName 一个字段，
 * 数字人已保存的台词、路线、积分、进度和未知字段全部原样保留。
 * 角色名为空时不覆盖，返回原数据。
 */
export function handoffCharacterToDigitalHuman(
  characterName: string,
  currentDigitalHumanRaw: unknown,
): Record<string, unknown> {
  const current = asRecord(currentDigitalHumanRaw);
  const name = characterName.trim();
  if (!name) {
    return current;
  }
  return { ...current, characterName: name };
}

/** localStorage 写入失败时的退化交接说明，可复制后手动填到数字人页。 */
export function buildDigitalHumanHandoffNote(state: CharacterLockPlanState): string {
  const name = state.characterName.trim() || '（未填角色名）';
  const tier = getCharacterLockTier(state.tierId);
  return [
    `角色锁定交接：角色名「${name}」，档位「${tier.label}」。`,
    '请在 OneFlow「数字人」页把角色名填为上面这个名字；定妆照用 FACE-01 裁出的正脸格作参考生成，闭嘴微笑、手不挡脸、真实皮肤。',
    '锁定卡只是后台锚点，不要直接当成片首帧。',
  ].join('\n');
}

export function buildCharacterPackMarkdown(state: CharacterLockPlanState): string {
  const name = state.characterName.trim();
  const tier = getCharacterLockTier(state.tierId);
  const route = getCharacterLockRoute(state.routeId);
  const cards = getCardsForTier(state.tierId);
  const steps = buildCharacterLockSteps(state.tierId, state.routeId);
  const acceptance = buildCharacterLockAcceptance(state.tierId);
  const fileNames = buildCharacterLockFileNames(state.characterName, state.tierId);

  const lines: string[] = [
    `# 角色锁定包${name ? ` · ${name}` : ''}`,
    '',
    `- 角色名：${name || '（未填）'}`,
    `- 用途档位：${tier.label}（${cards.map((card) => card.id).join(' + ')}）`,
    `- 生图路由：${route.label}（${route.url}）`,
    '- 路由依据：2026-12-14 同图实测 Nano Banana 3 为 49/60（2720×1530、可裁切），ChatGPT 为 46.5/60（身份与角度更准，作第二意见）。',
    '- 参考照：从人像素材库选图，或自己的清晰正脸照；只上传到生图工具，OneFlow 不上传不存储照片。',
    '- 合规：只用于虚构角色或本人 / 已明确授权人物，不做真人冒充。锁定卡是后台锚点不是成片首帧，首帧仍按真实感标准生成。',
    '',
    '## 生成步骤',
    '',
    ...steps.map(
      (step) =>
        `- [${state.checkedStepIds.includes(step.id) ? 'x' : ' '}] ${step.title}：${step.detail}`,
    ),
    '',
  ];

  for (const card of cards) {
    lines.push(`## ${card.title} 提示词`, '', card.purpose, '', '```text', card.prompt, '```', '');
  }

  lines.push(
    '## 验收清单（过不了就整卡重做）',
    '',
    ...acceptance.map(
      (item) =>
        `- [${state.checkedAcceptanceIds.includes(item.id) ? 'x' : ' '}] ${item.title}：${item.detail}`,
    ),
    '',
    '## 裁格与命名',
    '',
    '- 把 FACE-01 的正脸格和一张 45° 格裁出来单独当参考图；整张 4×2 图不要直接喂给后续生成，细节会被稀释。',
    '- 版本号递增，旧版不覆盖。',
    '',
    ...fileNames.map((fileName) => `- \`${fileName}\``),
    '',
    '## 交接数字人',
    '',
    buildDigitalHumanHandoffNote(state),
    '',
  );

  return lines.join('\n');
}
