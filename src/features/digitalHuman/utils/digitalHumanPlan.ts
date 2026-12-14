// 数字人流水线：纯逻辑（拆台词 / 算积分 / 生成提示词与指令包）。
// 方法来源：Leaf @leaf_sanren 公开帖子的零边际成本数字人路线，OneFlow 只做
// 拆台词、算积分、生成指令包，不调用任何外部 API，也不直接出片。
// 前提是用户有 Google 账号可用 Flow / Colab：免费档每天 50 积分够小测，
// Pro 是在每日 50 之外每月再加 1,000 积分，适合稳定周更。不是无条件真免费。

export type DigitalHumanRoute = 'zh-clone' | 'en-avatar' | 'visual-only';
export type DigitalHumanPlanTierId = 'free-50' | 'pro-1000' | 'ultra-10000' | 'ultra-25000';

export const SEGMENT_SECONDS = 8;
/** 中文口播约 4 字/秒，8 秒一段控制在约 34 字内，超了容易抢话吞字。 */
export const ZH_MAX_CHARS_PER_SEGMENT = 34;
/** 英文口播约 2.5 词/秒，8 秒一段约 20 词。 */
export const EN_MAX_WORDS_PER_SEGMENT = 20;

export type DigitalHumanRouteMeta = {
  id: DigitalHumanRoute;
  label: string;
  description: string;
  /** 每段 Flow 积分：中文 720P 约 24；英文 360P 约 8 再免费超分 720P；只要画面按 720P 约 24。 */
  flowCreditsPerSegment: number;
  /** 每段 Colab 单元：只有中文克隆声路线要跑 IndexTTS + LatentSync，约 2 单元/段。 */
  colabUnitsPerSegment: number;
  flowSpec: string;
};

export const DIGITAL_HUMAN_ROUTES: DigitalHumanRouteMeta[] = [
  {
    id: 'zh-clone',
    label: '中文克隆声',
    description: 'Flow 出画面（720P），Colab 用本人 10 秒原声克隆声音再对口型。中文成片走这条。',
    flowCreditsPerSegment: 24,
    colabUnitsPerSegment: 2,
    flowSpec: '9:16 · 720P · 8 秒/段',
  },
  {
    id: 'en-avatar',
    label: '英文虚拟形象',
    description: 'Flow 官方虚拟形象直接出声，360P 生成再免费超分 720P。官方只支持英文，说中文声音就不是本人。',
    flowCreditsPerSegment: 8,
    colabUnitsPerSegment: 0,
    flowSpec: '9:16 · 360P 生成 → 免费超分 720P · 8 秒/段',
  },
  {
    id: 'visual-only',
    label: '只要画面',
    description: '只生成人物画面段落，不处理声音。适合后期自己配音、配乐或做无声素材。',
    flowCreditsPerSegment: 24,
    colabUnitsPerSegment: 0,
    flowSpec: '9:16 · 720P · 8 秒/段',
  },
];

export type DigitalHumanPlanTier = {
  id: DigitalHumanPlanTierId;
  label: string;
  /** 一个周期内可用的积分池：免费档按天，订阅档按月（另含每日 50 的口径见 label 说明）。 */
  creditsPool: number;
  periodLabel: '今日' | '本月';
};

export const DIGITAL_HUMAN_PLAN_TIERS: DigitalHumanPlanTier[] = [
  // 所有 Google 账号每天 50 积分、不累积；高峰时段无订阅可能暂停生成。
  // 中文段 24 积分/段，免费档一天够测 2 段。
  { id: 'free-50', label: '免费档 · 50 积分/天', creditsPool: 50, periodLabel: '今日' },
  // Pro 是在每日 50 之外每月再加 1,000 积分；这里按月池 1,000 计算，每日 50 另算余量。
  { id: 'pro-1000', label: 'Google AI Pro · 每月另加 1,000 积分', creditsPool: 1000, periodLabel: '本月' },
  { id: 'ultra-10000', label: 'Google AI Ultra · 10,000 积分/月', creditsPool: 10000, periodLabel: '本月' },
  { id: 'ultra-25000', label: 'Google AI Ultra · 25,000 积分/月', creditsPool: 25000, periodLabel: '本月' },
];

