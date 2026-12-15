import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';

import { FlowlineMark } from '../../../components/studio/FlowlineBrand.tsx';
import { TechIcon, techIcon, type TechIconComponent } from '../../../components/studio/TechIcons.tsx';
import { STAGE_TECH_ICON_BY_ID } from '../../../components/studio/techIconPaths.ts';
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
import { PipelineConstellation } from './PipelineConstellation.tsx';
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
  icon: TechIconComponent;
}> = [
  {
    id: 'intent',
    label: '意图',
    description: '先说清这条视频要干嘛，台词就是意图的封装。去项目里开极速视频或创意项目。',
    target: 'home',
    icon: techIcon(STAGE_TECH_ICON_BY_ID.intent),
  },
  {
    id: 'casting',
    label: '选角',
    description: '谁出镜先定下来，再把这张脸锁死成能复用的资产。参考照从人像素材库挑，或用本人定妆照。',
    target: 'characterLock',
    icon: techIcon(STAGE_TECH_ICON_BY_ID.casting),
  },
  {
    id: 'visual',
    label: '画面',
    description: '数字人拆段算积分出画面。想自由编排镜头，去项目页从「无限画布」卡进入。',
    target: 'digitalHuman',
    icon: techIcon(STAGE_TECH_ICON_BY_ID.visual),
  },
  {
    id: 'voice',
    label: '声音',
    description: '同一份台词送到配音，拆句、字幕、任务包一次出，声音和画面对得上。',
    target: 'voiceStudio',
    icon: techIcon(STAGE_TECH_ICON_BY_ID.voice),
  },
  {
    id: 'edit',
    label: '成片',
    description: '片段进成片台本地拼剪：排序、掐头去尾、混配音，浏览器里直接导出 MP4。',
    target: 'finalCut',
    icon: techIcon(STAGE_TECH_ICON_BY_ID.edit),
  },
  {
    id: 'publish',
    label: '发布',
    description: '发布台生成四平台标题、标签与 AI 声明，复制去发布。分发是流水线的最后一公里。',
    target: 'publishDesk',
    icon: techIcon(STAGE_TECH_ICON_BY_ID.publish),
  },
];

const STATUS_LABEL: Record<PipelineStageStatus, string> = {
  empty: '未开始',
  ready: '进行中',
  done: '已就绪',
};

/** Fjord washes for the three preset cards, lightening across the row,
 *  each with a faint amber tail-light. */
