import { useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  AudioLines,
  Clapperboard,
  Film,
  Lightbulb,
  ListOrdered,
  PersonStanding,
  Rocket,
  Scissors,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  DIGITAL_HUMAN_STORAGE_KEY,
  PIPELINE_TEMPLATES,
  VOICE_STUDIO_STORAGE_KEY,
  applyPipelineTemplate,
  parseDigitalHumanPlan,
  parseVoicePlan,
  recommendNextStep,
  summarizePipeline,
  type DigitalHumanPlanState,
  type PipelineStageId,
  type PipelineStageStatus,
  type PipelineTargetView,
  type VoicePlanState,
} from '../utils/pipelinePlan.ts';

export type DirectorDeskTargetView = PipelineTargetView | 'directorDesk';

type DirectorDeskWorkspaceProps = {
  projectCount: number;
  queueCount: number;
  onNavigate: (view: DirectorDeskTargetView) => void;
};

function readPlan<T>(key: string, parse: (raw: unknown) => T, fallback: T): T {
  if (typeof window === 'undefined') {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? parse(JSON.parse(raw)) : fallback;
  } catch {
    return fallback;
  }
}

function loadPlans(): { digital: DigitalHumanPlanState; voice: VoicePlanState } {
  return {
    digital: readPlan(DIGITAL_HUMAN_STORAGE_KEY, parseDigitalHumanPlan, parseDigitalHumanPlan(null)),
    voice: readPlan(VOICE_STUDIO_STORAGE_KEY, parseVoicePlan, parseVoicePlan(null)),
  };
}

const STAGE_META: Array<{
  id: PipelineStageId;
  label: string;
  description: string;
  target: PipelineTargetView;
  icon: LucideIcon;
}> = [
  {
    id: 'intent',
    label: '意图',
    description: '先说清这条视频要干嘛，台词就是意图的封装。去项目里开极速视频或创意项目。',
    target: 'home',
    icon: Lightbulb,
  },
  {
    id: 'casting',
    label: '选角',
    description: '谁出镜先定下来，角色是能复用的资产。人像素材库里挑，或用本人定妆照。',
    target: 'portraitLibrary',
    icon: Users,
  },
  {
    id: 'visual',
    label: '画面',
    description: '数字人拆段算积分出画面。想自由编排镜头，去项目页从「无限画布」卡进入。',
    target: 'digitalHuman',
    icon: PersonStanding,
  },
  {
    id: 'voice',
    label: '声音',
    description: '同一份台词送到配音，拆句、字幕、任务包一次出，声音和画面对得上。',
    target: 'voiceStudio',
    icon: AudioLines,
  },
  {
    id: 'edit',
    label: '成片',
    description: '片段回项目里拼、剪、加字幕。制作包里的验收清单逐段勾完再拼。',
    target: 'home',
    icon: Scissors,
  },
  {
    id: 'publish',
    label: '发布',
    description: '成片进任务队列排队提交，发布前标注 AI 生成。分发是流水线的最后一公里。',
    target: 'cliQueue',
    icon: Rocket,
  },
];

const STATUS_LABEL: Record<PipelineStageStatus, string> = {
  empty: '未开始',
  ready: '进行中',
  done: '已就绪',
};

