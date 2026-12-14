// 配音工作台：纯逻辑（拆句 / 估时长 / 出字幕 / 生成任务包）。
// OneFlow 只负责拆句、算时长、出 SRT 字幕和 voice_job 任务包；
// 声音在本机 VoiceStudio（OpenAI 兼容接口 127.0.0.1:3900）生成，
// OneFlow 不调用任何外部 API，也不保存任何 API Key。
// 授权坑：VoiceStudio 默认 OmniVoice 权重 CC-BY-NC 非商用、App 本体 AGPL，
// 默认引擎只能内部测试；商用发布前必须换已确认授权的引擎。

export type VoiceLanguage = 'zh' | 'en' | 'ar';
export type VoiceProviderId = 'voicestudio-local' | 'cloud-openai-compat';
export type VoiceResponseFormat = 'mp3' | 'wav';

/** 中文口播约 4 字/秒（与数字人流水线口径一致）。 */
export const ZH_CHARS_PER_SECOND = 4;
/** 英文口播约 2.6 词/秒（带货快节奏略快于日常朗读）。 */
export const EN_WORDS_PER_SECOND = 2.6;
/** 阿拉伯语口播约 2.2 词/秒（词形较长，按偏慢估算留余量）。 */
export const AR_WORDS_PER_SECOND = 2.2;
/** 每句最短时长，避免短句字幕一闪而过。 */
export const MIN_SEGMENT_SECONDS = 0.8;

export type VoiceProvider = {
  id: VoiceProviderId;
  label: string;
  baseUrl: string;
  description: string;
  needsApiKey: boolean;
};

export const VOICE_PROVIDERS: VoiceProvider[] = [
  {
    id: 'voicestudio-local',
    label: '本地 VoiceStudio',
    baseUrl: 'http://127.0.0.1:3900/v1',
    description: '声音在自己电脑上生成，不按字收费；需要先在本机装好并打开 VoiceStudio。',
    needsApiKey: false,
  },
  {
    id: 'cloud-openai-compat',
    label: '云端 OpenAI 兼容接口',
    baseUrl: 'https://api.openai.com/v1',
    description: '对外商用时换云端引擎，调用方式不变。API Key 只在你自己终端的环境变量里，OneFlow 不保存。',
    needsApiKey: true,
  },
];

export function getVoiceProvider(providerId: VoiceProviderId): VoiceProvider {
  return VOICE_PROVIDERS.find((item) => item.id === providerId) ?? VOICE_PROVIDERS[0];
}

export type VoicePreset = {
  id: string;
  label: string;
  language: VoiceLanguage;
  languageLabel: string;
  defaultSpeed: number;
  /** 声音设计描述（中文，给人看）。 */
  designZh: string;
  /** 声音设计描述（英文，粘进 VoiceStudio 的声音设计里用）。 */
  designEn: string;
  useCase: string;
};

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'zh-sales-female',
    label: '中文带货女声',
    language: 'zh',
    languageLabel: '中文',
    defaultSpeed: 1.05,
    designZh: '25 岁女生，普通话带一点南方口音，语速偏快，情绪兴奋亲切，像跟闺蜜安利好物。',
    designEn:
      'A 25-year-old Chinese woman, Mandarin with a slight southern accent, fast-paced, excited and friendly, like recommending a favorite product to a close friend.',
    useCase: '矩阵带货口播、种草安利',
  },
  {
    id: 'en-tiktok-sales',
    label: '英文 TikTok 带货',
    language: 'en',
    languageLabel: 'English',
    defaultSpeed: 1.05,
    designZh: '28 岁美国女生，活力亲切，语速偏快，带货主播的感染力。',
    designEn:
      'A 28-year-old American woman, energetic and friendly, fast-paced sales voice with strong hook delivery for TikTok product videos.',
    useCase: '海外 TikTok 带货、产品演示',
  },
  {
    id: 'ar-friendly-female',
    label: '阿拉伯语亲切女声',
    language: 'ar',
    languageLabel: 'العربية',
    defaultSpeed: 1,
    designZh: '年轻女性，阿拉伯语发音清晰，语气亲切有活力，停顿自然。',
    designEn:
      'A young woman speaking clear Arabic, warm and lively tone, natural pauses, friendly sales delivery for Gulf audiences.',
    useCase: '沙特/海湾市场带货、建站服务演示',
  },
  {
    id: 'zh-calm-male',
    label: '中文沉稳男声',
    language: 'zh',
    languageLabel: '中文',
    defaultSpeed: 0.95,
    designZh: '35 岁男声，普通话标准，沉稳可信，语速适中偏慢，适合讲产品和品牌故事。',
    designEn:
      'A 35-year-old Chinese man, standard Mandarin, calm and trustworthy, measured pace, suitable for product explainers and brand storytelling.',
    useCase: '产品讲解、品牌故事、创始人 IP',
  },
];