export function getRouteMeta(route: DigitalHumanRoute): DigitalHumanRouteMeta {
  return DIGITAL_HUMAN_ROUTES.find((item) => item.id === route) ?? DIGITAL_HUMAN_ROUTES[0];
}

export function getPlanTier(tierId: DigitalHumanPlanTierId): DigitalHumanPlanTier {
  return DIGITAL_HUMAN_PLAN_TIERS.find((item) => item.id === tierId) ?? DIGITAL_HUMAN_PLAN_TIERS[0];
}

function countChineseChars(text: string): number {
  return Array.from(text.replace(/\s+/g, '')).length;
}

function countEnglishWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** 把一整句按次级标点切开，仍超长就硬切，保证每块都不超上限。 */
function splitLongChineseSentence(sentence: string, maxChars: number): string[] {
  if (countChineseChars(sentence) <= maxChars) {
    return [sentence];
  }
  const clauses = sentence.split(/(?<=[，,、：:])/u).filter((part) => part.trim());
  const chunks: string[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer.trim()) {
      chunks.push(buffer.trim());
    }
    buffer = '';
  };
  for (const clause of clauses) {
    if (countChineseChars(clause) > maxChars) {
      flush();
      const chars = Array.from(clause.replace(/\s+/g, ''));
      for (let index = 0; index < chars.length; index += maxChars) {
        chunks.push(chars.slice(index, index + maxChars).join(''));
      }
    } else if (countChineseChars(buffer) + countChineseChars(clause) <= maxChars) {
      buffer += clause;
    } else {
      flush();
      buffer = clause;
    }
  }
  flush();
  return chunks;
}

/** 中文台词拆段：先按句末标点分句，贪心拼到约 34 字一段。 */
export function splitChineseScript(text: string, maxChars = ZH_MAX_CHARS_PER_SEGMENT): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return [];
  }
  const sentences = normalized
    .split(/(?<=[。！？!?；;…])|\n+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .flatMap((sentence) => splitLongChineseSentence(sentence, maxChars));

  const segments: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
    } else if (countChineseChars(current) + countChineseChars(sentence) <= maxChars) {
      current += sentence;
    } else {
      segments.push(current);
      current = sentence;
    }
  }
  if (current) {
    segments.push(current);
  }
  return segments;
}

function splitLongEnglishSentence(sentence: string, maxWords: number): string[] {
  if (countEnglishWords(sentence) <= maxWords) {
    return [sentence];
  }
  const clauses = sentence.split(/(?<=[,;:])/u).map((part) => part.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer.trim()) {
      chunks.push(buffer.trim());
    }
    buffer = '';
  };
  for (const clause of clauses) {
    if (countEnglishWords(clause) > maxWords) {
      flush();
      const words = clause.split(/\s+/).filter(Boolean);
      for (let index = 0; index < words.length; index += maxWords) {
        chunks.push(words.slice(index, index + maxWords).join(' '));
      }
    } else if (countEnglishWords(buffer) + countEnglishWords(clause) <= maxWords) {
      buffer = buffer ? `${buffer} ${clause}` : clause;
    } else {
      flush();
      buffer = clause;
    }
  }
  flush();
  return chunks;
}

/** 英文台词拆段：先按句末标点分句，贪心拼到约 20 词一段。 */
export function splitEnglishScript(text: string, maxWords = EN_MAX_WORDS_PER_SEGMENT): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return [];
  }
  const sentences = normalized
    .split(/(?<=[.!?;])|\n+/u)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
    .flatMap((sentence) => splitLongEnglishSentence(sentence, maxWords));

  const segments: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (!current) {
      current = sentence;
    } else if (countEnglishWords(current) + countEnglishWords(sentence) <= maxWords) {
      current = `${current} ${sentence}`;
    } else {
      segments.push(current);
      current = sentence;
    }
  }
  if (current) {
    segments.push(current);
  }
  return segments;
}

