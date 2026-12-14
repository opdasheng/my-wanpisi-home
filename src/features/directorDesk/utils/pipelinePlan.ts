// 导演台：OneFlow 流水线纯逻辑（状态判断 / 下一步推荐 / 预设模板）。
// OneFlow 不是工具箱，是一条视频从想法到发布的流水线：
// 意图 → 选角 → 画面 → 声音 → 成片 → 发布。
// 这里只读数字人与配音两个工具已保存的本地计划，做真实状态汇总，
// 不编造用户数、收入或播放量，也不调用任何外部 API。

import {
  DIGITAL_HUMAN_PLAN_TIERS,
  DIGITAL_HUMAN_ROUTES,
  buildChecklist,
  estimatePlan,
  getRouteMeta,
  splitScript,
  type DigitalHumanPlanTierId,
  type DigitalHumanRoute,
} from '../../digitalHuman/utils/digitalHumanPlan.ts';
import {
  buildCharacterLockAcceptance,
  buildCharacterLockSteps,
  parseCharacterLockPlan,
  type CharacterLockPlanState,
} from '../../characterLock/utils/characterLockPlan.ts';
import {
  VOICE_PRESETS,
  buildVoiceSegments,
  getVoicePreset,
  totalDurationSeconds,
} from '../../voiceStudio/utils/voicePlan.ts';

export const DIGITAL_HUMAN_STORAGE_KEY = 'oneflow-digital-human-v1';
export const VOICE_STUDIO_STORAGE_KEY = 'oneflow-voice-studio-v1';
export { CHARACTER_LOCK_STORAGE_KEY } from '../../characterLock/utils/characterLockPlan.ts';
export { parseCharacterLockPlan };
export type { CharacterLockPlanState } from '../../characterLock/utils/characterLockPlan.ts';

export type DigitalHumanPlanState = {
  characterName: string;
  scene: string;
  script: string;
  route: DigitalHumanRoute;
  tierId: DigitalHumanPlanTierId;
  usedCredits: string;
  checkedStepIds: string[];
};

export type VoicePlanState = {
  script: string;
  presetId: string;
  speed: number;
  voiceProfile: string;
  engineMode: 'default' | 'custom';
  customEngine: string;
  commercialConfirmed: boolean;
  providerId: string;
  cloudBaseUrl: string;
};

export const EMPTY_DIGITAL_HUMAN_PLAN: DigitalHumanPlanState = {
  characterName: '',
  scene: '',
  script: '',
  route: 'zh-clone',
  tierId: 'pro-1000',
  usedCredits: '0',
  checkedStepIds: [],
};