export function getVoicePreset(presetId: string): VoicePreset {
  return VOICE_PRESETS.find((item) => item.id === presetId) ?? VOICE_PRESETS[0];
}

function countUnits(text: string, language: VoiceLanguage): number {
  if (language === 'zh') {
    return Array.from(text.replace(/\s+/g, '')).length;
  }
  return text.trim().split(/\s+/u).filter(Boolean).length;
}

function ratePerSecond(language: VoiceLanguage): number {
  if (language === 'zh') return ZH_CHARS_PER_SECOND;
  if (language === 'ar') return AR_WORDS_PER_SECOND;
  return EN_WORDS_PER_SECOND;
}

/** 估算一句话的口播时长（秒），语速 speed 为倍率（1 = 正常）。 */
export function estimateSegmentSeconds(text: string, language: VoiceLanguage, speed = 1): number {
  const units = countUnits(text, language);
  if (units === 0) return 0;
  const safeSpeed = Math.min(2, Math.max(0.5, speed || 1));
  return Math.max(MIN_SEGMENT_SECONDS, units / ratePerSecond(language) / safeSpeed);
}

const SENTENCE_ENDERS = '。！？!?；;…؟';
const CLAUSE_SPLITTERS: Record<VoiceLanguage, RegExp> = {
  zh: /(?<=[，,、：:])/u,
  en: /(?<=[,;:])/u,
  ar: /(?<=[،؛:])/u,
};
const MAX_UNITS_PER_SEGMENT: Record<VoiceLanguage, number> = {
  zh: 36,
  en: 22,
  ar: 18,
};

