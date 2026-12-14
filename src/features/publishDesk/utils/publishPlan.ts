// 发布台：纯逻辑（台词清洗 / 标题 / 标签 / AI 声明 / 发布包组装）。
// OneFlow 不接任何平台 API、不自动发布：这里只按本地规则把台词变成
// TikTok、抖音、小红书、YouTube Shorts 四份可复制的发布包，用户复制
// 去各平台粘贴发布。标题与标签是规则生成的候选，不是流量承诺；
// 发布时间只给通用建议，不编造「最佳时间」数据。

export type PublishPlatformId = 'tiktok' | 'douyin' | 'xiaohongshu' | 'youtube-shorts';

export type AiDeclaration = {
  /** 可直接粘进简介/文案的声明句。 */
  copyText: string;
  /** 在平台发布页还要手动做的标注操作提醒。 */
  reminder: string;
};

export type PublishPlatformMeta = {
  id: PublishPlatformId;
  label: string;
  /** 标题候选的长度上限（按平台习惯，不是平台硬上限的承诺）。 */
  titleMaxChars: number;
  /** 话题标签的目标个数（主题词 + 平台通用标签凑满）。 */
  hashtagTargetCount: number;
  /** 简介摘要的长度上限。 */
  descriptionMaxChars: number;
  genericTags: string[];
  aiDeclaration: AiDeclaration;
};

export const PUBLISH_PLATFORMS: PublishPlatformMeta[] = [
  {
    id: 'tiktok',
    label: 'TikTok',
    titleMaxChars: 55,
    hashtagTargetCount: 6,
    descriptionMaxChars: 140,
    genericTags: ['fyp', 'foryou', 'AIgenerated', 'AIVideo', 'ContentCreator', 'LearnOnTikTok'],
    aiDeclaration: {
      copyText: 'This video was created with AI assistance. #AIgenerated',
      reminder:
        '发布时在 TikTok 发布页打开「AI-generated content」标签开关（通常在展开的更多选项里，以发布页当前选项为准），不要只把声明写在简介里。',
    },
  },
  {
    id: 'douyin',
    label: '抖音',
    titleMaxChars: 30,
    hashtagTargetCount: 5,
    descriptionMaxChars: 110,
    genericTags: ['AI生成', '数字人', '短视频', '干货分享', '涨知识'],
    aiDeclaration: {
      copyText: '本视频由 AI 生成/辅助制作，人物与声音为 AI 合成，请注意辨别。',
      reminder:
        '发布时在抖音发布页开启「AI生成」标注/声明（通常在高级设置或内容声明里，以当前版本发布页为准），简介里的声明句也保留，不要为了好看删掉。',
    },
  },
  {
    id: 'xiaohongshu',
    label: '小红书',
    titleMaxChars: 20,
    hashtagTargetCount: 8,
    descriptionMaxChars: 320,
    genericTags: ['AI生成', '数字人', '干货分享', '短视频', '涨知识', 'AI工具', '创作者日常', '效率提升'],
    aiDeclaration: {
      copyText: '本笔记视频由 AI 生成/辅助制作，已按平台要求标识 AI 内容。',
      reminder:
        '发布时在小红书开启 AI 内容标识/声明选项（以发布页当前选项为准），标题和封面不要把 AI 人物包装成真人实拍。',
    },
  },
  {
    id: 'youtube-shorts',
    label: 'YouTube Shorts',
    titleMaxChars: 60,
    hashtagTargetCount: 4,
    descriptionMaxChars: 220,
    genericTags: ['Shorts', 'AIGenerated', 'AIVideo', 'ContentCreator'],
    aiDeclaration: {
      copyText:
        'This video contains AI-generated / altered content (synthetic presenter and voice).',
      reminder:
        '上传时在 YouTube 的 altered content（AI 生成/修改内容）披露问题里选「是 / Yes」（以上传页当前选项为准），简介里的声明句也保留。',
    },
  },
];

export function getPublishPlatform(platformId: PublishPlatformId): PublishPlatformMeta {
  return PUBLISH_PLATFORMS.find((item) => item.id === platformId) ?? PUBLISH_PLATFORMS[0];
}

export type PublishInput = {
  script: string;
  /** 主题词：逗号分隔的字符串，或已拆好的数组。 */
  topicWords?: string | string[];
};