/** 按路线拆台词；「只要画面」按文本里中文占比自动选拆法。 */
export function splitScript(text: string, route: DigitalHumanRoute): string[] {
  if (route === 'en-avatar') {
    return splitEnglishScript(text);
  }
  if (route === 'zh-clone') {
    return splitChineseScript(text);
  }
  const cjkCount = (text.match(/[一-鿿]/gu) ?? []).length;
  const latinCount = (text.match(/[A-Za-z]/g) ?? []).length;
  return cjkCount >= latinCount ? splitChineseScript(text) : splitEnglishScript(text);
}

export function measureSegment(text: string, route: DigitalHumanRoute): { value: number; unit: string } {
  const cjkCount = (text.match(/[一-鿿]/gu) ?? []).length;
  if (route === 'en-avatar' || (route === 'visual-only' && cjkCount === 0)) {
    return { value: countEnglishWords(text), unit: '词' };
  }
  return { value: countChineseChars(text), unit: '字' };
}

export type DigitalHumanEstimate = {
  segmentCount: number;
  durationSeconds: number;
  flowCredits: number;
  colabUnits: number;
  creditsPool: number;
  periodLabel: '今日' | '本月';
  usedCredits: number;
  remainingCredits: number;
  creditsAfter: number;
  enough: boolean;
  shortfall: number;
  /** 按剩余积分最多还能做几段（同路线）。 */
  maxSegmentsAffordable: number;
};

export function estimatePlan(input: {
  segmentCount: number;
  route: DigitalHumanRoute;
  tierId: DigitalHumanPlanTierId;
  usedCredits: number;
}): DigitalHumanEstimate {
  const routeMeta = getRouteMeta(input.route);
  const tier = getPlanTier(input.tierId);
  const segmentCount = Math.max(0, Math.floor(input.segmentCount) || 0);
  const usedCredits = Math.min(
    tier.creditsPool,
    Math.max(0, Math.floor(input.usedCredits) || 0),
  );
  const flowCredits = segmentCount * routeMeta.flowCreditsPerSegment;
  const remainingCredits = tier.creditsPool - usedCredits;
  return {
    segmentCount,
    durationSeconds: segmentCount * SEGMENT_SECONDS,
    flowCredits,
    colabUnits: segmentCount * routeMeta.colabUnitsPerSegment,
    creditsPool: tier.creditsPool,
    periodLabel: tier.periodLabel,
    usedCredits,
    remainingCredits,
    creditsAfter: remainingCredits - flowCredits,
    enough: flowCredits <= remainingCredits,
    shortfall: Math.max(0, flowCredits - remainingCredits),
    maxSegmentsAffordable:
      routeMeta.flowCreditsPerSegment > 0
        ? Math.floor(remainingCredits / routeMeta.flowCreditsPerSegment)
        : 0,
  };
}

export type DigitalHumanBrief = {
  characterName: string;
  scene: string;
};

function sceneOrDefault(scene: string): string {
  return scene.trim() || 'a clean, softly lit indoor studio background, casual everyday outfit';
}

/** 定妆照提示词：首帧决定整条视频的脸，闭嘴微笑、手不挡脸、真实皮肤。 */
export function buildPortraitPrompt(brief: DigitalHumanBrief): string {
  const name = brief.characterName.trim();
  const subject = name
    ? `the person from the reference photo (${name}), keep the exact same face, hairstyle and identity`
    : 'the person from the reference photo, keep the exact same face, hairstyle and identity';
  return [
    `Photorealistic vertical portrait of ${subject}, front-facing, eye-level camera, head and shoulders, looking directly into the lens.`,
    'Gentle closed-mouth smile, lips naturally closed, relaxed natural expression.',
    'Hands completely out of frame, nothing covering the face, no props near the face.',
    'Realistic skin texture with visible pores and natural imperfections, no beauty filter, no airbrushed plastic skin.',
    `Scene and outfit: ${sceneOrDefault(brief.scene)}. Keep this exact outfit and background consistent for every later segment.`,
    'Soft natural window light, shallow depth of field, shot on a real camera, 9:16 vertical composition.',
    'No text, no subtitles, no watermark, no logo.',
  ].join('\n');
}