/** 长句按次级标点切开，仍超长就按字/词硬切，保证字幕一行读得完。 */
function splitLongSentence(sentence: string, language: VoiceLanguage): string[] {
  const maxUnits = MAX_UNITS_PER_SEGMENT[language];
  if (countUnits(sentence, language) <= maxUnits) {
    return [sentence];
  }
  const clauses = sentence
    .split(CLAUSE_SPLITTERS[language])
    .map((part) => part.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  let buffer = '';
  const flush = () => {
    if (buffer.trim()) chunks.push(buffer.trim());
    buffer = '';
  };
  const joiner = language === 'zh' ? '' : ' ';
  for (const clause of clauses) {
    if (countUnits(clause, language) > maxUnits) {
      flush();
      if (language === 'zh') {
        const chars = Array.from(clause.replace(/\s+/g, ''));
        for (let index = 0; index < chars.length; index += maxUnits) {
          chunks.push(chars.slice(index, index + maxUnits).join(''));
        }
      } else {
        const words = clause.split(/\s+/u).filter(Boolean);
        for (let index = 0; index < words.length; index += maxUnits) {
          chunks.push(words.slice(index, index + maxUnits).join(' '));
        }
      }
    } else if (countUnits(buffer, language) + countUnits(clause, language) <= maxUnits) {
      buffer = buffer ? `${buffer}${joiner}${clause}` : clause;
    } else {
      flush();
      buffer = clause;
    }
  }
  flush();
  return chunks;
}

/** 脚本按句拆分：中英文句末标点、阿拉伯语问号、换行都算一句；小数点不误拆。 */
export function splitVoiceScript(text: string, language: VoiceLanguage): string[] {
  const normalized = text.replace(/\r\n?/g, '\n').trim();
  if (!normalized) {
    return [];
  }
  // 先保护小数（如 3.5）里的点，避免被当成句号拆开。
  const protectedText = normalized.replace(/(\d)\.(\d)/g, '$1\u0001$2');
  const sentencePattern = new RegExp(`[^${SENTENCE_ENDERS}.\\n]+[${SENTENCE_ENDERS}.]?`, 'gu');
  const sentences = (protectedText.match(sentencePattern) ?? [])
    .map((sentence) => sentence.replace(/\u0001/g, '.').trim())
    .filter(Boolean)
    .flatMap((sentence) => splitLongSentence(sentence, language));
  return sentences;
}

export type VoiceSegment = {
  index: number;
  text: string;
  startSeconds: number;
  endSeconds: number;
  durationSeconds: number;
  units: number;
  unitLabel: '字' | '词';
};

/** 生成带起止时间的分段表（时长为估算，真实生成后以音频为准微调字幕）。 */
export function buildVoiceSegments(
  text: string,
  options: { language: VoiceLanguage; speed?: number },
): VoiceSegment[] {
  const speed = options.speed ?? 1;
  let cursor = 0;
  return splitVoiceScript(text, options.language).map((sentence, index) => {
    const durationSeconds = estimateSegmentSeconds(sentence, options.language, speed);
    const segment: VoiceSegment = {
      index,
      text: sentence,
      startSeconds: cursor,
      endSeconds: cursor + durationSeconds,
      durationSeconds,
      units: countUnits(sentence, options.language),
      unitLabel: options.language === 'zh' ? '字' : '词',
    };
    cursor += durationSeconds;
    return segment;
  });
}

export function totalDurationSeconds(segments: VoiceSegment[]): number {
  return segments.length === 0 ? 0 : segments[segments.length - 1].endSeconds;
}

/** 秒 → SRT 时间戳 HH:MM:SS,mmm */
export function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const milliseconds = Math.round((safe - Math.floor(safe)) * 1000);
  const wholeSeconds = Math.floor(safe) + (milliseconds === 1000 ? 1 : 0);
  const ms = milliseconds === 1000 ? 0 : milliseconds;
  const hours = Math.floor(wholeSeconds / 3600);
  const minutes = Math.floor((wholeSeconds % 3600) / 60);
  const seconds = wholeSeconds % 60;
  const pad = (value: number, length = 2) => String(value).padStart(length, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)},${pad(ms, 3)}`;
}

/** 秒 → 界面时钟 MM:SS.s */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const minutes = Math.floor(safe / 60);
  const seconds = safe - minutes * 60;
  return `${String(minutes).padStart(2, '0')}:${seconds.toFixed(1).padStart(4, '0')}`;
}

export function buildSrt(segments: VoiceSegment[]): string {
  return segments
    .map(
      (segment) =>
        `${segment.index + 1}\n${formatSrtTimestamp(segment.startSeconds)} --> ${formatSrtTimestamp(segment.endSeconds)}\n${segment.text}`,
    )
    .join('\n\n')
    .concat(segments.length > 0 ? '\n' : '');
}

// ---- 授权闸门 ----

export type LicenseStatus = 'internal-only' | 'needs-confirmation' | 'commercial-ok';

export type LicenseAssessment = {
  status: LicenseStatus;
  canPublishCommercially: boolean;
  label: string;
  message: string;
};

/** 这些引擎 id 视为默认引擎：tts-1 = 当前激活引擎（默认 OmniVoice，非商用权重）。 */
const DEFAULT_ENGINE_IDS = new Set(['', 'tts-1', 'tts-1-hd', 'omnivoice', 'omni-voice', 'default']);

export function isDefaultEngine(engine: string): boolean {
  return DEFAULT_ENGINE_IDS.has(engine.trim().toLowerCase());
}

export function assessLicense(input: {
  engine: string;
  commercialUseConfirmed: boolean;
}): LicenseAssessment {
  if (isDefaultEngine(input.engine)) {
    return {
      status: 'internal-only',
      canPublishCommercially: false,
      label: '只能内部测试',
      message:
        '当前是默认引擎（tts-1 = VoiceStudio 当前激活引擎，默认 OmniVoice 权重 CC-BY-NC 非商用）。可以内部测样音、做样片，不能拿去商用发布；商用前在 VoiceStudio 的 Model Manager 里换一个授权允许商用的引擎，并填它的引擎 id。',
    };
  }
  if (!input.commercialUseConfirmed) {
    return {
      status: 'needs-confirmation',
      canPublishCommercially: false,
      label: '待授权确认',
      message: `已填自定义引擎「${input.engine.trim()}」，但还没确认它的模型权重授权允许商用。确认后勾选「商用授权已确认」并记录引擎名和授权类型，再进发布。`,
    };
  }
  return {
    status: 'commercial-ok',
    canPublishCommercially: true,
    label: '可商用发布',
    message: `引擎「${input.engine.trim()}」已确认商用授权。发布时保留授权记录，并按平台要求标注 AI 配音。`,
  };
}

// ---- voice_job 任务包（与 n8n 矩阵流水线 3.5 节点格式兼容） ----

export type VoiceJob = {
  provider: VoiceProviderId;
  base_url: string;
  engine: string;
  voice_profile: string;
  language: VoiceLanguage;
  script_text: string;
  response_format: VoiceResponseFormat;
  speed: number;
  commercial_use_confirmed: boolean;
  license_note: string;
};

export function buildVoiceJob(input: {
  providerId: VoiceProviderId;
  /** 云端时可覆盖 base_url；本地固定 127.0.0.1:3900。 */
  baseUrlOverride?: string;
  engine: string;
  voiceProfile: string;
  language: VoiceLanguage;
  scriptText: string;
  responseFormat?: VoiceResponseFormat;
  speed: number;
  commercialUseConfirmed: boolean;
}): VoiceJob {
  const provider = getVoiceProvider(input.providerId);
  const engine = input.engine.trim() || 'tts-1';
  const license = assessLicense({ engine, commercialUseConfirmed: input.commercialUseConfirmed });
  return {
    provider: provider.id,
    base_url: input.baseUrlOverride?.trim() || provider.baseUrl,
    engine,
    voice_profile: input.voiceProfile.trim() || 'REPLACE_WITH_PROFILE_ID',
    language: input.language,
    script_text: input.scriptText.trim(),
    response_format: input.responseFormat ?? 'mp3',
    speed: Math.min(2, Math.max(0.5, input.speed || 1)),
    commercial_use_confirmed: license.canPublishCommercially,
    license_note: license.message,
  };
}

function shellSingleQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

/** 生成可复制的 curl 命令：调 OpenAI 兼容 /audio/speech，云端时 Key 走环境变量占位。 */
export function buildCurlCommand(job: VoiceJob): string {
  const payload = {
    model: job.engine,
    voice: job.voice_profile,
    input: job.script_text,
    response_format: job.response_format,
    speed: job.speed,
  };
  const lines = [
    `curl ${job.base_url.replace(/\/$/, '')}/audio/speech \\`,
    `  -H 'Content-Type: application/json' \\`,
  ];
  if (job.provider === 'cloud-openai-compat') {
    lines.push(`  -H "Authorization: Bearer $TTS_API_KEY" \\`);
  }
  lines.push(
    `  -d ${shellSingleQuote(JSON.stringify(payload))} \\`,
    `  --output voice.${job.response_format}`,
  );
  const header =
    job.provider === 'cloud-openai-compat'
      ? '# 云端接口：先在终端 export TTS_API_KEY=你的Key（不要把 Key 写进 OneFlow 或任务包）'
      : '# 本地 VoiceStudio：先打开本机 VoiceStudio；查声音档案 id 用 curl http://127.0.0.1:3900/v1/audio/voices';
  return [header, ...lines].join('\n');
}

// ---- Markdown 制作包 ----

export function buildVoicePackMarkdown(input: {
  preset: VoicePreset;
  script: string;
  segments: VoiceSegment[];
  job: VoiceJob;
}): string {
  const license = assessLicense({
    engine: input.job.engine,
    commercialUseConfirmed: input.job.commercial_use_confirmed,
  });
  const total = totalDurationSeconds(input.segments);
  const parts: string[] = [
    `# 配音制作包 · ${input.preset.label}`,
    '',
    `- 人设音色：${input.preset.label}（${input.preset.languageLabel} · ${input.preset.useCase}）`,
    `- 声音设计（中文）：${input.preset.designZh}`,
    `- 声音设计（英文，粘进 VoiceStudio）：${input.preset.designEn}`,
    `- 语速：${input.job.speed}x · 预计时长：约 ${total.toFixed(1)} 秒 · ${input.segments.length} 句`,
    `- 生成方式：${input.job.provider === 'voicestudio-local' ? '本机 VoiceStudio' : '云端 OpenAI 兼容接口'}（${input.job.base_url}）· 引擎 ${input.job.engine} · 声音档案 ${input.job.voice_profile}`,
    `- 授权状态：**${license.label}**。${license.message}`,
    '',
    '> 诚实边界：OneFlow 只负责拆句、算时长、出字幕和任务包，不直接生成声音。' +
      '声音在本机 VoiceStudio 生成（需先安装并打开）；时长是按语速估算的，生成后以真实音频为准微调字幕。' +
      '只用本人或已明确授权的声音；矩阵账号用声音设计造虚拟音色，不克隆真人博主。发布标注 AI 配音。',
    '',
    '## 口播文案',
    '',
    input.script.trim() || '（未填）',
    '',
    '## 分段表（估算时间）',
    '',
    '| # | 起止 | 时长 | 文案 |',
    '|---|---|---|---|',
    ...input.segments.map(
      (segment) =>
        `| ${segment.index + 1} | ${formatClock(segment.startSeconds)} → ${formatClock(segment.endSeconds)} | ${segment.durationSeconds.toFixed(1)}s | ${segment.text.replace(/\|/g, '｜')} |`,
    ),
    '',
    '## SRT 字幕',
    '',
    '```srt',
    buildSrt(input.segments).trimEnd() || '（还没有文案）',
    '```',
    '',
    '## voice_job 任务包（n8n 兼容）',
    '',
    '```json',
    JSON.stringify({ voice_job: input.job }, null, 2),
    '```',
    '',
    '## 本地生成步骤',
    '',
    '1. 打开本机 VoiceStudio（没装先装 Mac 版，Apple Silicon 稳定版）。',
    '2. 用上面的英文声音设计描述造一个音色并保存为声音档案；或用已授权的本人声音克隆。',
    '3. 查声音档案 id：`curl http://127.0.0.1:3900/v1/audio/voices`，把 id 填回任务包的 voice_profile。',
    '4. 在终端运行下面的 curl 命令生成音频；或把 voice_job 交给 n8n 矩阵流水线自动跑。',
    '5. 把生成的 mp3/wav 拖回 OneFlow 配音工作台试听，核对时长与字幕，偏差大就按真实时长改 SRT。',
    '6. 商用发布前确认引擎授权（见上方授权状态），并标注 AI 配音。',
    '',
    '```bash',
    buildCurlCommand(input.job),
    '```',
    '',
  ];
  return parts.join('\n');
}