export type PublishPack = {
  platformId: PublishPlatformId;
  platformLabel: string;
  titles: string[];
  description: string;
  hashtags: string[];
  hashtagText: string;
  aiDeclaration: AiDeclaration;
  checklist: string[];
  /** 整包纯文本：分节标注，可一键复制后逐段粘贴。 */
  copyText: string;
};

export type PublishPlan = {
  /** 清洗后的台词。 */
  script: string;
  topicWords: string[];
  firstSentence: string;
  hasScript: boolean;
  packs: PublishPack[];
};

export type ScriptSource = 'digital' | 'voice' | 'empty';

/** 台词来源优先级：数字人优先，其次配音，都没有就是空（等用户粘贴）。 */
export function selectInitialScript(
  digitalScript: string,
  voiceScript: string,
): { script: string; source: ScriptSource } {
  if (digitalScript.trim()) {
    return { script: digitalScript, source: 'digital' };
  }
  if (voiceScript.trim()) {
    return { script: voiceScript, source: 'voice' };
  }
  return { script: '', source: 'empty' };
}

/** 台词清洗：统一换行、去零宽字符、压多余空行与空格，保留段落。 */
export function cleanScript(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[\u200B\u200C\u200D\uFEFF]/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const SENTENCE_ENDERS = '。！？!?；;…';

function splitSentences(script: string): string[] {
  const cleaned = cleanScript(script);
  if (!cleaned) {
    return [];
  }
  // 先保护小数（如 3.5）里的点，避免被当成句号拆开。
  const protectedText = cleaned.replace(/(\d)\.(\d)/g, '$1\u0001$2');
  const pattern = new RegExp(`[^${SENTENCE_ENDERS}.\\n]+[${SENTENCE_ENDERS}.]?`, 'gu');
  return (protectedText.match(pattern) ?? [])
    .map((sentence) => sentence.replace(/\u0001/g, '.').trim())
    .filter(Boolean);
}

function stripEndingPunctuation(text: string): string {
  return text.replace(/[。！？!?；;….\s]+$/u, '').trim();
}

/** 台词首句（去掉句末标点）；空台词返回空字符串。 */
export function extractFirstSentence(script: string): string {
  const sentences = splitSentences(script);
  return sentences.length > 0 ? stripEndingPunctuation(sentences[0]) : '';
}

const GREETING_PATTERN =
  /^(大家好|姐妹们|朋友们|哈喽|哈啰|你好|hello|hi|hey)[，,、！!。.\s]*/iu;

/**
* 钩子句：首句如果只是打招呼/自我介绍，标题用它会很弱，
* 这时跳到下一句；只有一句时就用首句本身。
*/
export function extractHookSentence(script: string): string {
  const sentences = splitSentences(script).map(stripEndingPunctuation).filter(Boolean);
  if (sentences.length === 0) {
    return '';
  }
  const first = sentences[0];
  const rest = first.replace(GREETING_PATTERN, '').trim();
  const isGreetingOnly =
    rest.length === 0 ||
    (/^(我是|我叫|this is|i am|i'm)/iu.test(rest) && rest.length <= 24);
  if (isGreetingOnly && sentences.length > 1) {
    return sentences[1];
  }
  // 「大家好，我是 X。今天只讲一件事」这类首句带逗号的寒暄也剥掉前缀。
  if (rest !== first && rest.length >= 6 && !/^(我是|我叫)/u.test(rest)) {
    return rest;
  }
  return first;
}

/** 主题词解析：逗号/顿号/分号/换行分隔，去 #、去重、限量。 */
export function parseTopicWords(input: string | string[] | undefined): string[] {
  const rawParts = Array.isArray(input)
    ? input
    : (input ?? '').split(/[,，、;；\n|]+/u);
  const seen = new Set<string>();
  const topics: string[] = [];
  for (const part of rawParts) {
    const topic = part.replace(/^#+/u, '').replace(/\s+/g, ' ').trim().slice(0, 24);
    const key = topic.toLowerCase();
    if (!topic || seen.has(key)) {
      continue;
    }
    seen.add(key);
    topics.push(topic);
    if (topics.length >= 8) {
      break;
    }
  }
  return topics;
}

function charCount(text: string): number {
  return Array.from(text).length;
}

/** 按字数截断：优先在逗号/冒号处收尾，实在不行硬切加省略号。 */
export function truncateText(text: string, maxChars: number): string {
  const trimmed = text.trim();
  if (charCount(trimmed) <= maxChars) {
    return trimmed;
  }
  const chars = Array.from(trimmed);
  const hardCut = chars.slice(0, Math.max(1, maxChars - 1)).join('');
  const clauseCut = Math.max(
    hardCut.lastIndexOf('，'),
    hardCut.lastIndexOf(','),
    hardCut.lastIndexOf('：'),
    hardCut.lastIndexOf(':'),
    hardCut.lastIndexOf('、'),
    hardCut.lastIndexOf(' '),
  );
  if (clauseCut >= Math.floor(maxChars * 0.55)) {
    return stripEndingPunctuation(hardCut.slice(0, clauseCut));
  }
  return `${hardCut.trimEnd()}…`;
}

function isMostlyChinese(text: string): boolean {
  const cjk = (text.match(/[一-鿿]/gu) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return cjk >= latin;
}

const EMPTY_TITLES_ZH = [
  '先把台词填进来，标题会自动生成',
  '填好台词和主题词，这里出 3 个标题候选',
  '还没有台词，先去数字人或配音写一份',
];
const EMPTY_TITLES_EN = [
  'Add your script first — titles will be generated here',
  'Fill in the script and topics to get 3 title ideas',
  'No script yet — write one in Digital Human or Voice first',
];

/**
* 3 个钩子式标题候选：钩子句原样、加「别划走」式前缀、主题词收尾。
* 长度按平台习惯截断；空台词降级为占位提示，不编造内容。
*/
export function generateTitles(
  platformId: PublishPlatformId,
  input: PublishInput,
): string[] {
  const platform = getPublishPlatform(platformId);
  const hook = extractHookSentence(input.script);
  const topics = parseTopicWords(input.topicWords);
  const topic = topics[0] ?? '';
  const chinese = hook ? isMostlyChinese(hook) : true;

  let candidates: string[];
  if (!hook) {
    candidates = chinese || !topic ? EMPTY_TITLES_ZH : EMPTY_TITLES_EN;
    if (topic) {
      candidates = [
        `关于${topic}，先把台词填进来`,
        ...EMPTY_TITLES_ZH.slice(0, 2),
      ];
    }
  } else if (chinese) {
    const topicTitle = topic ? `${topic}，一次说清` : `${truncateText(hook, 14)}，一次说清`;
    switch (platformId) {
      case 'douyin':
        candidates = [hook, `别划走，${hook}`, topicTitle];
        break;
      case 'xiaohongshu':
        candidates = [
          hook,
          topic ? `${topic}｜一次说清` : `先看完再决定：${hook}`,
          `别划走，${hook}`,
        ];
        break;
      case 'youtube-shorts':
        candidates = [hook, topic ? `${topic}：一次说清` : topicTitle, `别划走，${hook}`];
        break;
      default:
        candidates = [hook, `别划走：${hook}`, topic ? `${topic}，看完再说` : topicTitle];
    }
  } else {
    const alreadyHooked = /^(stop scrolling|wait|watch)/iu.test(hook);
    const topicTitle = topic
      ? `What you need to know about ${topic}`
      : 'Watch till the end';
    candidates = [
      hook,
      alreadyHooked ? topicTitle : `Stop scrolling: ${hook}`,
      topic ? `${topic}: watch till the end` : 'The part nobody tells you',
    ];
  }

  const titles: string[] = [];
  for (const candidate of candidates) {
    const title = truncateText(stripEndingPunctuation(candidate), platform.titleMaxChars);
    if (title && !titles.includes(title)) {
      titles.push(title);
    }
  }
  // 极端短台词下候选可能撞车，补一条保底，保证永远 3 个。
  let guard = 0;
  while (titles.length < 3 && guard < 6) {
    const fallback = truncateText(
      chinese ? `第 ${titles.length + 1} 个标题候选，发布前再改` : `Title idea ${titles.length + 1} — edit before posting`,
      platform.titleMaxChars,
    );
    if (!titles.includes(fallback)) {
      titles.push(fallback);
    }
    guard += 1;
  }
  return titles.slice(0, 3);
}

/** 主题词转标签：去空格标点，英文多词拼成 CamelCase。 */
export function topicToHashtag(topic: string): string {
  const cleaned = topic.replace(/^#+/u, '').trim();
  if (!cleaned) {
    return '';
  }
  if (/^[A-Za-z0-9 ]+$/u.test(cleaned)) {
    const camel = cleaned
      .split(/\s+/u)
      .map((word) =>
        word === word.toUpperCase() && word.length <= 3
          ? word
          : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
      )
      .join('');
    return camel ? `#${camel}` : '';
  }
  const compact = cleaned.replace(/[\s\p{P}\p{S}]+/gu, '');
  return compact ? `#${compact}` : '';
}

/**
* 话题标签：主题词优先，平台通用标签补满到平台习惯个数。
* YouTube 保证带 #Shorts；去重不分大小写。
*/
export function generateHashtags(
  platformId: PublishPlatformId,
  input: PublishInput,
): string[] {
  const platform = getPublishPlatform(platformId);
  const topics = parseTopicWords(input.topicWords);
  const tags: string[] = [];
  const seen = new Set<string>();
  const push = (tag: string) => {
    const key = tag.toLowerCase();
    if (tag && !seen.has(key)) {
      seen.add(key);
      tags.push(tag);
    }
  };

  // 给通用标签至少留 2 个位置（YouTube 的 #Shorts + AI 标签靠它保证）。
  const topicBudget = Math.max(0, platform.hashtagTargetCount - 2);
  for (const topic of topics.slice(0, topicBudget)) {
    push(topicToHashtag(topic));
  }
  for (const generic of platform.genericTags) {
    if (tags.length >= platform.hashtagTargetCount) {
      break;
    }
    push(`#${generic}`);
  }
  return tags.slice(0, platform.hashtagTargetCount);
}

/** 简介：台词前两句摘要 + 一句互动收尾；不编造链接、价格和功效。 */
export function buildDescription(
  platformId: PublishPlatformId,
  input: PublishInput,
): string {
  const platform = getPublishPlatform(platformId);
  const sentences = splitSentences(input.script);
  if (sentences.length === 0) {
    return '（先填台词，这里会自动生成简介）';
  }
  const chinese = isMostlyChinese(sentences.join(''));
  const summary = truncateText(sentences.slice(0, 2).join(chinese ? '' : ' '), platform.descriptionMaxChars);
  const cta = chinese
    ? '看完告诉我，你最想先了解哪一点？'
    : 'Tell me in the comments which part you want next.';
  return `${summary}\n${cta}`;
}

export function getAiDeclaration(platformId: PublishPlatformId): AiDeclaration {
  return getPublishPlatform(platformId).aiDeclaration;
}

const TIMING_ADVICE =
  '发布时间：选你的受众通常在线的时段发，保持固定节奏；发完看账号后台的真实数据再调整，不要迷信所谓「最佳时间」。';

/** 发布检查清单：封面 / 字幕 / AI 声明 / 违禁词自查 / 发布时间。 */
export function buildChecklist(platformId: PublishPlatformId): string[] {
  const platform = getPublishPlatform(platformId);
  const coverByPlatform: Record<PublishPlatformId, string> = {
    tiktok: '封面/首帧：前 2 秒能看清主题，标题大字别被右侧按钮和底部文案挡住。',
    douyin: '封面：竖版 3:4 或 9:16，标题字够大、和标题候选对得上，不用夸张到与内容不符的封面。',
    xiaohongshu: '封面：小红书先看封面，标题字在信息流小图里也要读得清，人物和产品别被裁掉。',
    'youtube-shorts': '封面/首帧：Shorts 没有单独封面位，首帧就是门面，主题字放中间安全区。',
  };
  const bannedByPlatform: Record<PublishPlatformId, string> = {
    tiktok:
      '违禁词自查：别写保证效果、虚假价格和误导性链接话术；带货要按平台规则挂商品链接。',
    douyin:
      '违禁词自查：绝对化用语（最、第一、100%、保证）、医疗功效、站外导流（微信/二维码）都先删干净再发。',
    xiaohongshu:
      '违禁词自查：绝对化用语、医疗/美妆功效承诺、站外导流都先删；种草要真实，别把 AI 人物写成真人实测。',
    'youtube-shorts':
      '违禁词自查：别写保证收益、虚假功效和点击诱饵式标题；标题承诺的，视频里必须真的讲到。',
  };
  return [
    coverByPlatform[platformId],
    '字幕：全程有字幕、和口播对得上，字号在手机上读得清，不被平台底部文案挡住。',
    `AI 声明：${platform.aiDeclaration.reminder}`,
    bannedByPlatform[platformId],
    '声音与画面：只用本人或已明确授权的脸和声音；背景音乐确认有商用授权再发。',
    TIMING_ADVICE,
  ];
}

function buildPackCopyText(pack: Omit<PublishPack, 'copyText'>): string {
  return [
    ``,
    '',
    '标题候选（选一个）：',
    ...pack.titles.map((title, index) => `${index + 1}. ${title}`),
    '',
    '简介：',
    pack.description,
    '',
    '话题标签：',
    pack.hashtagText,
    '',
    'AI 生成声明（粘进简介，并按提醒在发布页标注）：',
    pack.aiDeclaration.copyText,
    `操作提醒：${pack.aiDeclaration.reminder}`,
    '',
    '发布检查清单：',
    ...pack.checklist.map((item) => `- [ ] ${item}`),
  ].join('\n');
}

export function buildPublishPack(
  platformId: PublishPlatformId,
  input: PublishInput,
): PublishPack {
  const platform = getPublishPlatform(platformId);
  const hashtags = generateHashtags(platformId, input);
  const packWithoutCopy: Omit<PublishPack, 'copyText'> = {
    platformId,
    platformLabel: platform.label,
    titles: generateTitles(platformId, input),
    description: buildDescription(platformId, input),
    hashtags,
    hashtagText: hashtags.join(' '),
    aiDeclaration: getAiDeclaration(platformId),
    checklist: buildChecklist(platformId),
  };
  return { ...packWithoutCopy, copyText: buildPackCopyText(packWithoutCopy) };
}

/** 四平台发布包一次生成（顺序：TikTok、抖音、小红书、YouTube Shorts）。 */
export function buildPublishPlan(input: PublishInput): PublishPlan {
  const script = cleanScript(input.script);
  const topicWords = parseTopicWords(input.topicWords);
  const normalizedInput: PublishInput = { script, topicWords };
  return {
    script,
    topicWords,
    firstSentence: extractFirstSentence(script),
    hasScript: script.length > 0,
    packs: PUBLISH_PLATFORMS.map((platform) => buildPublishPack(platform.id, normalizedInput)),
  };
}

/** 整包 Markdown：四平台全收录，导出.md 和 ZIP 里的发布包.md 用它。 */
export function buildPublishPackMarkdown(plan: PublishPlan): string {
  const parts: string[] = [
    '# OneFlow 发布包',
    '',
    '> OneFlow 不接平台 API、不自动发布。复制下面对应平台的内容，去平台粘贴发布；' +
    'AI 声明除了粘进简介，还要按每节的操作提醒在发布页手动标注。' +
    '标题与标签是本地规则生成的候选，发布前请按你的账号风格再改一遍。',
    '',
    `- 主题词：${plan.topicWords.length > 0 ? plan.topicWords.join('、') : '（未填）'}`,
    `- 台词首句：${plan.firstSentence || '（未填台词）'}`,
    '',
    '## 台词全文',
    '',
    plan.script || '（未填）',
  ];

  for (const pack of plan.packs) {
    parts.push(
      '',
      `## ${pack.platformLabel}`,
      '',
      '### 标题候选（选一个）',
      '',
      ...pack.titles.map((title, index) => `${index + 1}. ${title}`),
      '',
      '### 简介',
      '',
      pack.description,
      '',
      '### 话题标签',
      '',
      pack.hashtagText,
      '',
      '### AI 生成声明',
      '',
      pack.aiDeclaration.copyText,
      '',
      `操作提醒：${pack.aiDeclaration.reminder}`,
      '',
      '### 发布检查清单',
      '',
      ...pack.checklist.map((item) => `- [ ] ${item}`),
    );
  }
  parts.push('');
  return parts.join('\n');
}

export type ProductionZipEntry = {
  name: string;
  content: string;
};

/**
* 制作包 ZIP 的文件清单（纯逻辑，真正的压缩在界面层 dynamic import fflate）。
* 字幕.srt 只在有配音台词（srt 非空）时才打包。
*/
export function buildProductionZipEntries(input: {
  publishMarkdown: string;
  srt?: string;
  digitalHumanMarkdown: string;
  script: string;
}): ProductionZipEntry[] {
  const entries: ProductionZipEntry[] = [
    { name: '发布包.md', content: input.publishMarkdown },
  ];
  if (input.srt && input.srt.trim()) {
    entries.push({ name: '字幕.srt', content: input.srt });
  }
  entries.push(
    { name: '数字人制作包.md', content: input.digitalHumanMarkdown },
    { name: '台词.txt', content: `${cleanScript(input.script)}\n` },
  );
  return entries;
}
