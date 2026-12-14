import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import {
  ArrowLeft,
  Download,
  ImageDown,
  Info,
  Music,
  Pause,
  Play,
  Upload,
  Waves,
} from '../../../components/studio/techIconShim.tsx';

import { StudioMetricCard, StudioPage, StudioPageHeader, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  MAX_ANALYZE_SECONDS,
  MAX_PITCHES_PER_SLICE,
  PASS_LEVELS,
  analyzeAudioAsync,
  encodeWav,
  formatCount,
  formatDuration,
  magnitudeAt,
  reconstructAudio,
  synthesizeDemoMelody,
  toneCount,
  type SoundAnalysis,
} from '../utils/soundLab.ts';

type SoundLabWorkspaceProps = {
  onBack: () => void;
};

type PlayKind = 'original' | 'rebuilt';

const PASS_DESCRIPTIONS: Record<number, string> = {
  1: '每片只留最强的一个音高，只剩旋律骨架，像 beep 拼出来的轮廓。',
  6: '六个音高叠加，音色开始浮现，但细节还很薄。',
  32: '三十二个音高，人声和乐器的主体已经成形。',
  256: '二百五十六个音高，听感已经非常接近原声。',
  [MAX_PITCHES_PER_SLICE]: '全部音高保留，重建与原声一致——信息全在参数里。',
};

const CANVAS_WIDTH = 1600;
const CANVAS_HEIGHT = 900;

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** 把频谱点阵画到任意 ctx 的指定区域（声道上下分开，纵轴为对数频率）。 */
function drawSpectrogramDots(
  ctx: CanvasRenderingContext2D,
  analysis: SoundAnalysis,
  pitchesPerSlice: number,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const channelCount = analysis.channels.length;
  const halfHeight = height / channelCount;
  // 控制绘制点数，长音频/高档位时抽稀，保证不卡
  const frameStep = Math.max(1, Math.ceil(analysis.frameCount / 900));
  const pitchStep = Math.max(1, Math.ceil(pitchesPerSlice / 320));
  const dotSize = pitchesPerSlice <= 6 ? 5 : pitchesPerSlice <= 32 ? 4 : 3;

  analysis.channels.forEach((channel, channelIndex) => {
    const top = y + channelIndex * halfHeight;
    for (let frame = 0; frame < analysis.frameCount; frame += frameStep) {
      const dotX = x + (frame / Math.max(1, analysis.frameCount - 1)) * width;
      const rankBase = frame * MAX_PITCHES_PER_SLICE;
      for (let i = 0; i < pitchesPerSlice; i += pitchStep) {
        const bin = channel.rankedBins[rankBase + i];
        const magnitude = magnitudeAt(channel, frame, bin);
        if (magnitude <= 0 || analysis.maxMagnitude <= 0) continue;
        const db = 20 * Math.log10(magnitude / analysis.maxMagnitude);
        const alpha = Math.max(0.06, Math.min(1, (db + 62) / 62));
        // 低频偏青、高频偏琥珀，沿用站内 cyan/amber 强调色语义
        const t = Math.log2(Math.max(1, bin)) / 11;
        const r = Math.round(45 + (251 - 45) * t);
        const g = Math.round(212 + (191 - 212) * t);
        const b = Math.round(191 + (36 - 191) * t);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        const dotY = top + (1 - t) * (halfHeight - 14) + 7;
        ctx.fillRect(dotX, dotY, dotSize, dotSize);
      }
    }
    if (channelCount > 1) {
      ctx.fillStyle = 'rgba(247, 248, 248, 0.55)';
      ctx.font = '600 22px system-ui, sans-serif';
      ctx.fillText(channelIndex === 0 ? 'L' : 'R', x + 14, top + 32);
    }
  });
}

