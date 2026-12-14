// Agent 状态层纯逻辑：Trail / 审批卡 / 交接链 / 自动程度。
// 交互模式借鉴 affectUI 的 Agent Trail、Approval Card、Agent Handoff、
// Autonomy Dial 概念（只借模式，不引入该库、不抄组件代码），
// 用 OneFlow 自己的数据与文案实现。所有状态只从本机已保存的
// 数字人/配音计划推导，不编造 Agent 活动、成本或进度。

import type {
  DigitalHumanPlanState,
  NextStep,
  PipelineStageId,
  PipelineSummary,
  VoicePlanState,
} from './pipelinePlan.ts';

export type TrailStageStatus = 'done' | 'active' | 'blocked' | 'todo';

export type TrailStage = {
  id: PipelineStageId;
  status: TrailStageStatus;
  /** 一眼看清走到哪：当前真实状态一句话。 */
  detail: string;
  /** 卡住时写明卡点原因；未卡住为 null。 */
  blocker: string | null;
  isCurrent: boolean;
};

export const TRAIL_STATUS_LABEL: Record<TrailStageStatus, string> = {
  done: '完成',
  active: '进行中',
  blocked: '卡住',
  todo: '未开始',
};

function scriptCharCount(script: string): number {
  return script.replace(/\s+/g, '').length;
}

/** 六阶段活 trail：完成 / 进行中 / 卡住（带原因）/ 未开始。 */
export function deriveAgentTrail(input: {
  summary: PipelineSummary;
  projectCount: number;
  queueCount: number;
}): TrailStage[] {
  const { summary, projectCount, queueCount } = input;
  const hasScript = summary.hasDigitalScript || summary.hasVoiceScript;
  const checklistComplete =
    summary.checklistTotal > 0 && summary.checklistDone === summary.checklistTotal;

  const stages: Array<Omit<TrailStage, 'isCurrent'>> = [
    {
      id: 'intent',
      status: hasScript ? 'done' : 'active',
      detail: hasScript ? '台词已定，意图封装完成' : '等你给一句话，或选一条预设开工',
      blocker: null,
    },
    {
      id: 'casting',
      status:
        summary.characterLockStatus === 'locked'
          ? 'done'
          : summary.characterLockStatus === 'active'
            ? 'active'
            : summary.characterName
              ? 'done'
              : hasScript
                ? 'active'
                : 'todo',
      detail:
        summary.characterLockStatus === 'locked'
          ? `角色已锁定${summary.characterLockName ? `：${summary.characterLockName}` : ''}（清单 ${summary.characterLockDone}/${summary.characterLockTotal}）`
          : summary.characterLockStatus === 'active'
            ? `角色锁定进行中${summary.characterLockName ? `：${summary.characterLockName}` : ''}（清单 ${summary.characterLockDone}/${summary.characterLockTotal}）`
            : summary.characterName
              ? `角色：${summary.characterName}，还没做锁定卡`
              : hasScript
                ? '角色还没定，去角色锁定锁一张脸，或从人像素材库选'
                : '先有台词，再定谁出镜',
      blocker: null,
    },
    {
      id: 'visual',
      status:
        summary.digitalSegmentCount === 0
          ? 'todo'
          : !summary.creditsEnough
            ? 'blocked'
            : checklistComplete
              ? 'done'
              : 'active',
      detail:
        summary.digitalSegmentCount === 0
          ? '还没拆画面段落'
          : `${summary.routeLabel} · ${summary.digitalSegmentCount} 段 · 约 ${summary.digitalDurationSeconds} 秒`,
      blocker:
        summary.digitalSegmentCount > 0 && !summary.creditsEnough
          ? `Flow 积分不够：约需 ${summary.flowCredits}，还差 ${summary.creditsShortfall}。缩短台词或等积分重置`
          : null,
    },
    {
      id: 'voice',
      status: summary.scriptsMatch
        ? 'done'
        : summary.hasDigitalScript && summary.hasVoiceScript
          ? 'blocked'
          : summary.hasVoiceScript
            ? 'active'
            : 'todo',
      detail: summary.hasVoiceScript
        ? `${summary.voicePresetLabel} · ${summary.voiceSegmentCount} 句 · 约 ${summary.voiceDurationSeconds.toFixed(0)} 秒`
        : summary.hasDigitalScript
          ? '台词还没送到配音'
          : '等画面台词定下来再配声音',
      blocker:
        summary.hasDigitalScript && summary.hasVoiceScript && !summary.scriptsMatch
          ? '与数字人台词不一致，成片会对不上。建议以数字人台词为准重新送到配音'
          : null,
    },
    {
      id: 'edit',
      status: checklistComplete ? 'done' : projectCount > 0 || hasScript ? 'active' : 'todo',
      detail: checklistComplete
        ? '制作清单已走完，去成片台拼剪导出'
        : hasScript
          ? `制作清单 ${summary.checklistDone}/${summary.checklistTotal}，片段齐了进成片台`
          : '片段还没影，先走完前面几步',
      blocker: null,
    },
    {
      id: 'publish',
      status: queueCount > 0 ? 'active' : checklistComplete ? 'active' : 'todo',
      detail:
        queueCount > 0
          ? `任务队列 ${queueCount} 个，去发布台生成四平台发布包`
          : checklistComplete
            ? '成片就绪后去发布台生成标题、标签与 AI 声明'
            : '还没到发布这一步',
      blocker: null,
    },
  ];

  const currentIndex = stages.findIndex(
    (stage) => stage.status === 'blocked' || stage.status === 'active',
  );
  return stages.map((stage, index) => ({ ...stage, isCurrent: index === currentIndex }));
}

