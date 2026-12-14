import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  AudioLines,
  Check,
  Copy,
  FileDown,
  ListChecks,
  Mic,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Upload,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import VoiceWaveform, { type VoiceWaveformHandle } from './VoiceWaveform.tsx';
import {
  VOICE_PRESETS,
  VOICE_PROVIDERS,
  assessLicense,
  buildCurlCommand,
  buildSrt,
  buildVoiceJob,
  buildVoicePackMarkdown,
  buildVoiceSegments,
  formatClock,
  getVoicePreset,
  totalDurationSeconds,
  type VoiceProviderId,
} from '../utils/voicePlan.ts';

type VoiceStudioWorkspaceProps = {
  onBack: () => void;
};

type PersistedState = {
  script: string;
  presetId: string;
  speed: number;
  voiceProfile: string;
  engineMode: 'default' | 'custom';
  customEngine: string;
  commercialConfirmed: boolean;
  providerId: VoiceProviderId;
  cloudBaseUrl: string;
};

const STORAGE_KEY = 'oneflow-voice-studio-v1';

const DEFAULT_STATE: PersistedState = {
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

const SAMPLE_SCRIPTS: Record<string, string> = {
  'zh-sales-female': '姐妹们，这个我真的回购第三次了。质地绝了，上脸一点都不闷。今晚直播间还有券，手慢就没了，链接在左下角。',
  'en-tiktok-sales':
    'Stop scrolling. This is the one product I actually repurchased three times. It sold out twice last week, and the link below still has the discount.',
  'ar-friendly-female': 'مرحباً بالجميع، هذا المنتج جربته بنفسي ثلاث مرات. الجودة ممتازة والسعر اليوم خاص. الرابط في الأسفل، لا تفوتوا الفرصة.',
  'zh-calm-male': '这款产品解决的不是参数问题，而是每天都要面对的麻烦。我们把结构重新做了一遍，只为让你用起来更省心。',
};

function loadPersistedState(): PersistedState {
  if (typeof window === 'undefined') {
    return DEFAULT_STATE;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_STATE;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      script: typeof parsed.script === 'string' ? parsed.script : '',
      presetId: VOICE_PRESETS.some((item) => item.id === parsed.presetId)
        ? (parsed.presetId as string)
        : DEFAULT_STATE.presetId,
      speed: typeof parsed.speed === 'number' ? Math.min(1.5, Math.max(0.7, parsed.speed)) : DEFAULT_STATE.speed,
      voiceProfile: typeof parsed.voiceProfile === 'string' ? parsed.voiceProfile : '',
      engineMode: parsed.engineMode === 'custom' ? 'custom' : 'default',
      customEngine: typeof parsed.customEngine === 'string' ? parsed.customEngine : '',
      commercialConfirmed: parsed.commercialConfirmed === true,
      providerId: VOICE_PROVIDERS.some((item) => item.id === parsed.providerId)
        ? (parsed.providerId as VoiceProviderId)
        : DEFAULT_STATE.providerId,
      cloudBaseUrl: typeof parsed.cloudBaseUrl === 'string' ? parsed.cloudBaseUrl : DEFAULT_STATE.cloudBaseUrl,
    };
  } catch {
    return DEFAULT_STATE;
  }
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

function downloadTextFile(filename: string, text: string, type: string) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function CopyButton({
  copyKey,
  copiedKey,
  onCopy,
  label = '复制',
}: {
  copyKey: string;
  copiedKey: string | null;
  onCopy: (key: string) => void;
  label?: string;
}) {
  const copied = copiedKey === copyKey;
  return (
    <button
      type="button"
      onClick={() => onCopy(copyKey)}
      className={cx(
        'studio-button studio-button-secondary min-h-11 shrink-0 px-3 py-1.5 text-xs',
        copied && 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]',
      )}
      aria-live="polite"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? '已复制' : label}
    </button>
  );
}

function TextBlock({ text }: { text: string }) {
  return (
    <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3 font-mono text-[12px] leading-6 text-[var(--studio-muted)]">
      {text}
    </pre>
  );
}