export default function DirectorDeskWorkspace({
  projectCount,
  queueCount,
  onNavigate,
}: DirectorDeskWorkspaceProps) {
  const [plans, setPlans] = useState(loadPlans);
  const templatesRef = useRef<HTMLDivElement | null>(null);

  const summary = useMemo(
    () => summarizePipeline({ ...plans, projectCount, queueCount }),
    [plans, projectCount, queueCount],
  );
  const nextStep = useMemo(() => recommendNextStep(summary), [summary]);
  const hasAnyScript = summary.hasDigitalScript || summary.hasVoiceScript;

  const handleNextStep = () => {
    if (nextStep.targetView === 'directorDesk') {
      templatesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    onNavigate(nextStep.targetView);
  };

  const handleApplyTemplate = (templateId: string) => {
    const template = PIPELINE_TEMPLATES.find((item) => item.id === templateId);
    if (!template) {
      return;
    }
    const next = applyPipelineTemplate(template, plans);
    try {
      window.localStorage.setItem(DIGITAL_HUMAN_STORAGE_KEY, JSON.stringify(next.digital));
      window.localStorage.setItem(VOICE_STUDIO_STORAGE_KEY, JSON.stringify(next.voice));
    } catch {
      // localStorage 不可用时仍更新内存状态并跳转，工具页会再尝试保存。
    }
    setPlans(next);
    onNavigate('digitalHuman');
  };

  const progressStats: Array<{ label: string; value: string; hint: string }> = hasAnyScript
    ? [
        {
          label: '数字人段数',
          value: `${summary.digitalSegmentCount} 段`,
          hint: `${summary.routeLabel} · 约 ${summary.digitalDurationSeconds} 秒`,
        },
        {
          label: 'Flow 积分估算',
          value: `约 ${summary.flowCredits}`,
          hint: summary.creditsEnough
            ? summary.colabUnits > 0
              ? `积分够 · Colab 约 ${summary.colabUnits} 单元`
              : '积分够 · 不用 Colab'
            : `还差 ${summary.creditsShortfall} 积分`,
        },
        {
          label: '配音句数',
          value: `${summary.voiceSegmentCount} 句`,
          hint: `${summary.voicePresetLabel} · 约 ${summary.voiceDurationSeconds.toFixed(0)} 秒`,
        },
        {
          label: '制作清单',
          value: `${summary.checklistDone}/${summary.checklistTotal}`,
          hint: summary.characterName ? `角色：${summary.characterName}` : '角色还没定名',
        },
      ]
    : [];

  return (
    <StudioPage className="studio-page-wide">
      <div className="space-y-6">
        <div className="min-w-0 max-w-3xl">
          <p className="studio-eyebrow">Director Desk</p>
          <h1 className="studio-page-title">导演台</h1>
          <p className="studio-page-description">
            一条视频从想法到发布就这一条流水线：意图 → 选角 → 画面 → 声音 → 成片 →
            发布。工具都挂在这条线上，点任意阶段直达，不用在侧边栏里猜先干嘛。
          </p>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
        >
          <StudioPanel className="p-5" tone="soft">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0 max-w-2xl">
                <p className="studio-eyebrow">下一步</p>
                <h2 className="mt-1 text-lg font-semibold text-[var(--studio-text)]">
                  {nextStep.title}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">
                  {nextStep.description}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNextStep}
                className="studio-button studio-button-primary shrink-0"
              >
                {nextStep.actionLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </StudioPanel>
        </motion.div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {STAGE_META.map((stage, index) => {
            const Icon = stage.icon;
            const status = summary.stageStatus[stage.id];
            return (
              <motion.button
                key={stage.id}
                type="button"
                onClick={() => onNavigate(stage.target)}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.04, ease: 'easeOut' }}
                className="group min-w-0 rounded-[0.9rem] border border-white/[0.08] bg-white/[0.02] p-4 text-left transition-colors duration-200 ease-out hover:border-white/[0.14] hover:bg-white/[0.045]"
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[var(--studio-dim)] group-hover:text-[var(--studio-text)]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span
                    className={cx(
                      'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      status === 'done'
                        ? 'border-white/[0.16] bg-white/[0.08] text-[var(--studio-text)]'
                        : 'border-white/10 bg-white/[0.03] text-[var(--studio-dim)]',
                    )}
                  >
                    {STATUS_LABEL[status]}
                  </span>
                </span>
                <span className="mt-3 block text-sm font-semibold text-[var(--studio-text)]">
                  {index + 1}. {stage.label}
                </span>
                <span className="mt-1 block text-xs leading-5 text-[var(--studio-muted)]">
                  {stage.description}
                </span>
              </motion.button>
            );
          })}
        </div>

        <StudioPanel className="p-5">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-[var(--studio-dim)]" />
            <h2 className="text-base font-semibold text-[var(--studio-text)]">当前流水线进度</h2>
          </div>
          {hasAnyScript ? (
            <>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {progressStats.map((stat) => (
                  <div
                    key={stat.label}
                    className="min-w-0 rounded-[0.75rem] border border-white/[0.08] bg-black/20 p-3.5"
                  >
                    <div className="text-[11px] font-semibold text-[var(--studio-dim)]">
                      {stat.label}
                    </div>
                    <div className="mt-1 truncate text-xl font-bold text-[var(--studio-text)]">
                      {stat.value}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--studio-muted)]">
                      {stat.hint}
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs leading-5 text-[var(--studio-dim)]">
                以上是你本机已保存的数字人与配音计划的真实状态，项目 {projectCount} 个、任务队列{' '}
                {queueCount} 个。没有编造的播放量和收入。
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm leading-6 text-[var(--studio-muted)]">
              还没有进行中的流水线。选下面一条预设开工，或直接去数字人粘一份自己的台词，
              这里会自动显示段数、积分和配音进度。
            </p>
          )}
        </StudioPanel>

        <div ref={templatesRef} className="scroll-mt-6">
          <StudioPanel className="p-5">
            <div className="flex items-center gap-2">
              <Clapperboard className="h-4 w-4 text-[var(--studio-dim)]" />
              <h2 className="text-base font-semibold text-[var(--studio-text)]">预设流水线</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
              一键把示例台词、数字人路线和配音音色填好并跳到数字人页。会覆盖当前台词，
              套餐、已用积分和配音引擎设置保留。
            </p>
            <div className="mt-4 grid gap-3 lg:grid-cols-3">
              {PIPELINE_TEMPLATES.map((template) => (
                <div
                  key={template.id}
                  className="flex min-w-0 flex-col rounded-[0.75rem] border border-white/[0.08] bg-black/20 p-4"
                >
                  <h3 className="text-sm font-semibold text-[var(--studio-text)]">
                    {template.label}
                  </h3>
                  <p className="mt-1 flex-1 text-xs leading-5 text-[var(--studio-muted)]">
                    {template.description}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleApplyTemplate(template.id)}
                    className="studio-button studio-button-secondary mt-4 self-start px-3 py-1.5 text-xs"
                  >
                    用这条开工
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-[var(--studio-dim)]">
              <ListOrdered className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              模型会商品化，护城河是这条流水线本身：意图封装好、角色资产留得住、声音和画面对得齐、
              发布有队列。每个工具只做一段，串起来才是产品。
            </p>
          </StudioPanel>
        </div>
      </div>
    </StudioPage>
  );
}