export type ApprovalCard = {
  id: NextStep['id'];
  /** 要做什么。 */
  title: string;
  /** 为什么现在做这件。 */
  why: string;
  actionLabel: string;
  targetView: NextStep['targetView'];
  /** 预计消耗，只写真实估算；本地动作明说不消耗积分。 */
  costLabel: string;
};

/** 下一步升级为审批卡：做什么 / 为什么 / 点哪里 / 预计消耗。 */
export function buildApprovalCard(summary: PipelineSummary, nextStep: NextStep): ApprovalCard {
  const whyByStep: Record<NextStep['id'], string> = {
    'pick-template': '流水线还没启动。先用预设把台词、路线和音色一次填好，改起来比从零写快。',
    'send-to-voice': '画面和声音必须用同一份台词。现在送过去，拆句和字幕一次出，后面不用返工对稿。',
    'fill-visual': '只有声音没有画面成不了片。先定角色和路线，段数和积分才算得出来。',
    'sync-scripts': '两份稿子不一致是成片对不上嘴的头号原因，先对齐再往下走，省得白花积分。',
    'export-pack': summary.creditsEnough
      ? '台词、声音、积分都对齐了。导出制作包照着执行，每一步的指令都已备好。'
      : '台词和声音对齐了，但积分不够。现在导出会卡在生成环节，先缩短台词或等重置。',
  };
  const costByStep: Record<NextStep['id'], string> = {
    'pick-template': '不消耗积分，只是填一份本地计划',
    'send-to-voice': '不消耗积分，本地拆句出字幕',
    'fill-visual': '到数字人页按段估算积分，确认后再花',
    'sync-scripts': '不消耗积分，只是对齐本地台词',
    'export-pack':
      `预计约 ${summary.flowCredits} Flow 积分` +
      (summary.colabUnits > 0 ? ` + Colab 约 ${summary.colabUnits} 单元` : '，不用 Colab') +
      (summary.creditsEnough ? '，当前积分够' : `，还差 ${summary.creditsShortfall}`),
  };
  return {
    id: nextStep.id,
    title: nextStep.title,
    why: whyByStep[nextStep.id],
    actionLabel: nextStep.actionLabel,
    targetView: nextStep.targetView,
    costLabel: costByStep[nextStep.id],
  };
}

export type HandoffStatus = 'done' | 'pending' | 'blocked';

