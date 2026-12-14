import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  AudioLines,
  Check,
  Clapperboard,
  Coins,
  Film,
  Gauge,
  GitBranch,
  Lightbulb,
  ListOrdered,
  OctagonAlert,
  PersonStanding,
  Rocket,
  Scissors,
  Users,
  type LucideIcon,
} from 'lucide-react';

import { FlowlineMark } from '../../../components/studio/FlowlineBrand.tsx';
import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  CHARACTER_LOCK_STORAGE_KEY,
  DIGITAL_HUMAN_STORAGE_KEY,
  PIPELINE_TEMPLATES,
  VOICE_STUDIO_STORAGE_KEY,
  applyPipelineTemplate,
  parseCharacterLockPlan,
  parseDigitalHumanPlan,
  parseVoicePlan,
  recommendNextStep,
  summarizePipeline,
  type CharacterLockPlanState,
  type DigitalHumanPlanState,
  type PipelineStageId,
  type PipelineStageStatus,
  type PipelineTargetView,
  type VoicePlanState,
} from '../utils/pipelinePlan.ts';
import {
  AUTONOMY_OPTIONS,
  AUTONOMY_STORAGE_KEY,
  TRAIL_STATUS_LABEL,
  buildAgentHandoffs,
  buildApprovalCard,
  deriveAgentTrail,
  parseAutonomyLevel,
  type AutonomyLevel,
  type TrailStageStatus,
} from '../utils/agentTrail.ts';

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

function loadPlans(): {
  digital: DigitalHumanPlanState;
  voice: VoicePlanState;
  characterLock: CharacterLockPlanState;
} {
  return {
    digital: readPlan(DIGITAL_HUMAN_STORAGE_KEY, parseDigitalHumanPlan, parseDigitalHumanPlan(null)),
    voice: readPlan(VOICE_STUDIO_STORAGE_KEY, parseVoicePlan, parseVoicePlan(null)),
    characterLock: readPlan(
      CHARACTER_LOCK_STORAGE_KEY,
      parseCharacterLockPlan,
      parseCharacterLockPlan(null),
    ),
  };
}

/** 关键数字滚动：状态变化时数字滚到新值；减少动效时直接显示。 */
function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const prefersReducedMotion = useReducedMotion();
  const motionValue = useMotionValue(prefersReducedMotion ? value : 0);
  const rounded = useTransform(motionValue, (latest) => `${Math.round(latest)}${suffix}`);
  const [display, setDisplay] = useState(`${prefersReducedMotion ? value : 0}${suffix}`);

  useEffect(() => {
    if (prefersReducedMotion) {
      motionValue.set(value);
      setDisplay(`${value}${suffix}`);
      return;
    }
    const controls = animate(motionValue, value, { duration: 0.6, ease: 'easeOut' });
    const unsubscribe = rounded.on('change', (latest) => setDisplay(latest));
    return () => {
      controls.stop();
      unsubscribe();
    };
  }, [value, suffix, prefersReducedMotion, motionValue, rounded]);

  return <span className="tabular-nums">{display}</span>;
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
    description: '谁出镜先定下来，再把这张脸锁死成能复用的资产。参考照从人像素材库挑，或用本人定妆照。',
    target: 'characterLock',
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
    description: '片段进成片台本地拼剪：排序、掐头去尾、混配音，浏览器里直接导出 MP4。',
    target: 'finalCut',
    icon: Scissors,
  },
  {
    id: 'publish',
    label: '发布',
    description: '发布台生成四平台标题、标签与 AI 声明，复制去发布。分发是流水线的最后一公里。',
    target: 'publishDesk',
    icon: Rocket,
  },
];

const STATUS_LABEL: Record<PipelineStageStatus, string> = {
  empty: '未开始',
  ready: '进行中',
  done: '已就绪',
};

/** Node centres on the 600-wide flowline; x positions double as the
 *  centres of a 6-column label grid underneath (8.3% / 25% / … / 91.7%). */
const FLOWLINE_NODES: Array<{ x: number; y: number }> = [
  { x: 50, y: 36 },
  { x: 150, y: 24 },
  { x: 250, y: 40 },
  { x: 350, y: 24 },
  { x: 450, y: 40 },
  { x: 550, y: 30 },
];

const FLOWLINE_PATH =
  'M14 40 C30 40, 40 38, 50 36 C84 29, 116 22, 150 24 C184 26, 216 38, 250 40 ' +
  'C284 42, 316 26, 350 24 C384 22, 416 38, 450 40 C484 42, 516 33, 550 30 ' +
  'C564 29, 576 29, 586 30';