/* Three preset colour domains: fire / dusk / gold, washes stay quiet. */
const TEMPLATE_WASHES = [
  'linear-gradient(135deg, color-mix(in srgb, var(--studio-ember) 30%, transparent), transparent 58%, color-mix(in srgb, var(--studio-gold) 18%, transparent))',
  'linear-gradient(135deg, color-mix(in srgb, var(--studio-dusk) 30%, transparent), transparent 58%, color-mix(in srgb, var(--studio-ember) 16%, transparent))',
  'linear-gradient(135deg, color-mix(in srgb, var(--studio-gold) 32%, transparent), transparent 58%, color-mix(in srgb, var(--studio-ember) 14%, transparent))',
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
  const [idea, setIdea] = useState<string>(() => {
    try { return window.localStorage.getItem('oneflow-director-idea') ?? ''; } catch { return ''; }
  });
  const handleStartDirecting = () => {
    try { window.localStorage.setItem('oneflow-director-idea', idea.trim()); } catch { /* 本机保存失败不挡开工 */ }
    onNavigate('home');
  };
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
    <StudioPage className="studio-page-wide solar-page">
      <div className="solar-desk">
        {/* V15 手机宪法 P0: 品牌口号 / 意图输入 / 开始导演同屏。
            V16 太阳引擎: B 太阳工坊外表 + A 意图宇宙内核 + C 动能控制。 */}
        <section className="director-brand-band cosmic-stage solar-hero nop-hero" aria-label="导演台">
          {/* V17 NOP 紫 VI: 自绘毛笔圆环 + 斜切闪电, 复刻 VI 笔触感 */}
          <svg className="nop-enso" viewBox="0 0 200 200" aria-hidden="true">
            <defs>
              <linearGradient id="nop-enso-grad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#B8AEEB" />
                <stop offset="55%" stopColor="#9D8EF3" />
                <stop offset="100%" stopColor="#7438FF" />
              </linearGradient>
            </defs>
            {/* V17.1 毛笔感: 多层断笔虚线叠加, 粗粝不光滑 */}
            <path
              d="M168 62 A74 74 0 1 0 172 118"
              fill="none" stroke="url(#nop-enso-grad)" strokeWidth="21"
              strokeLinecap="round" strokeDasharray="96 7 54 11 130 5 38 13 88 9"
              opacity="0.55"
            />
            <path
              d="M166 60 A75 75 0 1 0 174 120"
              fill="none" stroke="url(#nop-enso-grad)" strokeWidth="13"
              strokeLinecap="round" strokeDasharray="150 9 70 6 110 12 44 7"
              opacity="0.85"
            />
            <path
              d="M170 66 A72 72 0 1 0 170 114"
              fill="none" stroke="#B8AEEB" strokeWidth="5"
              strokeLinecap="round" strokeDasharray="60 14 90 8 40 16 120 10"
              opacity="0.7"
            />
            <circle cx="176" cy="96" r="3.2" fill="#9D8EF3" opacity="0.8" />
            <circle cx="52" cy="156" r="2.4" fill="#B8AEEB" opacity="0.7" />
            <circle cx="158" cy="44" r="2" fill="#9D8EF3" opacity="0.75" />
            <path
              d="M186 34 L38 168 L62 172 L196 58 Z"
              fill="url(#nop-enso-grad)" opacity="0.95"
            />
          </svg>
          <span className="nop-no" aria-hidden="true">NO.00888</span>
          <p className="cosmic-stage-eyebrow solar-eyebrow">ONEFLOW · POWERED BY NOP</p>
          <h1 className="cosmic-stage-title solar-title">让灵感，成为电影。</h1>
          <p className="cosmic-stage-sub solar-sub">一句话，一条片。</p>
        </section>

        <div className="solar-composer">
          <label className="solar-composer-label" htmlFor="solar-intent-input">
            你的电影意图
          </label>
          <textarea
            id="solar-intent-input"
            value={idea}
            onChange={(event) => setIdea(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                handleStartDirecting();
              }
            }}
            placeholder="例如：红风衣女孩走进火星日落，15 秒英文带货…"
            aria-label="输入你的电影灵感"
            rows={2}
            className="cosmic-stage-input solar-intent-input"
          />
          <p className="solar-composer-hint">不用先选模型，NOP 为你的意图寻找执行路径。</p>
        </div>

        <button
          type="button"
          onClick={handleStartDirecting}
          className="studio-button studio-button-primary cosmic-stage-cta solar-cta"
        >
          开始导演
          <TechIcon name="arrowEast" className="h-4 w-4" />
        </button>

        {/* P1: NOP 状态条, 真实计数, 不模拟执行 */}
        <div className="solar-nop-status" role="status">
          <span className="solar-nop-core" aria-hidden="true" />
          <span className="solar-nop-label">
            NOP CORE · {idea.trim() ? '意图已就绪，待你确认' : '等待意图'}
          </span>
          <span className="solar-nop-counts">
            项目 {projectCount} · 队列 {queueCount} · 清单 {summary.checklistDone}/{summary.checklistTotal}
          </span>
        </div>

        {/* P1: 六阶段等宽轨道 (手机), 桌面用下方星球轨道地图 */}
        <div className="solar-stage-head">
          <h2>六幕创作</h2>
          <span>DIRECTOR / 0{summary.checklistDone} · {summary.routeLabel}</span>
        </div>
        <nav className="solar-stage-track" aria-label="六阶段创作">
          {STAGE_META.map((stage, index) => (
            <button
              key={stage.id}
              type="button"
              onClick={() => onNavigate(stage.target)}
              aria-current={trail[index].isCurrent ? 'step' : undefined}
              className={cx(
                'solar-stage-item',
                trail[index].isCurrent && 'is-current',
                summary.stageStatus[stage.id] === 'done' && 'is-done',
              )}
            >
              <span className="solar-stage-orb" aria-hidden="true" />
              <span className="solar-stage-no">{String(index + 1).padStart(2, '0')}</span>
              <span className="solar-stage-label">{stage.label}</span>
            </button>
          ))}
        </nav>

        {/* P2: 高频快捷工具 */}
        <div className="cosmic-stage-tools solar-quick-tools">
          <button type="button" onClick={() => onNavigate('inspirationBlindbox')} className="cosmic-stage-tool solar-quick-card">
            <strong>灵感盲盒</strong>
            <span>没想法先抽一个</span>
          </button>
          <button type="button" onClick={() => onNavigate('ugcRemake')} className="cosmic-stage-tool solar-quick-card">
            <strong>爆款复刻台</strong>
            <span>锁分镜换钩子</span>
          </button>
        </div>

        {/* P3: 片场监视器移出手机首屏, 真实进度保留 */}
        <aside className="cosmic-monitor solar-monitor" aria-label="片场监视器">
          <p className="cosmic-monitor-eyebrow">片场监视器 · 真实进度</p>
          <div className="cosmic-monitor-grid">
            <div><strong><AnimatedNumber value={projectCount} /></strong><span>创作项目</span></div>
            <div><strong><AnimatedNumber value={queueCount} /></strong><span>任务队列</span></div>
            <div><strong><AnimatedNumber value={summary.checklistDone} suffix={`/${summary.checklistTotal}`} /></strong><span>制作清单</span></div>
            <div><strong>{summary.routeLabel}</strong><span>当前路线</span></div>
          </div>
          <p className="cosmic-monitor-next">下一步：{approvalCard.title}</p>
        </aside>

        <div className="solar-constellation-wrap">
        <PipelineConstellation
          stages={STAGE_META.map((stage, index) => ({
            ...stage,
            status: summary.stageStatus[stage.id],
            trailStatus: trail[index].status,
            detail: trail[index].detail,
            blocker: trail[index].blocker,
          }))}
          onNavigate={onNavigate}
        />
        </div>

        <StudioPanel
          className="approval-live cosmos-quest-main border-l-[3px] border-l-[var(--studio-signal)] p-5"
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
                  主线任务 · MAIN QUEST · 待你批准
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[var(--studio-text)]">
                  {approvalCard.title}
                </h2>
                <p className="mt-1 text-sm leading-6 text-[var(--studio-muted)]">
                  {approvalCard.why}
                </p>
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium tabular-nums text-[var(--studio-text)]">
                  <TechIcon name="coins" className="h-3.5 w-3.5 shrink-0 text-[var(--studio-signal)]" />
                  预计消耗：{approvalCard.costLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={handleNextStep}
                className="studio-button studio-button-primary min-h-[44px] shrink-0"
              >
                {approvalCard.actionLabel}
                <TechIcon name="arrowEast" className="h-4 w-4" />
              </button>
            </motion.div>
          </AnimatePresence>
          <div className="mt-4 border-t border-[var(--studio-border)] pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--studio-text)]">
                <TechIcon name="gauge" className="h-3.5 w-3.5 text-[var(--studio-dim)]" />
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
                    ? 'agent-live-card border-[color-mix(in_srgb,var(--studio-signal)_55%,transparent)]'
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
                    <Icon className="h-6 w-6" frame active={trailStage.isCurrent} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--studio-text)]">
                    {stage.label}
                  </span>
                  <TechIcon name="arrowEast" className="h-4 w-4 shrink-0 text-[var(--studio-dim)] transition-transform duration-200 ease-out group-hover:translate-x-1 group-hover:text-[var(--studio-text)]" />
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
                    <TechIcon name="alertScan" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    {trailStage.blocker}
                  </span>
                ) : null}
              </motion.button>
            );
          })}
        </div>

        <StudioPanel className="p-5">
          <div className="flex items-center gap-2">
            <TechIcon name="storyboard" className="h-4 w-4 text-[var(--studio-dim)]" />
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
            <TechIcon name="branch" className="h-4 w-4 text-[var(--studio-dim)]" />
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
                  <TechIcon name="arrowEast" className="h-4 w-4 shrink-0 text-[var(--studio-signal)]" />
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
              <TechIcon name="clapper" className="h-4 w-4 text-[var(--studio-dim)]" />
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
                          <TechIcon name="checkHex" className="h-3.5 w-3.5" />
                          已填好，正在打开…
                        </>
                      ) : (
                        <>
                          用这条开工
                          <TechIcon name="arrowEast" className="h-3.5 w-3.5" />
                        </>
                      )}
                    </button>
                  </motion.div>
                );
              })}
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-[var(--studio-dim)]">
              <TechIcon name="queue" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              模型会商品化，护城河是这条流水线本身：意图封装好、角色资产留得住、声音和画面对得齐、
              发布有队列。每个工具只做一段，串起来才是产品。
            </p>
          </StudioPanel>
        </div>
      </div>
    </StudioPage>
  );
}