export type AgentHandoff = {
  id: 'digital-to-voice' | 'voice-to-edit' | 'edit-to-publish';
  fromLabel: string;
  toLabel: string;
  status: HandoffStatus;
  /** 这次交接传了什么（真实计数）。 */
  transferred: string;
  /** 还缺什么；齐了写明下一步去哪确认。 */
  missing: string;
};

/** 工具交接链：数字人 → 配音 → 成片 → 发布，传了什么、还缺什么。 */
export function buildAgentHandoffs(input: {
  summary: PipelineSummary;
  digital: DigitalHumanPlanState;
  voice: VoicePlanState;
  projectCount: number;
  queueCount: number;
}): AgentHandoff[] {
  const { summary, digital, voice, projectCount, queueCount } = input;
  const digitalChars = scriptCharCount(digital.script);
  const voiceChars = scriptCharCount(voice.script);
  const checklistComplete =
    summary.checklistTotal > 0 && summary.checklistDone === summary.checklistTotal;

  return [
    {
      id: 'digital-to-voice',
      fromLabel: '数字人',
      toLabel: '配音',
      status: summary.scriptsMatch
        ? 'done'
        : summary.hasDigitalScript && summary.hasVoiceScript
          ? 'blocked'
          : 'pending',
      transferred: summary.hasDigitalScript
        ? `台词 ${digitalChars} 字 · ${summary.digitalSegmentCount} 段画面`
        : '还没传，数字人台词是空的',
      missing: summary.scriptsMatch
        ? '台词已对齐，声音按同一份稿走'
        : summary.hasDigitalScript && summary.hasVoiceScript
          ? `两边不一致（数字人 ${digitalChars} 字 / 配音 ${voiceChars} 字），先对齐`
          : summary.hasDigitalScript
            ? '未送配音：在数字人页点「把台词送到配音」'
            : '先在数字人页定台词',
    },
    {
      id: 'voice-to-edit',
      fromLabel: '配音',
      toLabel: '成片',
      status: summary.hasVoiceScript ? 'pending' : 'pending',
      transferred: summary.hasVoiceScript
        ? `配音稿 ${summary.voiceSegmentCount} 句 · 约 ${summary.voiceDurationSeconds.toFixed(0)} 秒 · ${summary.voicePresetLabel}`
        : '还没传，配音稿是空的',
      missing: summary.hasVoiceScript
        ? '还缺实际音频：本机计划里只有稿子，音频需在配音页生成或导入后再带到成片台混音'
        : '先把台词送到配音拆句',
    },
    {
      id: 'edit-to-publish',
      fromLabel: '成片',
      toLabel: '发布',
      status: checklistComplete ? 'pending' : 'pending',
      transferred: `制作清单 ${summary.checklistDone}/${summary.checklistTotal} · 项目 ${projectCount} 个 · 队列 ${queueCount} 个`,
      missing: checklistComplete
        ? '导演台看不到导出记录：去成片台确认 MP4 已导出，再到发布台生成发布包'
        : '还缺成片：制作清单走完、片段拼好导出后，再进发布台',
    },
  ];
}

export type AutonomyLevel = 'manual' | 'semi' | 'full';

export const AUTONOMY_STORAGE_KEY = 'oneflow-autonomy-dial-v1';

export const AUTONOMY_OPTIONS: Array<{
  id: AutonomyLevel;
  label: string;
  description: string;
  /** 全自动只是预留表达，当前不实现自动执行。 */
  reserved: boolean;
}> = [
  {
    id: 'manual',
    label: '手动确认',
    description: '每一步都由你点确认，OneFlow 只算账和备指令。当前就是这个模式。',
    reserved: false,
  },
  {
    id: 'semi',
    label: '半自动',
    description: '本地动作（拆句、对齐、导出包）可连着做，花积分的生成仍要你确认。当前只记录偏好，不自动执行。',
    reserved: false,
  },
  {
    id: 'full',
    label: '全自动',
    description: '预留：将来 Agent 按预算自动跑完整条流水线。现在还没实现，不会替你花积分。',
    reserved: true,
  },
];

export function parseAutonomyLevel(raw: unknown): AutonomyLevel {
  return raw === 'semi' || raw === 'full' ? raw : 'manual';
}