function FlowlineProgress({
  stageStatus,
}: {
  stageStatus: Record<PipelineStageId, PipelineStageStatus>;
}) {
  const doneCount = STAGE_META.filter((stage) => stageStatus[stage.id] === 'done').length;
  return (
    <div
      role="img"
      aria-label={`流水线进度：六个阶段中 ${doneCount} 个已就绪。${STAGE_META.map(
        (stage) => `${stage.label}${STATUS_LABEL[stageStatus[stage.id]]}`,
      ).join('，')}`}
    >
      <svg viewBox="0 0 600 56" className="h-auto w-full" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="director-flowline-gradient" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--studio-fjord)" />
            <stop offset="42%" stopColor="var(--studio-dusk)" />
            <stop offset="74%" stopColor="var(--studio-ember)" />
            <stop offset="100%" stopColor="var(--studio-gold)" />
          </linearGradient>
        </defs>
        <path
          d={FLOWLINE_PATH}
          fill="none"
          stroke="var(--studio-border-strong)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d={FLOWLINE_PATH}
          fill="none"
          stroke="url(#director-flowline-gradient)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray="5 7"
          className="flowline-animated-line"
        />
        {STAGE_META.map((stage, index) => {
          const node = FLOWLINE_NODES[index];
          const status = stageStatus[stage.id];
          return (
            <g key={stage.id}>
              {status !== 'empty' ? (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="12"
                  fill={
                    status === 'done'
                      ? 'var(--studio-signal)'
                      : 'var(--studio-mist)'
                  }
                  opacity="0.18"
                />
              ) : null}
              <circle
                cx={node.x}
                cy={node.y}
                r="7"
                fill={
                  status === 'done'
                    ? 'var(--studio-signal)'
                    : status === 'ready'
                      ? 'var(--studio-mist)'
                      : 'var(--studio-surface-contrast)'
                }
                stroke={
                  status === 'done'
                    ? 'var(--studio-signal)'
                    : status === 'ready'
                      ? 'var(--studio-fjord)'
                      : 'var(--studio-dim)'
                }
                strokeWidth="2"
              />
              {status === 'done' ? (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="2.4"
                  fill="var(--studio-signal-ink)"
                />
              ) : status === 'ready' ? (
                <circle cx={node.x} cy={node.y} r="2.4" fill="var(--studio-fjord)" />
              ) : null}
            </g>
          );
        })}
      </svg>
      <div className="grid grid-cols-6" aria-hidden="true">
        {STAGE_META.map((stage) => {
          const status = stageStatus[stage.id];
          return (
            <span
              key={stage.id}
              className={cx(
                'truncate text-center text-[11px] font-medium',
                status === 'done'
                  ? 'text-[var(--studio-text)]'
                  : status === 'ready'
                    ? 'text-[var(--studio-muted)]'
                    : 'text-[var(--studio-dim)]',
              )}
            >
              {stage.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Fjord washes for the three preset cards, lightening across the row,
 *  each with a faint amber tail-light. */
/* Three preset colour domains: fire / dusk / gold, washes stay quiet. */
const TEMPLATE_WASHES = [
  'linear-gradient(135deg, color-mix(in srgb, var(--studio-ember) 16%, transparent), transparent 58%, color-mix(in srgb, var(--studio-gold) 10%, transparent))',
  'linear-gradient(135deg, color-mix(in srgb, var(--studio-dusk) 16%, transparent), transparent 58%, color-mix(in srgb, var(--studio-ember) 8%, transparent))',
  'linear-gradient(135deg, color-mix(in srgb, var(--studio-gold) 18%, transparent), transparent 58%, color-mix(in srgb, var(--studio-ember) 7%, transparent))',
];

export default function DirectorDeskWorkspace({
  projectCount,
  queueCount,
  onNavigate,
}: DirectorDeskWorkspaceProps) {
  const [plans, setPlans] = useState(loadPlans);
  const [autonomy, setAutonomy] = useState<AutonomyLevel>(() => {
    try {
      return parseAutonomyLevel(window.localStorage.getItem(AUTONOMY_STORAGE_KEY));
    } catch {
      return 'manual';
    }
  });
  const [applyingTemplateId, setApplyingTemplateId] = useState<string | null>(null);
  const templatesRef = useRef<HTMLDivElement | null>(null);
  const applyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(
    () => () => {
      if (applyTimerRef.current) {
        clearTimeout(applyTimerRef.current);
      }
    },
    [],
  );

  const summary = useMemo(
    () => summarizePipeline({ ...plans, projectCount, queueCount }),
    [plans, projectCount, queueCount],
  );
  const nextStep = useMemo(() => recommendNextStep(summary), [summary]);
  const trail = useMemo(
    () => deriveAgentTrail({ summary, projectCount, queueCount }),
    [summary, projectCount, queueCount],
  );
  const approvalCard = useMemo(() => buildApprovalCard(summary, nextStep), [summary, nextStep]);
  const handoffs = useMemo(
    () => buildAgentHandoffs({ summary, ...plans, projectCount, queueCount }),
    [summary, plans, projectCount, queueCount],
  );
  const hasAnyScript = summary.hasDigitalScript || summary.hasVoiceScript;

  const handleAutonomyChange = (level: AutonomyLevel) => {
    setAutonomy(level);
    try {
      window.localStorage.setItem(AUTONOMY_STORAGE_KEY, level);
    } catch {
      // localStorage 不可用时只保留内存状态。
    }
  };

  const handleNextStep = () => {
    if (nextStep.targetView === 'directorDesk') {
      templatesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    onNavigate(nextStep.targetView);
  };

  const handleApplyTemplate = (templateId: string) => {
    if (applyingTemplateId) {
      return;
    }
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
    setPlans((prev) => ({ ...prev, ...next }));
    // Brief success state before navigating, so the fill is visible and
    // double-clicks cannot re-apply.
    setApplyingTemplateId(templateId);
    applyTimerRef.current = setTimeout(() => {
      onNavigate('digitalHuman');
    }, 450);
  };

  const progressStats: Array<{
    label: string;
    value: number;
    suffix: string;
    prefix?: string;
    hint: string;
  }> = hasAnyScript
    ? [
        {
          label: '数字人段数',
          value: summary.digitalSegmentCount,
          suffix: ' 段',
          hint: `${summary.routeLabel} · 约 ${summary.digitalDurationSeconds} 秒`,
        },
        {
          label: 'Flow 积分估算',
          value: summary.flowCredits,
          prefix: '约 ',
          suffix: '',
          hint: summary.creditsEnough
            ? summary.colabUnits > 0
              ? `积分够 · Colab 约 ${summary.colabUnits} 单元`
              : '积分够 · 不用 Colab'
            : `还差 ${summary.creditsShortfall} 积分`,
        },
        {
          label: '配音句数',
          value: summary.voiceSegmentCount,
          suffix: ' 句',
          hint: `${summary.voicePresetLabel} · 约 ${summary.voiceDurationSeconds.toFixed(0)} 秒`,
        },
        {
          label: '制作清单',
          value: summary.checklistDone,
          suffix: `/${summary.checklistTotal}`,
          hint: summary.characterName ? `角色：${summary.characterName}` : '角色还没定名',
        },
      ]
    : [];

  return (
    <StudioPage className="studio-page-wide">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <p className="flowline-eyebrow font-mono text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--studio-dim)]">
              OneFlow · Flowline
            </p>
            <h1 className="studio-page-title mt-2">一句话，一条片。</h1>
            <div aria-hidden="true" className="mt-4 h-[3px] w-24 rounded-full" style={{ background: 'var(--studio-gradient-sunset)' }} />
            <p
              className="mt-1 font-mono text-[11px] uppercase text-[var(--studio-dim)]"
              style={{ letterSpacing: '0.22em' }}
            >
              One sentence. One film.
            </p>
            <p className="studio-page-description mt-3">
              导演台：一条视频从想法到发布就这一条流水线：意图 → 选角 → 画面 → 声音 →
              成片 → 发布。工具都挂在这条线上，点任意阶段直达，不用在侧边栏里猜先干嘛。
            </p>
          </div>
          <FlowlineMark
            size={96}
            className="mt-2 hidden shrink-0 text-[color-mix(in_srgb,var(--studio-mist)_70%,var(--studio-fjord))] sm:block"
          />
        </div>

        <StudioPanel className="px-5 pb-4 pt-5" tone="soft">
          <FlowlineProgress stageStatus={summary.stageStatus} />
        </StudioPanel>

        <StudioPanel
          className="border-l-[3px] border-l-[var(--studio-signal)] p-5"
          tone="soft"
          style={{
            backgroundImage:
              'linear-gradient(115deg, color-mix(in srgb, var(--studio-fjord) 16%, transparent), transparent 58%, color-mix(in srgb, var(--studio-signal) 9%, transparent))',
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={approvalCard.id}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div className="min-w-0 max-w-2xl">
                <p className="flowline-eyebrow font-mono text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--studio-dim)]">
                  待你批准 · Approval
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[var(--studio-text)]">
                  {approvalCard.title}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">
                  {approvalCard.why}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium tabular-nums text-[var(--studio-text)]">
                  <Coins className="h-3.5 w-3.5 shrink-0 text-[var(--studio-signal)]" />
                  预计消耗：{approvalCard.costLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNextStep}
                className="studio-button studio-button-primary min-h-[44px] shrink-0"
              >
                {approvalCard.actionLabel}
                <ArrowRight className="h-4 w-4" />
              </button>
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 border-t border-[var(--studio-border)] pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--studio-text)]">
                <Gauge className="h-3.5 w-3.5 text-[var(--studio-dim)]" />
                自动程度
              </span>
              <div
                role="radiogroup"
                aria-label="自动程度"
                className="flex flex-wrap gap-1 rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-1"
              >
                {AUTONOMY_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={autonomy === option.id}
                    onClick={() => handleAutonomyChange(option.id)}
                    className={cx(
                      'relative min-h-[40px] rounded-full px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-signal)]',
                      autonomy === option.id
                        ? 'text-[var(--studio-signal-ink)]'
                        : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
                    )}
                  >
                    {autonomy === option.id ? (
                      <motion.span
                        layoutId="autonomy-dial-thumb"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 34 }
                        }
                        className="absolute inset-0 rounded-full bg-[var(--studio-signal)]"
                      />
                    ) : null}
                    <span className="relative">
                      {option.label}
                      {option.reserved ? ' · 预留' : ''}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-xs leading-5 text-[var(--studio-dim)]">
              {AUTONOMY_OPTIONS.find((option) => option.id === autonomy)?.description}
            </p>
          </div>
        </StudioPanel>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {STAGE_META.map((stage, index) => {
            const Icon = stage.icon;
            const trailStage = trail[index];
            const status: TrailStageStatus = trailStage.status;
            return (
              <motion.button
                key={stage.id}
                type="button"
                onClick={() => onNavigate(stage.target)}
                layout={!prefersReducedMotion}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.04, ease: 'easeOut' }}
                whileHover={prefersReducedMotion ? undefined : { y: -2 }}
                whileTap={prefersReducedMotion ? undefined : { scale: 0.98 }}
                className={cx(
                  'group min-h-[44px] min-w-0 rounded-[var(--studio-radius-card,16px)] border bg-[var(--studio-surface-soft)] p-4 text-left transition-[border-color,box-shadow] duration-200 ease-out hover:border-[color-mix(in_srgb,var(--studio-mist)_42%,transparent)] hover:shadow-[var(--studio-shadow)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-signal)]',
                  trailStage.isCurrent
                    ? 'border-[color-mix(in_srgb,var(--studio-signal)_55%,transparent)]'
                    : 'border-[var(--studio-border)]',
                )}
              >
                <span className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--studio-dim)]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span
                    className={cx(
                      'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      status === 'done'
                        ? 'border-[var(--studio-signal)] bg-[var(--studio-signal)] text-[var(--studio-signal-ink)]'
                        : status === 'blocked'
                          ? 'border-[var(--studio-signal)] bg-transparent text-[var(--studio-signal)]'
                          : status === 'active'
                            ? 'border-[color-mix(in_srgb,var(--studio-mist)_48%,transparent)] bg-[color-mix(in_srgb,var(--studio-mist)_16%,transparent)] text-[var(--studio-text)]'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-dim)]',
                    )}
                  >
                    {TRAIL_STATUS_LABEL[status]}{trailStage.isCurrent ? ' · 当前' : ''}
                  </span>
                </span>
                <span className="mt-3 flex items-center gap-2.5">
                  <span
                    className={cx(
                      'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border transition-colors',
                      status === 'done' || status === 'blocked'
                        ? 'border-[color-mix(in_srgb,var(--studio-signal)_45%,transparent)] bg-[color-mix(in_srgb,var(--studio-signal)_14%,transparent)] text-[var(--studio-text)]'
                        : status === 'active'
                          ? 'border-[color-mix(in_srgb,var(--studio-mist)_40%,transparent)] bg-[color-mix(in_srgb,var(--studio-fjord)_16%,transparent)] text-[var(--studio-text)]'
                          : 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-dim)] group-hover:text-[var(--studio-text)]',
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--studio-text)]">
                    {stage.label}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--studio-dim)] transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:text-[var(--studio-text)]" />
                </span>
                <span className="mt-2 block text-xs leading-5 text-[var(--studio-muted)]">
                  {stage.description}
                </span>
                <motion.span
                  layout={!prefersReducedMotion}
                  className="mt-2 block border-t border-[var(--studio-border)] pt-2 text-xs font-medium leading-5 text-[var(--studio-text)]"
                >
                  {trailStage.detail}
                </motion.span>
                {trailStage.blocker ? (
                  <span className="mt-1.5 flex items-start gap-1.5 text-xs leading-5 text-[var(--studio-signal)]">
                    <OctagonAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {trailStage.blocker}
                  </span>
                ) : null}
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
                    className="min-w-0 rounded-[var(--studio-radius-card,16px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3.5"
                  >
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--studio-dim)]">
                      {stat.label}
                    </div>
                    <div className="mt-1 truncate text-xl font-bold tabular-nums text-[var(--studio-text)]">
                      {stat.prefix ?? ''}
                      <AnimatedNumber value={stat.value} suffix={stat.suffix} />
                    </div>
                    <div className="mt-0.5 truncate text-[11px] tabular-nums text-[var(--studio-muted)]">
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

        <StudioPanel className="p-5">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[var(--studio-dim)]" />
            <h2 className="text-base font-semibold text-[var(--studio-text)]">工具交接链</h2>
          </div>
          <p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">
            每一步交接传了什么、还缺什么，一眼看清。数据只读你本机已保存的计划，不编造进度。
          </p>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {handoffs.map((handoff, index) => (
              <motion.div
                key={handoff.id}
                layout={!prefersReducedMotion}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: index * 0.05, ease: 'easeOut' }}
                className={cx(
                  'relative min-w-0 rounded-[var(--studio-radius-card,16px)] border bg-[var(--studio-surface-soft)] p-4',
                  handoff.status === 'blocked'
                    ? 'border-[color-mix(in_srgb,var(--studio-signal)_55%,transparent)]'
                    : 'border-[var(--studio-border)]',
                )}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
                  <span>{handoff.fromLabel}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--studio-signal)]" />
                  <span>{handoff.toLabel}</span>
                  <span
                    className={cx(
                      'ml-auto shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                      handoff.status === 'done'
                        ? 'border-[var(--studio-signal)] bg-[var(--studio-signal)] text-[var(--studio-signal-ink)]'
                        : handoff.status === 'blocked'
                          ? 'border-[var(--studio-signal)] text-[var(--studio-signal)]'
                          : 'border-[var(--studio-border)] text-[var(--studio-dim)]',
                    )}
                  >
                    {handoff.status === 'done' ? '已交接' : handoff.status === 'blocked' ? '卡住' : '待交接'}
                  </span>
                </div>
                <p className="mt-2.5 text-xs leading-5 tabular-nums text-[var(--studio-text)]">
                  传了：{handoff.transferred}
                </p>
                <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
                  还缺：{handoff.missing}
                </p>
              </motion.div>
            ))}
          </div>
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
              {PIPELINE_TEMPLATES.map((template, index) => {
                const isApplying = applyingTemplateId === template.id;
                return (
                  <motion.div
                    key={template.id}
                    whileHover={prefersReducedMotion ? undefined : { y: -3 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    style={{ backgroundImage: TEMPLATE_WASHES[index % TEMPLATE_WASHES.length] }}
                    className="relative flex min-w-0 flex-col overflow-hidden rounded-[var(--studio-radius-card,16px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-4 transition-shadow duration-200 ease-out hover:shadow-[var(--studio-shadow)]"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-1 top-1 select-none font-mono text-6xl font-bold leading-none text-[var(--studio-fjord)] opacity-[0.10]"
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 className="relative text-sm font-semibold text-[var(--studio-text)]">
                      {template.label}
                    </h3>
                    <p className="relative mt-1 flex-1 text-xs leading-5 text-[var(--studio-muted)]">
                      {template.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleApplyTemplate(template.id)}
                      disabled={applyingTemplateId !== null}
                      aria-live="polite"
                      className={cx(
                        'studio-button relative mt-4 self-start px-3 py-1.5 text-xs disabled:cursor-default',
                        isApplying
                          ? 'border-[var(--studio-signal)] bg-[var(--studio-signal)] font-semibold text-[var(--studio-signal-ink)]'
                          : 'studio-button-secondary disabled:opacity-50',
                      )}
                    >
                      {isApplying ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          已填好，正在打开…
                        </>
                      ) : (
                        <>
                          用这条开工
                          <ArrowRight className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </motion.div>
                );
              })}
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