export default function SoundLabWorkspace({ onBack }: SoundLabWorkspaceProps) {
  const [analysis, setAnalysis] = useState<SoundAnalysis | null>(null);
  const [sourceLabel, setSourceLabel] = useState('内置演示音');
  const [truncated, setTruncated] = useState(false);
  const [passK, setPassK] = useState<number>(6);
  const [busyText, setBusyText] = useState<string | null>('正在拆解演示音…');
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState<PlayKind | null>(null);
  const [playTime, setPlayTime] = useState(0);

  const channelsRef = useRef<Float32Array[]>([]);
  const analysisRef = useRef<SoundAnalysis | null>(null);
  const reconCacheRef = useRef(new Map<number, Float32Array[]>());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const startedAtRef = useRef(0);
  const startOffsetRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const playingRef = useRef<PlayKind | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spectrogramCacheRef = useRef<{ key: string; canvas: HTMLCanvasElement } | null>(null);
  const demoLoadedRef = useRef(false);

  const duration = analysis?.durationSeconds ?? 0;

  const getAudioContext = useCallback((): AudioContext => {
    if (!audioCtxRef.current) {
      const Ctor = window.AudioContext
        || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtxRef.current = new Ctor();
    }
    return audioCtxRef.current;
  }, []);

  const currentOffset = useCallback((): number => {
    if (!playingRef.current || !audioCtxRef.current) return startOffsetRef.current;
    return Math.min(
      analysisRef.current?.durationSeconds ?? 0,
      startOffsetRef.current + (audioCtxRef.current.currentTime - startedAtRef.current),
    );
  }, []);

  const stopPlayback = useCallback((keepOffset = true) => {
    if (keepOffset) startOffsetRef.current = currentOffset();
    if (sourceRef.current) {
      sourceRef.current.onended = null;
      try {
        sourceRef.current.stop();
      } catch {
        // 已停止则忽略
      }
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    playingRef.current = null;
    setPlaying(null);
  }, [currentOffset]);

  const getReconstruction = useCallback((k: number): Float32Array[] | null => {
    const current = analysisRef.current;
    if (!current) return null;
    const cached = reconCacheRef.current.get(k);
    if (cached) return cached;
    const rebuilt = reconstructAudio(current, k);
    reconCacheRef.current.set(k, rebuilt);
    return rebuilt;
  }, []);

  const play = useCallback((kind: PlayKind, offsetSeconds: number, k: number) => {
    const current = analysisRef.current;
    if (!current) return;
    const channels = kind === 'original' ? channelsRef.current : getReconstruction(k);
    if (!channels || channels.length === 0) return;
    stopPlayback(false);
    const ctx = getAudioContext();
    void ctx.resume();
    const buffer = ctx.createBuffer(channels.length, channels[0].length, current.sampleRate);
    channels.forEach((channel, index) => {
      buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, index);
    });
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    const offset = Math.max(0, Math.min(offsetSeconds, current.durationSeconds - 0.05));
    source.onended = () => {
      if (sourceRef.current === source) {
        stopPlayback(false);
        startOffsetRef.current = 0;
        setPlayTime(0);
      }
    };
    source.start(0, offset);
    sourceRef.current = source;
    startedAtRef.current = ctx.currentTime;
    startOffsetRef.current = offset;
    playingRef.current = kind;
    setPlaying(kind);
    const tick = () => {
      if (!playingRef.current) return;
      setPlayTime(currentOffset());
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [currentOffset, getAudioContext, getReconstruction, stopPlayback]);

  const togglePlay = useCallback((kind: PlayKind) => {
    if (playingRef.current === kind) {
      stopPlayback(true);
      setPlayTime(startOffsetRef.current);
      return;
    }
    const offset = startOffsetRef.current >= duration - 0.1 ? 0 : startOffsetRef.current;
    play(kind, offset, passK);
  }, [duration, passK, play, stopPlayback]);

  const handlePassChange = useCallback((k: number) => {
    setPassK(k);
    if (playingRef.current === 'rebuilt') {
      play('rebuilt', currentOffset(), k);
    }
  }, [currentOffset, play]);

  const loadChannels = useCallback(async (
    channels: Float32Array[],
    sampleRate: number,
    label: string,
    wasTruncated: boolean,
  ) => {
    stopPlayback(false);
    startOffsetRef.current = 0;
    setPlayTime(0);
    setError(null);
    setSourceLabel(label);
    setTruncated(wasTruncated);
    setBusyText('正在拆解声音… 0%');
    try {
      const result = await analyzeAudioAsync(channels, sampleRate, (ratio) => {
        setBusyText(`正在拆解声音… ${Math.round(ratio * 100)}%`);
      });
      channelsRef.current = channels;
      analysisRef.current = result;
      reconCacheRef.current.clear();
      spectrogramCacheRef.current = null;
      setAnalysis(result);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : '拆解失败，请换一个音频文件试试。');
    } finally {
      setBusyText(null);
    }
  }, [stopPlayback]);

  const loadDemo = useCallback(() => {
    const sampleRate = 48000;
    const channels = synthesizeDemoMelody(sampleRate);
    void loadChannels(channels, sampleRate, '内置演示音（合成旋律，零版权）', false);
  }, [loadChannels]);

  useEffect(() => {
    if (demoLoadedRef.current) return;
    demoLoadedRef.current = true;
    loadDemo();
  }, [loadDemo]);

  useEffect(() => () => {
    stopPlayback(false);
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
  }, [stopPlayback]);

  const handleFile = useCallback(async (file: File) => {
    setError(null);
    setBusyText('正在读取音频…');
    try {
      const ctx = getAudioContext();
      const arrayBuffer = await file.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arrayBuffer);
      const maxSamples = Math.floor(MAX_ANALYZE_SECONDS * decoded.sampleRate);
      const wasTruncated = decoded.length > maxSamples;
      const length = Math.min(decoded.length, maxSamples);
      const channelCount = Math.min(2, decoded.numberOfChannels);
      const channels: Float32Array[] = [];
      for (let c = 0; c < channelCount; c += 1) {
        channels.push(decoded.getChannelData(c).slice(0, length));
      }
      await loadChannels(channels, decoded.sampleRate, file.name, wasTruncated);
    } catch {
      setBusyText(null);
      setError('这个文件浏览器解码不了。换 mp3 / wav / m4a 试试，或先玩内置演示音。');
    }
  }, [getAudioContext, loadChannels]);

  // 频谱图绘制：点阵缓存成离屏图，播放时只叠播放头
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !analysis) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const cacheKey = `${sourceLabel}|${analysis.frameCount}|${passK}|${analysis.channels.length}`;
    if (!spectrogramCacheRef.current || spectrogramCacheRef.current.key !== cacheKey) {
      const offscreen = document.createElement('canvas');
      offscreen.width = CANVAS_WIDTH;
      offscreen.height = CANVAS_HEIGHT;
      const offCtx = offscreen.getContext('2d');
      if (offCtx) {
        offCtx.fillStyle = '#0C1B29';
        offCtx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
        drawSpectrogramDots(offCtx, analysis, passK, 24, 24, CANVAS_WIDTH - 48, CANVAS_HEIGHT - 48);
      }
      spectrogramCacheRef.current = { key: cacheKey, canvas: offscreen };
    }
    ctx.drawImage(spectrogramCacheRef.current.canvas, 0, 0);
    if (duration > 0) {
      const headX = 24 + (Math.min(playTime, duration) / duration) * (CANVAS_WIDTH - 48);
      ctx.fillStyle = 'rgba(247, 248, 248, 0.9)';
      ctx.fillRect(headX, 16, 3, CANVAS_HEIGHT - 32);
    }
  }, [analysis, duration, passK, playTime, sourceLabel]);

  const handleCanvasSeek = useCallback((event: ReactMouseEvent<HTMLCanvasElement>) => {
    if (!analysisRef.current || duration <= 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const offset = ratio * duration;
    startOffsetRef.current = offset;
    setPlayTime(offset);
    if (playingRef.current) {
      play(playingRef.current, offset, passK);
    }
  }, [duration, passK, play]);

  const exportPng = useCallback(() => {
    if (!analysis) return;
    const poster = document.createElement('canvas');
    poster.width = 1600;
    poster.height = 1080;
    const ctx = poster.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#0C1B29';
    ctx.fillRect(0, 0, poster.width, poster.height);
    ctx.fillStyle = '#f7f8f8';
    ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText('一个 beep，拼出整段声音', 64, 96);
    ctx.fillStyle = 'rgba(247, 248, 248, 0.62)';
    ctx.font = '400 28px system-ui, sans-serif';
    const passLabel = passK >= MAX_PITCHES_PER_SLICE ? '全部' : String(passK);
    ctx.fillText(
      `${sourceLabel} · 每片 ${passLabel} 个音高 · ${formatCount(toneCount(analysis, passK))} 个正弦音`,
      64,
      148,
    );
    drawSpectrogramDots(ctx, analysis, passK, 64, 190, poster.width - 128, 740);
    ctx.fillStyle = 'rgba(247, 248, 248, 0.45)';
    ctx.font = '400 24px system-ui, sans-serif';
    ctx.fillText('OneFlow 声音拆解 · 傅里叶变换：信息藏在几千万个正弦音的参数里', 64, 1006);
    poster.toBlob((blob) => {
      if (blob) downloadBlob(blob, 'oneflow-soundlab.png');
    }, 'image/png');
  }, [analysis, passK, sourceLabel]);

  const exportWav = useCallback(() => {
    if (!analysis) return;
    const rebuilt = getReconstruction(passK);
    if (!rebuilt) return;
    const wav = encodeWav(rebuilt, analysis.sampleRate);
    downloadBlob(
      new Blob([wav as BlobPart], { type: 'audio/wav' }),
      `oneflow-soundlab-rebuilt-k${passK}.wav`,
    );
  }, [analysis, getReconstruction, passK]);

  const stats = useMemo(() => {
    if (!analysis) return null;
    const windowMs = (analysis.fftSize / analysis.sampleRate) * 1000;
    const hopMs = (analysis.hopSize / analysis.sampleRate) * 1000;
    return {
      windowMs,
      hopMs,
      currentTones: toneCount(analysis, passK),
      fullTones: toneCount(analysis, MAX_PITCHES_PER_SLICE),
    };
  }, [analysis, passK]);

  return (
    <StudioPage>
      <StudioPageHeader
        eyebrow="Sound Lab"
        title="声音拆解"
        description="把一段声音拆成几千万个正弦小音，再一片一片叠回去。档位越高，重建越接近原声——听听一个 beep 怎么拼出整段声音。"
        actions={(
          <button type="button" onClick={onBack} className="studio-button studio-button-secondary min-h-11">
            <ArrowLeft className="h-4 w-4" />
            返回导演台
          </button>
        )}
      />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <StudioPanel className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="studio-button studio-button-primary min-h-11"
                disabled={busyText !== null}
              >
                <Upload className="h-4 w-4" />
                上传我的音频
              </button>
              <button
                type="button"
                onClick={loadDemo}
                className="studio-button studio-button-secondary min-h-11"
                disabled={busyText !== null}
              >
                <Music className="h-4 w-4" />
                内置演示音
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void handleFile(file);
                }}
              />
              <div className="min-w-0 text-sm text-[var(--studio-muted)]">
                <span className="font-semibold text-[var(--studio-text)]">{sourceLabel}</span>
                {truncated ? (
                  <span className="ml-2">超过 {MAX_ANALYZE_SECONDS} 秒，已截取前 {MAX_ANALYZE_SECONDS} 秒拆解。</span>
                ) : null}
                <span className="ml-2">本地处理，不上传服务器。</span>
              </div>
            </div>

            {busyText ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm text-[var(--studio-muted)]" role="status">
                {busyText}
              </div>
            ) : null}
            {error ? (
              <div className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200" role="alert">
                {error}
              </div>
            ) : null}

            <div>
              <div className="studio-eyebrow">每片保留的音高</div>
              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="每片保留的音高数">
                {PASS_LEVELS.map((level) => (
                  <button
                    key={level}
                    type="button"
                    onClick={() => handlePassChange(level)}
                    aria-pressed={passK === level}
                    className={cx(
                      'min-h-11 rounded-full border px-5 text-sm font-semibold transition-colors',
                      passK === level
                        ? 'border-white/[0.16] bg-white/[0.1] text-[var(--studio-text)]'
                        : 'border-white/10 bg-white/[0.03] text-[var(--studio-muted)] hover:bg-white/[0.06] hover:text-[var(--studio-text)]',
                    )}
                  >
                    {level >= MAX_PITCHES_PER_SLICE ? '全部 2048' : level}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-sm leading-6 text-[var(--studio-muted)]">{PASS_DESCRIPTIONS[passK]}</p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/10">
              <canvas
                ref={canvasRef}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                onClick={handleCanvasSeek}
                className="block aspect-[16/9] w-full cursor-pointer bg-[#0C1B29]"
                aria-label="频谱点阵图，点击可跳转播放位置"
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => togglePlay('original')}
                disabled={!analysis || busyText !== null}
                className="studio-button studio-button-secondary min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {playing === 'original' ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {playing === 'original' ? '暂停原声' : '播放原声'}
              </button>
              <button
                type="button"
                onClick={() => togglePlay('rebuilt')}
                disabled={!analysis || busyText !== null}
                className="studio-button studio-button-primary min-h-11 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {playing === 'rebuilt' ? <Pause className="h-4 w-4" /> : <Waves className="h-4 w-4" />}
                {playing === 'rebuilt' ? '暂停重建声' : `播放重建声（每片 ${passK >= MAX_PITCHES_PER_SLICE ? '全部' : passK} 个音高）`}
              </button>
              <span className="text-sm tabular-nums text-[var(--studio-muted)]">
                {formatDuration(playTime)} / {formatDuration(duration)}
              </span>
              <span className="text-xs text-[var(--studio-dim)]">点频谱图可跳转；播放重建声时切档位会当场变声。</span>
            </div>
          </StudioPanel>

          <StudioPanel className="space-y-3 p-4 sm:p-5" tone="soft">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--studio-text)]">
              <Info className="h-4 w-4" />
              先说清原理，不装魔法
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-6 text-[var(--studio-muted)]">
              <li>这是傅里叶变换，19 世纪的数学，MP3 和语音识别都在用它。</li>
              <li>不是从无到有：一个 beep 只是砖头，原声的信息藏在几千万个砖头的音高、音量和时机参数里，参数总量比原文件还大。</li>
              <li>只拆你自己或有授权的音频。无损重建别人的录音等于复制原作，发布前先确认权利。</li>
            </ul>
          </StudioPanel>
        </div>

        <div className="space-y-4">
          {analysis && stats ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <StudioMetricCard
                  label="时间切片"
                  value={formatCount(analysis.frameCount)}
                  detail={`每片 ${stats.windowMs.toFixed(2)} 毫秒，每 ${stats.hopMs.toFixed(2)} 毫秒一片`}
                />
                <StudioMetricCard
                  label="每片音高"
                  value={passK >= MAX_PITCHES_PER_SLICE ? '全部' : formatCount(passK)}
                  detail={`上限 ${formatCount(MAX_PITCHES_PER_SLICE)} 个`}
                />
                <StudioMetricCard
                  label="当前正弦音"
                  value={formatCount(stats.currentTones)}
                  detail="切片 × 音高 × 声道，真实计算"
                />
                <StudioMetricCard
                  label="全量正弦音"
                  value={formatCount(stats.fullTones)}
                  detail={`${formatDuration(analysis.durationSeconds)} · ${formatCount(analysis.sampleRate)} Hz · ${analysis.channels.length} 声道`}
                />
              </div>
              <StudioPanel className="space-y-3 p-4 sm:p-5">
                <div className="text-sm font-semibold text-[var(--studio-text)]">导出带走</div>
                <p className="text-sm leading-6 text-[var(--studio-muted)]">
                  频谱海报可以直接发内容；重建 WAV 是当前档位拼回去的声音，低档位就是 beep 版旋律。
                </p>
                <button
                  type="button"
                  onClick={exportPng}
                  className="studio-button studio-button-secondary min-h-11 w-full justify-center"
                >
                  <ImageDown className="h-4 w-4" />
                  导出频谱海报 PNG
                </button>
                <button
                  type="button"
                  onClick={exportWav}
                  className="studio-button studio-button-secondary min-h-11 w-full justify-center"
                >
                  <Download className="h-4 w-4" />
                  导出重建 WAV（每片 {passK >= MAX_PITCHES_PER_SLICE ? '全部' : passK} 个音高）
                </button>
              </StudioPanel>
            </>
          ) : (
            <StudioPanel className="p-4 text-sm text-[var(--studio-muted)]" tone="soft">
              {busyText ?? '正在准备演示音…'}
            </StudioPanel>
          )}
        </div>
      </div>
    </StudioPage>
  );
}