/** 逐段 Flow 表演提示词：表演指导用英文写，台词原样、只说一遍、无字幕。 */
export function buildFlowSegmentPrompt(input: {
  route: DigitalHumanRoute;
  brief: DigitalHumanBrief;
  segmentText: string;
  index: number;
  total: number;
}): string {
  const name = input.brief.characterName.trim() || 'the same person';
  const scene = sceneOrDefault(input.brief.scene);
  const line = input.segmentText.trim();
  const header = `Segment ${input.index + 1} of ${input.total}. Use the approved portrait as the first frame. ${name}, same face, same outfit, same background as the portrait: ${scene}. Vertical 9:16, locked-off camera at eye level, head and shoulders, natural micro head movements and blinking, photorealistic skin texture. No subtitles, no on-screen text, no watermark.`;

  if (input.route === 'visual-only') {
    return [
      header,
      'Silent visual segment: mouth gently closed with a soft smile, calm confident presence, subtle breathing and slight head movement, hands out of frame.',
      line ? `Mood / action note (do not speak it): ${line}` : '',
      'Hold the final frame still for the last half second so segments cut cleanly.',
    ]
      .filter(Boolean)
      .join('\n');
  }

  if (input.route === 'en-avatar') {
    return [
      header,
      'Generate at 360p, then upscale to 720p. Speak in a natural, conversational English voice, warm and clear, at a steady pace.',
      `Say exactly this line once, word for word, and nothing else: "${line}"`,
      'Finish the line before the clip ends and close the mouth with a gentle smile for the last half second.',
    ].join('\n');
  }

  return [
    header,
    'Generate at 720p. Speak to camera in Mandarin Chinese, natural conversational delivery, steady pace, clear lip movement matching every syllable.',
    `Say exactly this Chinese line once, word for word, and nothing else: 「${line}」`,
    'Do not add, repeat or translate any words. Finish the line before the clip ends and close the mouth with a gentle smile for the last half second.',
  ].join('\n');
}

/** 中文路线的 Colab Agent 指令：IndexTTS 克隆声 + LatentSync 对口型，带预算与验收。 */
export function buildColabAgentInstruction(input: {
  brief: DigitalHumanBrief;
  segments: string[];
  colabUnits: number;
}): string {
  const name = input.brief.characterName.trim() || '本人';
  const lines = input.segments
    .map((segment, index) => `  第 ${index + 1} 段：「${segment}」`)
    .join('\n');
  return [
    `任务：把 ${input.segments.length} 段 Flow 画面视频换成 ${name} 的克隆声音并重新对口型。只处理我上传的文件，不要联网找素材。`,
    '',
    '输入（我会上传到 Colab）：',
    `- ${input.segments.length} 段 Flow 生成的 9:16 720P 视频（每段约 8 秒，顺序已编号）`,
    `- 一段 ${name} 本人约 10 秒的干净原声录音（无背景音乐、无回声）`,
    '',
    '台词（与画面里说的完全相同，逐段对应，一字不改）：',
    lines || '  （还没有台词）',
    '',
    '执行步骤：',
    '1. 先报预算再开跑：预计消耗约 ' + `${input.colabUnits} 个 Colab 单元（约 2 单元/段）。` +
      '如果预计超过这个数，先停下来告诉我，不要自己加预算。',
    '2. 申请 GPU：优先 A100，没有就换 G4 重试；只下载 IndexTTS 和 LatentSync 必需的模型与依赖，不要下无关的大文件。',
    '3. IndexTTS：用 10 秒原声克隆声音，逐段念上面完全相同的台词，语速自然，每段单独导出一条克隆音轨。',
    '4. LatentSync：先把每段画面视频转成 25 帧，再按对应克隆音轨重画嘴型；最终成片直接用原始克隆音轨封装，不要二次压缩、不要转码降质。',
    '5. 逐段验收：人脸不变形、嘴型跟得上每个字、声音是本人音色、没有多字少字。任何一段不过关，单独重跑那一段并说明原因，不要整批重来。',
    '6. 产物拉回：把验收通过的成片按原编号打包下载回本地，并列出每段文件名与时长让我核对。',
    '7. 关机确认：全部完成后主动断开并删除 Colab 运行时，确认不再消耗单元，再向我汇报总消耗。',
    '',
    '边界：只用本人或已明确授权的脸和声音；成片发布时标注 AI 生成。',
  ].join('\n');
}