export const EMPTY_VOICE_PLAN: VoicePlanState = {
  script: '',
  presetId: VOICE_PRESETS[0].id,
  speed: VOICE_PRESETS[0].defaultSpeed,
  voiceProfile: '',
  engineMode: 'default',
  customEngine: '',
  commercialConfirmed: false,
  providerId: 'voicestudio-local',
  cloudBaseUrl: 'https://api.openai.com/v1',
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

/** 解析数字人本地计划；脏数据一律回退默认值，绝不抛错。 */
export function parseDigitalHumanPlan(raw: unknown): DigitalHumanPlanState {
  const parsed = asRecord(raw);
  return {
    characterName: asString(parsed.characterName),
    scene: asString(parsed.scene),
    script: asString(parsed.script),
    route: DIGITAL_HUMAN_ROUTES.some((item) => item.id === parsed.route)
      ? (parsed.route as DigitalHumanRoute)
      : EMPTY_DIGITAL_HUMAN_PLAN.route,
    tierId: DIGITAL_HUMAN_PLAN_TIERS.some((item) => item.id === parsed.tierId)
      ? (parsed.tierId as DigitalHumanPlanTierId)
      : EMPTY_DIGITAL_HUMAN_PLAN.tierId,
    usedCredits: asString(parsed.usedCredits, '0'),
    checkedStepIds: Array.isArray(parsed.checkedStepIds)
      ? parsed.checkedStepIds.filter((item): item is string => typeof item === 'string')
      : [],
  };
}

/** 解析配音本地计划；未知字段原样保留在合并时处理，这里只取导演台要用的。 */
export function parseVoicePlan(raw: unknown): VoicePlanState {
  const parsed = asRecord(raw);
  const presetId = VOICE_PRESETS.some((item) => item.id === parsed.presetId)
    ? (parsed.presetId as string)
    : EMPTY_VOICE_PLAN.presetId;
  return {
    script: asString(parsed.script),
    presetId,
    speed:
      typeof parsed.speed === 'number'
        ? Math.min(1.5, Math.max(0.7, parsed.speed))
        : getVoicePreset(presetId).defaultSpeed,
    voiceProfile: asString(parsed.voiceProfile),
    engineMode: parsed.engineMode === 'custom' ? 'custom' : 'default',
    customEngine: asString(parsed.customEngine),
    commercialConfirmed: parsed.commercialConfirmed === true,
    providerId: asString(parsed.providerId, EMPTY_VOICE_PLAN.providerId),
    cloudBaseUrl: asString(parsed.cloudBaseUrl, EMPTY_VOICE_PLAN.cloudBaseUrl),
  };
}

export type PipelineStageId = 'intent' | 'casting' | 'visual' | 'voice' | 'edit' | 'publish';
export type PipelineStageStatus = 'empty' | 'ready' | 'done';
export type PipelineTargetView =
  | 'home'
  | 'portraitLibrary'
  | 'characterLock'
  | 'digitalHuman'
  | 'voiceStudio'
  | 'finalCut'
  | 'publishDesk'
  | 'cliQueue'
  | 'inspirationBlindbox'
  | 'ugcRemake';

export type PipelineSummary = {
  hasDigitalScript: boolean;
  hasVoiceScript: boolean;
  scriptsMatch: boolean;
  digitalSegmentCount: number;
  digitalDurationSeconds: number;
  flowCredits: number;
  colabUnits: number;
  creditsEnough: boolean;
  creditsShortfall: number;
  routeLabel: string;
  characterName: string;
  checklistDone: number;
  checklistTotal: number;
  voiceSegmentCount: number;
  voiceDurationSeconds: number;
  voicePresetLabel: string;
  /** 角色锁定真实进度：empty 未开始 / active 进行中 / locked 清单全勾完。 */
  characterLockStatus: 'empty' | 'active' | 'locked';
  characterLockName: string;
  characterLockDone: number;
  characterLockTotal: number;
  stageStatus: Record<PipelineStageId, PipelineStageStatus>;
};

export function summarizePipeline(input: {
  digital: DigitalHumanPlanState;
  voice: VoicePlanState;
  characterLock?: CharacterLockPlanState;
  projectCount: number;
  queueCount: number;
}): PipelineSummary {
  const { digital, voice } = input;
  const characterLock = input.characterLock ?? parseCharacterLockPlan(null);
  const lockSteps = buildCharacterLockSteps(characterLock.tierId, characterLock.routeId);
  const lockAcceptance = buildCharacterLockAcceptance(characterLock.tierId);
  const characterLockTotal = lockSteps.length + lockAcceptance.length;
  const characterLockDone =
    lockSteps.filter((step) => characterLock.checkedStepIds.includes(step.id)).length +
    lockAcceptance.filter((item) => characterLock.checkedAcceptanceIds.includes(item.id)).length;
  const characterLockName = characterLock.characterName.trim();
  const characterLockStatus: PipelineSummary['characterLockStatus'] =
    characterLockTotal > 0 && characterLockDone === characterLockTotal
      ? 'locked'
      : characterLockDone > 0 || characterLockName
        ? 'active'
        : 'empty';
  const digitalScript = digital.script.trim();
  const voiceScript = voice.script.trim();
  const segments = splitScript(digital.script, digital.route);
  const estimate = estimatePlan({
    segmentCount: segments.length,
    route: digital.route,
    tierId: digital.tierId,
    usedCredits: Number.parseInt(digital.usedCredits, 10) || 0,
  });
  const checklist = buildChecklist(digital.route);
  const checklistDone = checklist.filter((step) =>
    digital.checkedStepIds.includes(step.id),
  ).length;
  const preset = getVoicePreset(voice.presetId);
  const voiceSegments = buildVoiceSegments(voice.script, {
    language: preset.language,
    speed: voice.speed,
  });
  const hasDigitalScript = digitalScript.length > 0;
  const hasVoiceScript = voiceScript.length > 0;

  return {
    hasDigitalScript,
    hasVoiceScript,
    scriptsMatch: hasDigitalScript && hasVoiceScript && digitalScript === voiceScript,
    digitalSegmentCount: segments.length,
    digitalDurationSeconds: estimate.durationSeconds,
    flowCredits: estimate.flowCredits,
    colabUnits: estimate.colabUnits,
    creditsEnough: estimate.enough,
    creditsShortfall: estimate.shortfall,
    routeLabel: getRouteMeta(digital.route).label,
    characterName: digital.characterName.trim(),
    checklistDone,
    checklistTotal: checklist.length,
    voiceSegmentCount: voiceSegments.length,
    voiceDurationSeconds: totalDurationSeconds(voiceSegments),
    voicePresetLabel: preset.label,
    characterLockStatus,
    characterLockName,
    characterLockDone,
    characterLockTotal,
    stageStatus: {
      intent: hasDigitalScript || hasVoiceScript ? 'done' : 'empty',
      casting:
        characterLockStatus === 'locked' || digital.characterName.trim()
          ? 'done'
          : characterLockStatus === 'active' || hasDigitalScript
            ? 'ready'
            : 'empty',
      visual: segments.length > 0 ? 'ready' : 'empty',
      voice: voiceSegments.length > 0 ? 'ready' : 'empty',
      edit:
        checklist.length > 0 && checklistDone === checklist.length
          ? 'done'
          : input.projectCount > 0
            ? 'ready'
            : 'empty',
      publish: input.queueCount > 0 ? 'ready' : 'empty',
    },
  };
}

export type NextStep = {
  id: 'pick-template' | 'send-to-voice' | 'fill-visual' | 'sync-scripts' | 'export-pack';
  title: string;
  description: string;
  actionLabel: string;
  targetView: PipelineTargetView | 'directorDesk';
};

/** 状态机：任何时候只给一个明确的下一步，不让用户对着工具箱发呆。 */
export function recommendNextStep(summary: PipelineSummary): NextStep {
  if (!summary.hasDigitalScript && !summary.hasVoiceScript) {
    return {
      id: 'pick-template',
      title: '先选一条流水线开工',
      description: '还没有台词。选下面任意一条预设，台词、路线和音色会一次填好，再改成你自己的。',
      actionLabel: '看预设流水线',
      targetView: 'directorDesk',
    };
  }
  if (summary.hasDigitalScript && !summary.hasVoiceScript) {
    return {
      id: 'send-to-voice',
      title: '画面台词有了，接着配声音',
      description: `数字人已拆 ${summary.digitalSegmentCount} 段。把同一份台词送到配音，拆句和字幕一次出。`,
      actionLabel: '去配音',
      targetView: 'voiceStudio',
    };
  }
  if (!summary.hasDigitalScript && summary.hasVoiceScript) {
    return {
      id: 'fill-visual',
      title: '声音台词有了，接着定画面',
      description: `配音已拆 ${summary.voiceSegmentCount} 句。去数字人定角色和路线，把画面段落算出来。`,
      actionLabel: '去数字人',
      targetView: 'digitalHuman',
    };
  }
  if (!summary.scriptsMatch) {
    return {
      id: 'sync-scripts',
      title: '两边台词不一致，先对齐',
      description: '数字人和配音用的是两份稿子，成片会对不上。建议以数字人台词为准送到配音。',
      actionLabel: '去数字人对齐',
      targetView: 'digitalHuman',
    };
  }
  return {
    id: 'export-pack',
    title: '台词和声音对齐了，导出制作包',
    description: summary.creditsEnough
      ? `共 ${summary.digitalSegmentCount} 段、约 ${summary.flowCredits} Flow 积分，积分够。导出制作包照着做，成片回项目里拼。`
      : `共 ${summary.digitalSegmentCount} 段、约 ${summary.flowCredits} Flow 积分，还差 ${summary.creditsShortfall}。先缩短台词或等积分重置，再导出制作包。`,
    actionLabel: '去导出制作包',
    targetView: 'digitalHuman',
  };
}

export type PipelineTemplate = {
  id: 'founder-ip' | 'sales-short' | 'english-overseas';
  label: string;
  description: string;
  characterName: string;
  scene: string;
  script: string;
  route: DigitalHumanRoute;
  voicePresetId: string;
};

export const PIPELINE_TEMPLATES: PipelineTemplate[] = [
  {
    id: 'founder-ip',
    label: '创始人 IP 口播',
    description: '本人出镜讲清一件事：中文克隆声路线，声音用自己的原声。适合 NOP 进展、产品判断。',
    characterName: '创始人本人',
    scene: '办公室窗边，黑色圆领卫衣，桌上有笔记本电脑',
    script:
      '大家好，我是 NOP 的创始人。今天只讲一件事：模型会越来越便宜，真正值钱的是把意图接住、把任务路由对、把价值结清。NOP 做的就是这条连接层。下一条，我把一个真实演示跑给你看。',
    route: 'zh-clone',
    voicePresetId: 'zh-calm-male',
  },
  {
    id: 'sales-short',
    label: '带货短视频',
    description: '只要画面加中文带货女声，先把一条能测的口播跑出来，再决定要不要放大。',
    characterName: '带货主播',
    scene: '明亮的客厅，手边放着要介绍的产品，日常穿搭',
    script:
      '姐妹们，这个我真的回购第三次了。质地绝了，上脸一点都不闷。今晚直播间还有券，手慢就没了，链接在左下角，先领券再下单。',
    route: 'visual-only',
    voicePresetId: 'zh-sales-female',
  },
  {
    id: 'english-overseas',
    label: '英文出海',
    description: '英文虚拟形象加英文 TikTok 音色，一条英文介绍先探海外市场反应。',
    characterName: 'Overseas presenter',
    scene: 'bright home office, plain t-shirt, product on the desk',
    script:
      'Stop scrolling. This is the one product I actually repurchased three times. It sold out twice last week, and the link below still has the discount. Tap it before it is gone.',
    route: 'en-avatar',
    voicePresetId: 'en-tiktok-sales',
  },
];

export function getPipelineTemplate(templateId: string): PipelineTemplate {
  return PIPELINE_TEMPLATES.find((item) => item.id === templateId) ?? PIPELINE_TEMPLATES[0];
}

/**
 * 应用模板：只覆盖台词/角色/路线/音色，保留用户已选的套餐、已用积分、
 * 配音引擎与授权确认等设置；数字人步骤进度清零，重新开始一条。
 */
export function applyPipelineTemplate(
  template: PipelineTemplate,
  current: { digital: DigitalHumanPlanState; voice: VoicePlanState },
): { digital: DigitalHumanPlanState; voice: VoicePlanState } {
  const preset = getVoicePreset(template.voicePresetId);
  return {
    digital: {
      ...current.digital,
      characterName: template.characterName,
      scene: template.scene,
      script: template.script,
      route: template.route,
      checkedStepIds: [],
    },
    voice: {
      ...current.voice,
      script: template.script,
      presetId: preset.id,
      speed: preset.defaultSpeed,
    },
  };
}

/** 数字人台词送到配音：只换台词，音色与引擎设置保留。空台词不覆盖。 */
export function handoffScriptToVoice(
  script: string,
  currentVoice: VoicePlanState,
): VoicePlanState {
  if (!script.trim()) {
    return currentVoice;
  }
  return { ...currentVoice, script };
}