export default function VoiceStudioWorkspace({ onBack }: VoiceStudioWorkspaceProps) {
  const [state, setState] = useState<PersistedState>(loadPersistedState);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [audioPreview, setAudioPreview] = useState<{ url: string; name: string; duration: number | null } | null>(null);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState<number | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const waveformRef = useRef<VoiceWaveformHandle | null>(null);
  const audioPreviewRef = useRef<typeof audioPreview>(null);
  audioPreviewRef.current = audioPreview;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // localStorage 不可用时静默跳过，工具本身照常工作。注意：这里从不存 API Key。
    }
  }, [state]);

  useEffect(() => {
    if (!copiedKey) {
      return;
    }
    const timer = window.setTimeout(() => setCopiedKey(null), 1800);
    return () => window.clearTimeout(timer);
  }, [copiedKey]);

  useEffect(
    () => () => {
      // 只在卸载时回收当前 object URL；换文件时在 handleAudioFile 里先回收旧的。
      if (audioPreviewRef.current) {
        URL.revokeObjectURL(audioPreviewRef.current.url);
      }
    },
    [],
  );

  const preset = getVoicePreset(state.presetId);
  const engine = state.engineMode === 'custom' ? state.customEngine.trim() : 'tts-1';
  const segments = useMemo(
    () => buildVoiceSegments(state.script, { language: preset.language, speed: state.speed }),
    [state.script, preset.language, state.speed],
  );
  const totalSeconds = totalDurationSeconds(segments);
  const srt = useMemo(() => buildSrt(segments), [segments]);
  const license = useMemo(
    () => assessLicense({ engine, commercialUseConfirmed: state.commercialConfirmed }),
    [engine, state.commercialConfirmed],
  );
  const job = useMemo(
    () =>
      buildVoiceJob({
        providerId: state.providerId,
        baseUrlOverride: state.providerId === 'cloud-openai-compat' ? state.cloudBaseUrl : undefined,
        engine,
        voiceProfile: state.voiceProfile,
        language: preset.language,
        scriptText: state.script,
        speed: state.speed,
        commercialUseConfirmed: state.commercialConfirmed,
      }),
    [state, engine, preset.language],
  );
  const jobJson = useMemo(() => JSON.stringify({ voice_job: job }, null, 2), [job]);
  const curlCommand = useMemo(() => buildCurlCommand(job), [job]);
  const packMarkdown = useMemo(
    () => buildVoicePackMarkdown({ preset, script: state.script, segments, job }),
    [preset, state.script, segments, job],
  );

  const handleCopy = async (key: string, text: string) => {
    if (await copyText(text)) {
      setCopiedKey(key);
    }
  };

  const handleAudioFile = (file: File | null) => {
    if (!file) {
      return;
    }
    if (audioPreviewRef.current) {
      URL.revokeObjectURL(audioPreviewRef.current.url);
    }
    setActiveSegmentIndex(null);
    setAudioPreview({ url: URL.createObjectURL(file), name: file.name, duration: null });
  };

  const licenseChipClass =
    license.status === 'commercial-ok'
      ? 'studio-accent-chip-emerald'
      : license.status === 'needs-confirmation'
        ? 'studio-accent-chip-amber'
        : 'studio-accent-chip-red';

  const stats: Array<{ label: string; value: string; hint: string }> = [
    { label: '句数', value: `${segments.length} 句`, hint: '按标点自动拆句' },
    { label: '预计时长', value: `约 ${totalSeconds.toFixed(1)} 秒`, hint: `语速 ${state.speed.toFixed(2)}x 估算` },
    { label: '语言', value: preset.languageLabel, hint: preset.label },
    { label: '授权状态', value: license.label, hint: license.canPublishCommercially ? '可进发布流程' : '商用发布被闸门拦住' },
  ];

  return (
    <StudioPage className="studio-page-wide">
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 max-w-3xl">
            <p className="studio-eyebrow">Voice Studio</p>
            <h1 className="studio-page-title">配音工作台</h1>
            <p className="studio-page-description">
              OneFlow 负责拆句、算时长、出 SRT 字幕和 voice_job 任务包；声音在本机 VoiceStudio
              生成（还没装的话先导出制作包，装好后照着跑）。配好的 mp3 拖回来试听核对。
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onBack} className="studio-button studio-button-secondary min-h-11">
              <ArrowLeft className="h-4 w-4" />
              返回导演台
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(`配音制作包-${preset.label}.md`, packMarkdown, 'text/markdown;charset=utf-8')}
              disabled={segments.length === 0}
              className="studio-button studio-button-primary min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FileDown className="h-4 w-4" />
              导出制作包.md
            </button>
          </div>
        </div>

        <StudioPanel className="p-4" tone="soft">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-dim)]">
              <ShieldAlert className="h-4 w-4" />
            </span>
            <div className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
              <span className={cx(licenseChipClass, 'mr-2 rounded-full px-2 py-0.5 text-[11px] font-semibold')}>
                授权闸门 · {license.label}
              </span>
              {license.message}
              <span className="mt-1 block">
                只用本人或已明确授权的声音；矩阵账号用声音设计造虚拟音色，不克隆真人博主。发布标注 AI 配音。
              </span>
            </div>
          </div>
        </StudioPanel>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className="min-w-0 space-y-6">
            <StudioPanel className="space-y-5 p-5">
              <div className="flex items-center gap-2">
                <Mic className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">文案与人设音色</h2>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">人设音色预设</div>
                <div className="space-y-2">
                  {VOICE_PRESETS.map((item) => {
                    const isActive = state.presetId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setState((prev) => ({ ...prev, presetId: item.id, speed: item.defaultSpeed }))
                        }
                        aria-pressed={isActive}
                        className={cx(
                          'min-h-11 w-full rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
                          isActive
                            ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
                            : 'border-[var(--studio-border)] bg-transparent hover:border-[var(--studio-border)] hover:bg-[var(--studio-surface-soft)]',
                        )}
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--studio-text)]">{item.label}</span>
                          <span className="rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--studio-dim)]">
                            {item.languageLabel} · {item.useCase}
                          </span>
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-[var(--studio-muted)]">{item.designZh}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 break-words text-xs leading-5 text-[var(--studio-dim)]">
                  声音设计描述（英文，粘进 VoiceStudio 用）：{preset.designEn}
                </p>
              </div>

              <label className="block">
                <span className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--studio-muted)]">
                  口播文案
                  <span className="font-normal text-[var(--studio-dim)]">自动拆句并估算每句时长</span>
                </span>
                <textarea
                  className="studio-input min-h-[10rem] w-full resize-y"
                  value={state.script}
                  onChange={(event) => setState((prev) => ({ ...prev, script: event.target.value }))}
                  placeholder="把口播稿全文粘进来，会自动拆句、出字幕时间轴。"
                  dir={preset.language === 'ar' ? 'auto' : undefined}
                />
              </label>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, script: SAMPLE_SCRIPTS[preset.id] ?? '' }))}
                  className="studio-button studio-button-secondary min-h-11 px-3 py-1.5 text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  填入示例文案
                </button>
                <button
                  type="button"
                  onClick={() => setState((prev) => ({ ...prev, script: '' }))}
                  className="studio-button studio-button-secondary min-h-11 px-3 py-1.5 text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  清空文案
                </button>
              </div>

              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[var(--studio-muted)]">
                  语速
                  <span className="font-normal text-[var(--studio-dim)]">{state.speed.toFixed(2)}x</span>
                </span>
                <input
                  type="range"
                  min={0.7}
                  max={1.5}
                  step={0.05}
                  value={state.speed}
                  onChange={(event) =>
                    setState((prev) => ({ ...prev, speed: Number.parseFloat(event.target.value) || 1 }))
                  }
                  className="h-11 w-full accent-white"
                  aria-label="语速"
                />
              </label>
            </StudioPanel>

            <StudioPanel className="space-y-5 p-5">
              <div className="flex items-center gap-2">
                <AudioLines className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">生成方式与授权</h2>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">Provider（接口地址）</div>
                <div className="space-y-2">
                  {VOICE_PROVIDERS.map((provider) => {
                    const isActive = state.providerId === provider.id;
                    return (
                      <button
                        key={provider.id}
                        type="button"
                        onClick={() => setState((prev) => ({ ...prev, providerId: provider.id }))}
                        aria-pressed={isActive}
                        className={cx(
                          'min-h-11 w-full rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
                          isActive
                            ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]'
                            : 'border-[var(--studio-border)] bg-transparent hover:border-[var(--studio-border)] hover:bg-[var(--studio-surface-soft)]',
                        )}
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--studio-text)]">{provider.label}</span>
                          <span className="break-all font-mono text-[11px] text-[var(--studio-dim)]">{provider.baseUrl}</span>
                        </span>
                        <span className="mt-1 block text-xs leading-5 text-[var(--studio-muted)]">{provider.description}</span>
                      </button>
                    );
                  })}
                </div>
                {state.providerId === 'cloud-openai-compat' ? (
                  <label className="mt-3 block">
                    <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">
                      云端 base_url（可改成你的服务商地址）
                    </span>
                    <input
                      className="studio-input h-11 w-full font-mono text-xs"
                      value={state.cloudBaseUrl}
                      onChange={(event) => setState((prev) => ({ ...prev, cloudBaseUrl: event.target.value }))}
                      placeholder="https://api.openai.com/v1"
                    />
                    <span className="mt-1 block text-xs leading-5 text-[var(--studio-dim)]">
                      API Key 不在这里填：curl 命令里用环境变量 $TTS_API_KEY 占位，OneFlow 不保存任何 Key。
                    </span>
                  </label>
                ) : null}
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">声音档案 id</span>
                <input
                  className="studio-input h-11 w-full font-mono text-xs"
                  value={state.voiceProfile}
                  onChange={(event) => setState((prev) => ({ ...prev, voiceProfile: event.target.value }))}
                  placeholder="装好 VoiceStudio 后用 GET /v1/audio/voices 查 id 填这里"
                />
              </label>

              <div>
                <div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">引擎</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, engineMode: 'default', commercialConfirmed: false }))}
                    aria-pressed={state.engineMode === 'default'}
                    className={cx(
                      'min-h-11 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ease-out',
                      state.engineMode === 'default'
                        ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                        : 'border-[var(--studio-border)] bg-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)] hover:text-[var(--studio-text)]',
                    )}
                  >
                    默认 tts-1（OmniVoice · 非商用）
                  </button>
                  <button
                    type="button"
                    onClick={() => setState((prev) => ({ ...prev, engineMode: 'custom' }))}
                    aria-pressed={state.engineMode === 'custom'}
                    className={cx(
                      'min-h-11 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ease-out',
                      state.engineMode === 'custom'
                        ? 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)] text-[var(--studio-text)]'
                        : 'border-[var(--studio-border)] bg-transparent text-[var(--studio-muted)] hover:bg-[var(--studio-surface-soft)] hover:text-[var(--studio-text)]',
                    )}
                  >
                    自定义引擎 id
                  </button>
                </div>
                {state.engineMode === 'default' ? (
                  <p className="mt-2 text-xs leading-5 text-[var(--studio-dim)]">
                    ⚠️ 默认 OmniVoice 权重 CC-BY-NC 非商用：只能内部测试和做样片，商用发布前必须换引擎。
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-[var(--studio-muted)]">引擎 id</span>
                      <input
                        className="studio-input h-11 w-full font-mono text-xs"
                        value={state.customEngine}
                        onChange={(event) => setState((prev) => ({ ...prev, customEngine: event.target.value }))}
                        placeholder="如 cosyvoice / voxcpm2（以 VoiceStudio Model Manager 里为准）"
                      />
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-[0.75rem] border border-[var(--studio-border)] px-3.5 py-3">
                      <input
                        type="checkbox"
                        checked={state.commercialConfirmed}
                        onChange={(event) =>
                          setState((prev) => ({ ...prev, commercialConfirmed: event.target.checked }))
                        }
                        className="mt-0.5 h-5 w-5 shrink-0 accent-white"
                      />
                      <span className="min-w-0 text-sm leading-6 text-[var(--studio-muted)]">
                        <span className="font-semibold text-[var(--studio-text)]">商用授权已确认</span>
                        <span className="block text-xs leading-5">
                          我已确认这个引擎的模型权重授权允许商用（不是只看 App 授权），并会记录引擎名和授权类型。
                        </span>
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </StudioPanel>

            <StudioPanel className="space-y-4 p-5">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-[var(--studio-dim)]" />
                <h2 className="text-base font-semibold text-[var(--studio-text)]">音频回拖试听</h2>
              </div>
              <p className="text-xs leading-5 text-[var(--studio-dim)]">
                本地配好的 mp3/wav 导入进来，波形上按句标注，点句段或分段表里的句子只播这一句，核对真实时长和字幕估算差多少。文件只在浏览器里播放，不上传。
              </p>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/mpeg,audio/wav,audio/x-wav,.mp3,.wav"
                className="hidden"
                onChange={(event) => {
                  handleAudioFile(event.target.files?.[0] ?? null);
                  // 清空 value，同一文件再次选择也能触发导入。
                  event.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="studio-button studio-button-secondary min-h-11"
              >
                <Upload className="h-4 w-4" />
                选择 mp3 / wav 文件
              </button>
              {audioPreview ? (
                <div className="min-w-0 space-y-2 rounded-[0.75rem] border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--studio-muted)]">
                    <span className="min-w-0 break-all font-semibold text-[var(--studio-text)]">{audioPreview.name}</span>
                    <span>
                      {audioPreview.duration !== null
                        ? `真实时长 ${audioPreview.duration.toFixed(1)} 秒 · 估算 ${totalSeconds.toFixed(1)} 秒`
                        : '读取时长中…'}
                    </span>
                  </div>
                  <VoiceWaveform
                    ref={waveformRef}
                    url={audioPreview.url}
                    segments={segments}
                    onDurationChange={(duration) =>
                      setAudioPreview((prev) =>
                        prev && prev.url === audioPreview.url
                          ? { ...prev, duration: Number.isFinite(duration) ? duration : null }
                          : prev,
                      )
                    }
                    onActiveSegmentChange={setActiveSegmentIndex}
                  />
                </div>
              ) : null}
            </StudioPanel>
          </div>

          <div className="min-w-0 space-y-6">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              {stats.map((stat) => (
                <StudioPanel key={stat.label} className="min-w-0 p-4" tone="soft">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--studio-dim)]">
                    {stat.label}
                  </div>
                  <div className="mt-1.5 truncate text-xl font-semibold text-[var(--studio-text)]">{stat.value}</div>
                  <div className="mt-1 text-[11px] leading-4 text-[var(--studio-dim)]">{stat.hint}</div>
                </StudioPanel>
              ))}
            </div>

            <StudioPanel className="space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-[var(--studio-dim)]" />
                  <h2 className="text-base font-semibold text-[var(--studio-text)]">
                    分段表{segments.length > 0 ? `（${segments.length} 句）` : ''}
                  </h2>
                </div>
                {segments.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    <CopyButton copyKey="srt" copiedKey={copiedKey} label="复制 SRT" onCopy={(key) => void handleCopy(key, srt)} />
                    <button
                      type="button"
                      onClick={() => downloadTextFile(`配音字幕-${preset.label}.srt`, srt, 'text/plain;charset=utf-8')}
                      className="studio-button studio-button-secondary min-h-11 px-3 py-1.5 text-xs"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      下载 SRT
                    </button>
                  </div>
                ) : null}
              </div>
              {segments.length === 0 ? (
                <p className="text-sm leading-6 text-[var(--studio-muted)]">
                  还没有文案。粘贴口播稿后，这里会按句拆分、估算每句时长，并生成 SRT 字幕时间轴。
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    {segments.map((segment) => (
                      <motion.button
                        key={`${segment.index}-${segment.text}`}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.2, ease: 'easeOut', delay: Math.min(segment.index, 6) * 0.03 }}
                        onClick={() => {
                          if (audioPreview) {
                            waveformRef.current?.playSegment(segment.index);
                          }
                        }}
                        aria-label={
                          audioPreview
                            ? `播放第 ${segment.index + 1} 句`
                            : `第 ${segment.index + 1} 句（导入音频后可点播）`
                        }
                        title={audioPreview ? '点这里只播这一句' : '导入音频后，点这里只播这一句'}
                        className={cx(
                          'min-h-11 w-full min-w-0 rounded-[0.75rem] border px-3.5 py-3 text-left transition-colors duration-200 ease-out',
                          activeSegmentIndex === segment.index && audioPreview
                            ? 'border-[var(--studio-accent-amber-border)] bg-[var(--studio-accent-amber-bg)]'
                            : 'border-[var(--studio-border)] bg-[var(--studio-surface-soft)]',
                          audioPreview && 'cursor-pointer hover:border-[var(--studio-border-strong)]',
                        )}
                      >
                        <span className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--studio-dim)]">
                          <span className="font-semibold text-[var(--studio-muted)]">
                            第 {segment.index + 1} 句
                            {audioPreview ? (
                              <span className="ml-2 font-normal text-[var(--studio-accent-amber-text)]">▶ 播本句</span>
                            ) : null}
                          </span>
                          <span className="font-mono tabular-nums">
                            {formatClock(segment.startSeconds)} → {formatClock(segment.endSeconds)} ·{' '}
                            {segment.durationSeconds.toFixed(1)}s · {segment.units} {segment.unitLabel}
                          </span>
                        </span>
                        <span className="mt-1.5 block break-words text-sm leading-6 text-[var(--studio-text)]" dir="auto">
                          {segment.text}
                        </span>
                      </motion.button>
                    ))}
                  </div>
                  <div>
                    <div className="mb-2 text-xs font-semibold text-[var(--studio-muted)]">SRT 字幕预览（估算时间，生成后按真实音频微调）</div>
                    <TextBlock text={srt.trimEnd()} />
                  </div>
                </>
              )}
            </StudioPanel>

            <StudioPanel className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AudioLines className="h-4 w-4 text-[var(--studio-dim)]" />
                  <h2 className="text-base font-semibold text-[var(--studio-text)]">voice_job 任务包（n8n 兼容）</h2>
                </div>
                <CopyButton copyKey="job" copiedKey={copiedKey} label="复制 JSON" onCopy={(key) => void handleCopy(key, jobJson)} />
              </div>
              <p className="text-xs leading-5 text-[var(--studio-dim)]">
                和 n8n 矩阵流水线 3.5 节点的 voice_job 字段完全一致，可以直接喂给流水线自动配音。
              </p>
              <TextBlock text={jobJson} />
            </StudioPanel>

            <StudioPanel className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[var(--studio-dim)]" />
                  <h2 className="text-base font-semibold text-[var(--studio-text)]">本地生成命令（curl）</h2>
                </div>
                <CopyButton copyKey="curl" copiedKey={copiedKey} label="复制命令" onCopy={(key) => void handleCopy(key, curlCommand)} />
              </div>
              <p className="text-xs leading-5 text-[var(--studio-dim)]">
                {state.providerId === 'voicestudio-local'
                  ? '先打开本机 VoiceStudio，再在终端运行这条命令生成 voice.mp3。声音档案 id 先用 GET /v1/audio/voices 查。'
                  : '云端生成：先在终端 export TTS_API_KEY，再运行命令。Key 只留在你的终端，OneFlow 不保存。'}
              </p>
              <TextBlock text={curlCommand} />
            </StudioPanel>

            <StudioPanel className="space-y-3 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileDown className="h-4 w-4 text-[var(--studio-dim)]" />
                  <h2 className="text-base font-semibold text-[var(--studio-text)]">Markdown 制作包</h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  <CopyButton copyKey="pack" copiedKey={copiedKey} label="复制制作包" onCopy={(key) => void handleCopy(key, packMarkdown)} />
                  <button
                    type="button"
                    onClick={() => downloadTextFile(`配音制作包-${preset.label}.md`, packMarkdown, 'text/markdown;charset=utf-8')}
                    disabled={segments.length === 0}
                    className="studio-button studio-button-secondary min-h-11 px-3 py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    下载 .md
                  </button>
                </div>
              </div>
              <p className="text-xs leading-5 text-[var(--studio-dim)]">
                预设、文案、分段、字幕、任务包、授权提醒和本地生成步骤都在里面，导出后照着做。
              </p>
              <TextBlock text={packMarkdown} />
            </StudioPanel>
          </div>
        </div>
      </div>
    </StudioPage>
  );
}
