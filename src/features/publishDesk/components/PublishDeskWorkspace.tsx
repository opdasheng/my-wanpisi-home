import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlignLeft,
  ArrowLeft,
  Check,
  Copy,
  FileDown,
  Hash,
  ListChecks,
  Package,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Type,
} from 'lucide-react';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  buildProductionPackMarkdown,
  splitScript,
} from '../../digitalHuman/utils/digitalHumanPlan.ts';
import {
  DIGITAL_HUMAN_STORAGE_KEY,
  VOICE_STUDIO_STORAGE_KEY,
  parseDigitalHumanPlan,
  parseVoicePlan,
  type DigitalHumanPlanState,
  type VoicePlanState,
} from '../../directorDesk/utils/pipelinePlan.ts';
import {
  buildSrt,
  buildVoiceSegments,
  getVoicePreset,
} from '../../voiceStudio/utils/voicePlan.ts';
import {
  PUBLISH_PLATFORMS,
  buildProductionZipEntries,
  buildPublishPackMarkdown,
  buildPublishPlan,
  cleanScript,
  selectInitialScript,
  type PublishPack,
  type PublishPlatformId,
  type ScriptSource,
} from '../utils/publishPlan.ts';

type PublishDeskWorkspaceProps = {
  onBack?: () => void;
};

type LoadedPlans = {
  digital: DigitalHumanPlanState;
  voice: VoicePlanState;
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

function loadPlans(): LoadedPlans {
  return {
    digital: readPlan(
      DIGITAL_HUMAN_STORAGE_KEY,
      parseDigitalHumanPlan,
      parseDigitalHumanPlan(null),
    ),
    voice: readPlan(VOICE_STUDIO_STORAGE_KEY, parseVoicePlan, parseVoicePlan(null)),
  };
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function downloadTextFile(filename: string, text: string, type: string) {
  downloadBlob(filename, new Blob([text], { type }));
}

function CopyButton({
  copyKey,
  copiedKey,
  onCopy,
  label = '复制',
  disabled = false,
}: {
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string) => void;
  label?: string;
  disabled?: boolean;
}) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey)}
      disabled={disabled}
      aria-live="polite"
      className={cx(
        'studio-button studio-button-secondary min-h-11 shrink-0 px-3 py-1.5 text-xs',
        copied &&
        'border-[var(--studio-signal,#FFB454)] bg-[color-mix(in_srgb,var(--studio-signal,#FFB454)_16%,transparent)] font-semibold text-[var(--studio-text)]',
      )}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? '已复制' : label}
    </button>
  );
}

function SectionHeader({
  icon: Icon,
  title,
  copyKey,
  copiedKey,
  onCopy,
  copyDisabled = false,
}: {
  icon: typeof Type;
  title: string;
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string) => void;
  copyDisabled?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3">
      <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
        <Icon className="h-4 w-4 shrink-0 text-[var(--studio-dim)]" />
        <span className="truncate">{title}</span>
      </h3>
      <CopyButton
        copyKey={copyKey}
        copiedKey={copiedKey}
        onCopy={onCopy}
        disabled={copyDisabled}
      />
    </div>
  );
}

const SOURCE_LABEL: Record<ScriptSource | 'manual', string> = {
  digital: '来自数字人台词',
  voice: '来自配音台词',
  manual: '手动编辑',
  empty: '还没有台词',
};