export type DigitalHumanChecklistStep = {
  id: string;
  title: string;
  detail: string;
};

export function buildChecklist(route: DigitalHumanRoute): DigitalHumanChecklistStep[] {
  const steps: DigitalHumanChecklistStep[] = [
    {
      id: 'portrait',
      title: '做定妆照并验收',
      detail: '在 Flow / Nano Banana 用定妆照提示词生成：闭嘴微笑、手不挡脸、真实皮肤。首帧决定整条视频的脸，不满意就重抽，别将就。',
    },
  ];
  if (route === 'en-avatar') {
    steps.push(
      {
        id: 'flow-segments',
        title: '逐段生成画面+声音',
        detail: 'Flow 虚拟形象 + 参考定妆照，逐段粘贴表演提示词，360P 8 秒/段（约 8 积分），生成后再免费超分到 720P。',
      },
      {
        id: 'review-segments',
        title: '逐段验收',
        detail: '脸没变、台词一字不差、只说一遍、没有字幕。翻车的段单独重抽，积分花在刀刃上。',
      },
    );
  } else if (route === 'visual-only') {
    steps.push(
      {
        id: 'flow-segments',
        title: '逐段生成画面',
        detail: '以定妆照为首帧，逐段粘贴表演提示词，9:16 720P 8 秒/段（约 24 积分）。',
      },
      {
        id: 'review-segments',
        title: '逐段验收',
        detail: '脸没变、服装背景一致、嘴保持闭合微笑、没有字幕和水印。',
      },
    );
  } else {
    steps.push(
      {
        id: 'flow-segments',
        title: '逐段生成画面',
        detail: '以定妆照为首帧，逐段粘贴表演提示词，9:16 720P 8 秒/段（约 24 积分）；表演指导是英文，中文台词原样只说一遍、无字幕。',
      },
      {
        id: 'voice-sample',
        title: '准备 10 秒原声',
        detail: '安静环境录本人约 10 秒干净原声，无背景音乐、无回声，这是克隆音色的上限。',
      },
      {
        id: 'colab',
        title: 'Colab 换声对口型',
        detail: '把画面段 + 原声 + Colab Agent 指令交给 Colab：IndexTTS 克隆声念相同台词，LatentSync 转 25 帧重画嘴型，用原始克隆音轨封装。',
      },
      {
        id: 'review-segments',
        title: '逐段验收并确认关机',
        detail: '人脸不变形、口型跟字、声音是本人；确认 Colab 已断开删除运行时，不再烧单元。',
      },
    );
  }
  steps.push(
    {
      id: 'assemble',
      title: '拼接成片',
      detail: '按编号顺序拼接各段，检查段与段之间的脸、服装、背景和音量是否一致。',
    },
    {
      id: 'publish',
      title: '发布并标注 AI 生成',
      detail: '只用本人或已明确授权的脸和声音；发布时按平台要求标注 AI 生成内容。',
    },
  );
  return steps;
}

export function formatDuration(totalSeconds: number): string {
  if (totalSeconds < 60) {
    return `${totalSeconds} 秒`;
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds === 0 ? `${minutes} 分钟` : `${minutes} 分 ${seconds} 秒`;
}

/** 一键导出的完整制作包（Markdown）。 */
export function buildProductionPackMarkdown(input: {
  brief: DigitalHumanBrief;
  route: DigitalHumanRoute;
  tierId: DigitalHumanPlanTierId;
  usedCredits: number;
  script: string;
  segments: string[];
  checkedStepIds: string[];
}): string {
  const routeMeta = getRouteMeta(input.route);
  const tier = getPlanTier(input.tierId);
  const estimate = estimatePlan({
    segmentCount: input.segments.length,
    route: input.route,
    tierId: input.tierId,
    usedCredits: input.usedCredits,
  });
  const checklist = buildChecklist(input.route);
  const checked = new Set(input.checkedStepIds);

  const parts: string[] = [
    `# 数字人制作包${input.brief.characterName.trim() ? ` · ${input.brief.characterName.trim()}` : ''}`,
    '',
    `- 路线：${routeMeta.label}（${routeMeta.flowSpec}）`,
    `- 场景/服装：${input.brief.scene.trim() || '（未填，用默认棚拍背景）'}`,
    `- 套餐：${tier.label}，${estimate.periodLabel}已用 ${estimate.usedCredits} 积分，剩余 ${estimate.remainingCredits} 积分`,
    `- 预计：${estimate.segmentCount} 段 · 约 ${formatDuration(estimate.durationSeconds)} · Flow 约 ${estimate.flowCredits} 积分` +
      (estimate.colabUnits > 0 ? ` · Colab 约 ${estimate.colabUnits} 单元` : '') +
      ` · ${estimate.enough ? `积分够用，做完还剩 ${estimate.creditsAfter}` : `积分不够，还差 ${estimate.shortfall}（剩余最多做 ${estimate.maxSegmentsAffordable} 段）`}`,
    '',
    '> 诚实边界：需要 Google 账号使用 Flow / Colab。免费档每天 50 积分、不累积（高峰时段无订阅可能暂停生成），' +
      '中文段约 24 积分/段，一天够测 2 段；Pro 约 $20/月，是在每日 50 之外每月再加 1,000 积分，适合稳定周更。' +
      'OneFlow 只负责拆台词、算积分、生成指令包，不直接出片。只用本人或已明确授权的脸和声音，成片发布标注 AI 生成。',
    '',
    '## 台词全文',
    '',
    input.script.trim() || '（未填）',
    '',
    '## 定妆照提示词（Flow / Nano Banana）',
    '',
    '```text',
    buildPortraitPrompt(input.brief),
    '```',
    '',
    '## 逐段 Flow 表演提示词',
  ];

  input.segments.forEach((segment, index) => {
    const measure = measureSegment(segment, input.route);
    parts.push(
      '',
      `### 第 ${index + 1} 段（${measure.value} ${measure.unit} · 约 ${SEGMENT_SECONDS} 秒）`,
      '',
      `台词：${segment}`,
      '',
      '```text',
      buildFlowSegmentPrompt({
        route: input.route,
        brief: input.brief,
        segmentText: segment,
        index,
        total: input.segments.length,
      }),
      '```',
    );
  });

  if (input.route === 'zh-clone') {
    parts.push(
      '',
      '## Colab Agent 指令（IndexTTS 克隆声 + LatentSync 对口型）',
      '',
      '```text',
      buildColabAgentInstruction({
        brief: input.brief,
        segments: input.segments,
        colabUnits: estimate.colabUnits,
      }),
      '```',
    );
  }

  parts.push('', '## 步骤清单', '');
  checklist.forEach((step) => {
    parts.push(`- [${checked.has(step.id) ? 'x' : ' '}] **${step.title}**：${step.detail}`);
  });
  parts.push('');
  return parts.join('\n');
}