export default function PublishDeskWorkspace({ onBack }: PublishDeskWorkspaceProps) {
  const [plans] = useState<LoadedPlans>(loadPlans);
  const initial = useMemo(
    () => selectInitialScript(plans.digital.script, plans.voice.script),
    [plans],
  );
  const [script, setScript] = useState(initial.script);
  const [source, setSource] = useState<ScriptSource | 'manual'>(initial.source);
  const [topicWords, setTopicWords] = useState('');
  const [activePlatformId, setActivePlatformId] = useState<PublishPlatformId>('tiktok');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [zipState, setZipState] = useState<'idle' | 'done' | 'error'>('idle');
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(
    () => () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    },
    [],
  );

  const plan = useMemo(
    () => buildPublishPlan({ script, topicWords }),
    [script, topicWords],
  );
  const activePack: PublishPack =
    plan.packs.find((pack) => pack.platformId === activePlatformId) ?? plan.packs[0];
  const publishMarkdown = useMemo(() => buildPublishPackMarkdown(plan), [plan]);

  const voiceSrt = useMemo(() => {
    if (!plans.voice.script.trim()) {
      return '';
    }
    const preset = getVoicePreset(plans.voice.presetId);
    const segments = buildVoiceSegments(plans.voice.script, {
      language: preset.language,
      speed: plans.voice.speed,
    });
    return buildSrt(segments);
  }, [plans.voice]);

  const digitalPackMarkdown = useMemo(() => {
    const packScript = plans.digital.script.trim() ? plans.digital.script : plan.script;
    return buildProductionPackMarkdown({
      brief: {
        characterName: plans.digital.characterName,
        scene: plans.digital.scene,
      },
      route: plans.digital.route,
      tierId: plans.digital.tierId,
      usedCredits: Number.parseInt(plans.digital.usedCredits, 10) || 0,
      script: packScript,
      segments: splitScript(packScript, plans.digital.route),
      checkedStepIds: plans.digital.checkedStepIds,
    });
  }, [plans.digital, plan.script]);

  const zipEntries = useMemo(
    () =>
      buildProductionZipEntries({
        publishMarkdown,
        srt: voiceSrt,
        digitalHumanMarkdown: digitalPackMarkdown,
        script: plan.script,
      }),
    [publishMarkdown, voiceSrt, digitalPackMarkdown, plan.script],
  );

  const copyTargets = useMemo<Record<string, string>>(() => {
    const targets: Record<string, string> = {
      'pack-all': activePack.copyText,
      description: activePack.description,
      hashtags: activePack.hashtagText,
      declaration: activePack.aiDeclaration.copyText,
      checklist: activePack.checklist.map((item) => `- [ ] ${item}`).join('\n'),
    };
    activePack.titles.forEach((title, index) => {
      targets[`title-${index}`] = title;
    });
    return targets;
  }, [activePack]);

  const handleCopy = async (key: string) => {
    const text = copyTargets[key];
    if (!text) {
      return;
    }
    if (await copyText(text)) {
      setCopyFailed(false);
      setCopiedKey(key);
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
    } else {
      setCopyFailed(true);
    }
  };

  const handleLoadScript = (nextSource: 'digital' | 'voice') => {
    const nextScript =
      nextSource === 'digital' ? plans.digital.script : plans.voice.script;
    if (!nextScript.trim()) {
      return;
    }
    setScript(nextScript);
    setSource(nextSource);
    setZipState('idle');
  };

  const handleDownloadZip = async () => {
    if (!plan.hasScript || zipping) {
      return;
    }
    setZipping(true);
    setZipState('idle');
    try {
      const { zipSync, strToU8 } = await import('fflate');
      const files: Record<string, Uint8Array> = {};
      for (const entry of zipEntries) {
        files[entry.name] = strToU8(entry.content);
      }
      const zipped = zipSync(files, { level: 6 });
      downloadBlob(
        'OneFlow制作包.zip',
        new Blob([zipped], { type: 'application/zip' }),
      );
      setZipState('done');
    } catch {
      setZipState('error');
    } finally {
      setZipping(false);
    }
  };

  const scriptCharCount = Array.from(cleanScript(script).replace(/\s+/g, '')).length;

  return (
    <StudioPage className="studio-page-wide">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <p className="flowline-eyebrow font-mono text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--studio-dim)]">
              PUBLISH DESK · 发布台
            </p>
            <h1 className="studio-page-title mt-2">发布台</h1>
            <p className="studio-page-description mt-3">
              成片前的最后一公里：台词进来，TikTok、抖音、小红书、YouTube Shorts
              四份发布包出去。标题、简介、话题标签、AI 声明和检查清单一次备齐。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onBack ? (
              <button
                type="button"
                onClick={onBack}
                className="studio-button studio-button-secondary min-h-11"
              >
                <ArrowLeft className="h-4 w-4" />
                返回导演台
              </button>
            ) : null}
            <button
              type="button"
              onClick={() =>
                downloadTextFile('发布包.md', publishMarkdown, 'text/markdown;charset=utf-8')
              }
              disabled={!plan.hasScript}
              className="studio-button studio-button-primary min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              导出发布包.md
            </button>
          </div>
        </div>

        <StudioPanel
          className="border-l-[3px] border-l-[var(--studio-signal,#FFB454)] p-4"
          tone="soft"
          style={{
            backgroundImage:
              'linear-gradient(115deg, color-mix(in srgb, var(--studio-fjord, #3A617E) 16%, transparent), transparent 58%, color-mix(in srgb, var(--studio-signal, #FFB454) 9%, transparent))',
          }}
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-dim)]">
              <Rocket className="h-4 w-4" />
            </span>
            <p className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
              <span className="font-semibold text-[var(--studio-text)]">
                不接平台 API、不自动发布。
              </span>
              这里按本地规则生成可复制的发布包，你复制去各平台粘贴发布；AI
              声明除了粘进简介，还要按每份包里的操作提醒在发布页手动标注。
              标题和标签是规则候选，不是流量承诺，发布前按账号风格再改一遍。
            </p>
          </div>
        </StudioPanel>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="min-w-0 space-y-6">
            <StudioPanel className="space-y-5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--studio-text)]">
                  <AlignLeft className="h-4 w-4 text-[var(--studio-dim)]" />
                  台词与主题词
                </h2>
                <span className="rounded-full border border-[color-mix(in_srgb,var(--studio-mist,#A3BED0)_40%,transparent)] bg-[color-mix(in_srgb,var(--studio-fjord,#3A617E)_16%,transparent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--studio-text)]">
                  {SOURCE_LABEL[source]}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleLoadScript('digital')}
                  disabled={!plans.digital.script.trim()}
                  className="studio-button studio-button-secondary min-h-11 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  读取数字人台词
                </button>
                <button
                  type="button"
                  onClick={() => handleLoadScript('voice')}
                  disabled={!plans.voice.script.trim()}
                  className="studio-button studio-button-secondary min-h-11 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  读取配音台词
                </button>
              </div>
              <p className="-mt-2 text-xs leading-5 text-[var(--studio-dim)]">
                默认优先读数字人台词，没有再读配音台词；也可以直接在下面粘贴或改，
                改动只影响发布台，不会写回数字人和配音。
              </p>

              <div>
                <label
                  htmlFor="publish-script"
                  className="text-sm font-medium text-[var(--studio-text)]"
                >
                  台词
                </label>
                <textarea
                  id="publish-script"
                  value={script}
                  onChange={(event) => {
                    setScript(event.target.value);
                    setSource(event.target.value.trim() ? 'manual' : 'empty');
                    setZipState('idle');
                  }}
                  placeholder="把口播台词粘进来。第一句就是标题的钩子，打招呼的寒暄会自动跳过。"
                  className="studio-input mt-2 min-h-[10rem] w-full resize-y"
                />
                <p className="mt-2 break-words text-xs leading-5 text-[var(--studio-dim)]">
                  {plan.hasScript
                    ? `共 ${scriptCharCount} 字 · 首句：「${plan.firstSentence}」`
                    : '还没有台词：先去数字人或配音写一份，或直接粘贴到上面。'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="publish-topics"
                  className="text-sm font-medium text-[var(--studio-text)]"
                >
                  主题词（逗号分隔）
                </label>
                <input
                  id="publish-topics"
                  value={topicWords}
                  onChange={(event) => setTopicWords(event.target.value)}
                  placeholder="例如：NOP, AI数字人, 意图路由"
                  className="studio-input mt-2 h-11 w-full"
                />
                <p className="mt-2 text-xs leading-5 text-[var(--studio-dim)]">
                  主题词会进标题候选和话题标签；不填就只用平台通用标签。
                  {plan.topicWords.length > 0
                    ? ` 已识别：${plan.topicWords.join('、')}。`
                    : ''}
                </p>
              </div>
            </StudioPanel>

            <StudioPanel className="space-y-4 p-5" tone="soft">
              <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--studio-text)]">
                <Package className="h-4 w-4 text-[var(--studio-dim)]" />
                制作包 ZIP
              </h2>
              <p className="text-sm leading-6 text-[var(--studio-muted)]">
                把发布和制作要用的文件一次打包带走，换电脑、交剪辑、存档都方便。
              </p>
              <ul className="space-y-2">
                {zipEntries.map((entry) => (
                  <li
                    key={entry.name}
                    className="flex min-w-0 items-center justify-between gap-3 rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3 py-2.5"
                  >
                    <span className="min-w-0 truncate font-mono text-xs text-[var(--studio-text)]">
                      {entry.name}
                    </span>
                    <span className="shrink-0 text-[11px] tabular-nums text-[var(--studio-dim)]">
                      {Array.from(entry.content).length} 字
                    </span>
                  </li>
                ))}
              </ul>
              {!voiceSrt ? (
                <p className="text-xs leading-5 text-[var(--studio-dim)]">
                  字幕.srt 只在配音里有台词时打包；先去配音把台词拆句，这里就会带上字幕。
                </p>
              ) : null}
              <button
                type="button"
                onClick={handleDownloadZip}
                disabled={!plan.hasScript || zipping}
                aria-live="polite"
                className="studio-button studio-button-primary min-h-11 w-full justify-center disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {zipState === 'done' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Package className="h-4 w-4" />
                )}
                {zipping
                  ? '正在打包…'
                  : zipState === 'done'
                    ? '已下载 OneFlow制作包.zip'
                    : '下载 OneFlow制作包.zip'}
              </button>
              {!plan.hasScript ? (
                <p className="text-xs leading-5 text-[var(--studio-dim)]">
                  还没有台词，ZIP 先禁用：填好台词后这里就能打包。
                </p>
              ) : null}
              {zipState === 'error' ? (
                <p className="text-xs leading-5 text-[var(--studio-accent-red-text)]" role="alert">
                  打包失败了，请重试；也可以先用上面的「导出发布包.md」把发布包带走。
                </p>
              ) : null}
            </StudioPanel>
          </div>

          <div className="min-w-0 space-y-4">
            <div
              role="tablist"
              aria-label="发布平台"
              className="grid grid-cols-4 gap-2"
            >
              {PUBLISH_PLATFORMS.map((platform) => {
                const active = platform.id === activePlatformId;
                return (
                  <button
                    key={platform.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActivePlatformId(platform.id)}
                    className={cx(
                      'min-h-11 min-w-0 truncate rounded-full border px-2 py-2 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-signal,#FFB454)] sm:text-sm',
                      active
                        ? 'border-[var(--studio-signal,#FFB454)] bg-[var(--studio-signal,#FFB454)] text-[var(--studio-signal-ink,#0F1F2E)]'
                        : 'border-[var(--studio-border-strong)] bg-[var(--studio-surface)] text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
                    )}
                  >
                    {platform.id === 'youtube-shorts' ? 'Shorts' : platform.label}
                  </button>
                );
              })}
            </div>

            {copyFailed ? (
              <p className="text-xs leading-5 text-[var(--studio-accent-red-text)]" role="alert">
                复制没成功，浏览器可能拦住了剪贴板；请长按或选中文字手动复制。
              </p>
            ) : null}

            <motion.div
              key={activePack.platformId}
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.22, ease: 'easeOut' }}
            >
              <StudioPanel className="space-y-6 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-semibold text-[var(--studio-text)]">
                      {activePack.platformLabel} 发布包
                    </h2>
                    <p className="mt-0.5 text-xs leading-5 text-[var(--studio-dim)]">
                      整包复制后逐段粘贴，或只复制下面任意一项。
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('pack-all')}
                    disabled={!plan.hasScript}
                    aria-live="polite"
                    className={cx(
                      'studio-button studio-button-primary min-h-11 shrink-0 disabled:cursor-not-allowed disabled:opacity-50',
                      copiedKey === 'pack-all' &&
                      'bg-[color-mix(in_srgb,var(--studio-signal,#FFB454)_72%,var(--studio-foam,#EDF3F7))]',
                    )}
                  >
                    {copiedKey === 'pack-all' ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    {copiedKey === 'pack-all' ? '整包已复制' : '一键复制整包'}
                  </button>
                </div>

                <section className="space-y-3">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
                    <Type className="h-4 w-4 text-[var(--studio-dim)]" />
                    标题候选（选一个）
                  </h3>
                  <ol className="space-y-2">
                    {activePack.titles.map((title, index) => (
                      <li
                        key={`${activePack.platformId}-title-${index}`}
                        className="flex min-w-0 items-center gap-3 rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3 py-2"
                      >
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[var(--studio-dim)]">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-sm leading-6 text-[var(--studio-text)]">
                          {title}
                        </span>
                        <CopyButton
                          copyKey={`title-${index}`}
                          copiedKey={copiedKey}
                          onCopy={handleCopy}
                          disabled={!plan.hasScript}
                        />
                      </li>
                    ))}
                  </ol>
                </section>

                <section className="space-y-3">
                  <SectionHeader
                    icon={AlignLeft}
                    title="简介"
                    copyKey="description"
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                    copyDisabled={!plan.hasScript}
                  />
                  <p className="whitespace-pre-wrap break-words rounded-[var(--studio-radius-control,10px)] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 text-sm leading-6 text-[var(--studio-muted)]">
                    {activePack.description}
                  </p>
                </section>

                <section className="space-y-3">
                  <SectionHeader
                    icon={Hash}
                    title="话题标签"
                    copyKey="hashtags"
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                    copyDisabled={!plan.hasScript}
                  />
                  <div className="flex flex-wrap gap-2">
                    {activePack.hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="max-w-full break-all rounded-full border border-[color-mix(in_srgb,var(--studio-mist,#A3BED0)_36%,transparent)] bg-[color-mix(in_srgb,var(--studio-fjord,#3A617E)_14%,transparent)] px-2.5 py-1 text-xs font-medium text-[var(--studio-text)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </section>

                <section className="space-y-3">
                  <SectionHeader
                    icon={ShieldCheck}
                    title="AI 生成声明"
                    copyKey="declaration"
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                  />
                  <div className="rounded-[var(--studio-radius-control,10px)] border border-[color-mix(in_srgb,var(--studio-signal,#FFB454)_38%,transparent)] bg-[color-mix(in_srgb,var(--studio-signal,#FFB454)_8%,transparent)] p-3">
                    <p className="break-words text-sm leading-6 text-[var(--studio-text)]">
                      {activePack.aiDeclaration.copyText}
                    </p>
                    <p className="mt-2 break-words text-xs leading-5 text-[var(--studio-muted)]">
                      操作提醒：{activePack.aiDeclaration.reminder}
                    </p>
                  </div>
                </section>

                <section className="space-y-3">
                  <SectionHeader
                    icon={ListChecks}
                    title="发布检查清单"
                    copyKey="checklist"
                    copiedKey={copiedKey}
                    onCopy={handleCopy}
                  />
                  <ul className="space-y-2">
                    {activePack.checklist.map((item) => (
                      <li
                        key={item}
                        className="flex min-w-0 items-start gap-2.5 text-sm leading-6 text-[var(--studio-muted)]"
                      >
                        <span className="mt-1.5 h-3.5 w-3.5 shrink-0 rounded-[4px] border border-[var(--studio-border-strong)]" />
                        <span className="min-w-0 break-words">{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </StudioPanel>
            </motion.div>
          </div>
        </div>
      </div>
    </StudioPage>
  );
}
