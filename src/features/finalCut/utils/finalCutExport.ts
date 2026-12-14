// 成片台真导出：浏览器本地重编码合并 MP4（H.264 + AAC）。
// mediabunny（MPL-2.0）只在这里 dynamic import，独立 chunk，进成片台才加载；
// 全程在本机浏览器处理，文件不上传任何服务器。
// API 按 node_modules/mediabunny/dist/mediabunny.d.ts（1.66.7）核对：
// Input/BlobSource/ALL_FORMATS、getPrimaryVideoTrack、CanvasSink.canvases、
// Output/Mp4OutputFormat/BufferTarget、CanvasSource.add、AudioBufferSource.add、
// output.start/finalize/cancel、target.buffer、canEncodeVideo/canEncodeAudio。

import {
  buildExportPlan,
  containRect,
  estimateVideoBitrate,
  type FinalCutSegmentInput,
} from './finalCutPlan.ts';

export type FinalCutExportSegment = FinalCutSegmentInput & {
  file: File;
  name: string;
  width: number;
  height: number;
};

export type FinalCutExportOptions = {
  /** 原片音量 0–1。0 = 不要原声（也不去解码，省时间）。 */
  originalVolume: number;
  /** 可选配音 / BGM 音轨，从成片 0 秒开始铺，超出总时长截断。 */
  extraAudioFile?: File | null;
  /** 附加音轨音量 0–1。 */
  extraAudioVolume: number;
  /** 进度：已处理帧时间 / 总时长，0–1。 */
  onProgress?: (ratio: number, processedSeconds: number, totalSeconds: number) => void;
  /** 阶段文案（混音中 / 编码中…），给界面显示。 */
  onPhase?: (phase: string) => void;
  /** 取消标志位：界面点取消时置 true。 */
  isCancelled?: () => boolean;
  /** Output 建好后把 output.cancel 交给界面，取消按钮可立即停编码器。 */
  onOutputReady?: (cancelOutput: () => Promise<void>) => void;
};

export type FinalCutExportResult = {
  blob: Blob;
  width: number;
  height: number;
  totalDurationSeconds: number;
  hasAudio: boolean;
  /** 非致命提示：某段原声解码失败被跳过、附加音轨没混上等。 */
  warnings: string[];
};

export class FinalCutExportError extends Error {
  readonly kind: 'unsupported' | 'corrupt' | 'encode' | 'cancelled' | 'invalid';
  constructor(kind: FinalCutExportError['kind'], message: string) {
    super(message);
    this.name = 'FinalCutExportError';
    this.kind = kind;
  }
}

const DEEP_SEA = '#0F1F2E';
const AUDIO_SAMPLE_RATE = 48000;

function cancelledError(): FinalCutExportError {
  return new FinalCutExportError('cancelled', '已取消导出，没有生成文件。片段都还在，可以改完再导。');
}

function throwIfCancelled(options: FinalCutExportOptions) {
  if (options.isCancelled?.()) {
    throw cancelledError();
  }
}

/** 当前浏览器能不能本地导出（WebCodecs 编解码）。界面可提前提示。 */
export function isWebCodecsExportSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof VideoEncoder !== 'undefined' &&
    typeof VideoDecoder !== 'undefined' &&
    typeof AudioEncoder !== 'undefined'
  );
}

type AudioMixJob = {
  file: File;
  label: string;
  /** 在成片时间轴上的起点。 */
  offsetSeconds: number;
  /** 从源音频第几秒开始取。 */
  sourceStartSeconds: number;
  /** 取多长（秒）。 */
  durationSeconds: number;
  volume: number;
};

/**
 * 用 OfflineAudioContext 把各段原声（trim + offset + 原片音量）与附加音轨
 * （从 0 开始、超出总时长截断）混成一个立体声 AudioBuffer。
 * decodeAudioData 失败的（无音轨 / 编码不支持 / 损坏）跳过并记 warning；
 * 一路声音都没有时返回 null（导出时不加音轨）。
 */
async function mixAudio(
  jobs: AudioMixJob[],
  totalDurationSeconds: number,
  options: FinalCutExportOptions,
  warnings: string[],
): Promise<AudioBuffer | null> {
  const activeJobs = jobs.filter((job) => job.volume > 0 && job.durationSeconds > 0);
  if (activeJobs.length === 0 || totalDurationSeconds <= 0) {
    return null;
  }
  if (typeof OfflineAudioContext === 'undefined') {
    warnings.push('当前浏览器不支持离线混音，这次导出没有声音（画面不受影响）。');
    return null;
  }

  const frameCount = Math.max(1, Math.ceil(totalDurationSeconds * AUDIO_SAMPLE_RATE));
  let context: OfflineAudioContext;
  try {
    context = new OfflineAudioContext(2, frameCount, AUDIO_SAMPLE_RATE);
  } catch {
    warnings.push('成片太长，浏览器混音内存不够，这次导出没有声音（画面不受影响）。长片建议分段导出。');
    return null;
  }
  let scheduled = 0;

  for (const job of activeJobs) {
    throwIfCancelled(options);
    let buffer: AudioBuffer;
    try {
      const bytes = await job.file.arrayBuffer();
      buffer = await decodeAudioBytes(context, bytes);
    } catch {
      warnings.push(
        `${job.label}的声音读不出来（可能没有音轨，或浏览器不支持它的音频编码），这一路声音已跳过，画面照常导出。`,
      );
      continue;
    }
    if (buffer.duration <= job.sourceStartSeconds) {
      continue;
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = Math.min(1, Math.max(0, job.volume));
    source.connect(gain);
    gain.connect(context.destination);
    const playDuration = Math.min(
      job.durationSeconds,
      buffer.duration - job.sourceStartSeconds,
      totalDurationSeconds - job.offsetSeconds,
    );
    if (playDuration <= 0) {
      continue;
    }
    source.start(job.offsetSeconds, job.sourceStartSeconds, playDuration);
    scheduled += 1;
  }

  if (scheduled === 0) {
    return null;
  }
  throwIfCancelled(options);
  try {
    return await context.startRendering();
  } catch {
    if (options.isCancelled?.()) {
      throw cancelledError();
    }
    warnings.push('混音渲染失败（多半是成片太长、内存不够），这次导出没有声音，画面不受影响。');
    return null;
  }
}

/** decodeAudioData：优先 Promise 形式，老 Safari 只有回调形式时兜底。 */
function decodeAudioBytes(context: OfflineAudioContext, bytes: ArrayBuffer): Promise<AudioBuffer> {
  return new Promise<AudioBuffer>((resolve, reject) => {
    let maybePromise: Promise<AudioBuffer> | undefined;
    try {
      maybePromise = context.decodeAudioData(bytes, resolve, reject) as
        | Promise<AudioBuffer>
        | undefined;
    } catch (error) {
      reject(error);
      return;
    }
    if (maybePromise && typeof maybePromise.then === 'function') {
      maybePromise.then(resolve, reject);
    }
  });
}

/**
 * 合并导出 MP4。目标尺寸 = 第一段尺寸（偶数化、宽上限 1080 等比缩小），
 * 不同尺寸的段 contain 放进画布、四周深海底色 letterbox，不裁切不拉伸。
 */
export async function exportFinalCutMp4(
  segments: FinalCutExportSegment[],
  options: FinalCutExportOptions,
): Promise<FinalCutExportResult> {
  const plan = buildExportPlan(segments);
  if (plan.errors.length > 0) {
    throw new FinalCutExportError('invalid', plan.errors.join('\n'));
  }
  if (!isWebCodecsExportSupported()) {
    throw new FinalCutExportError(
      'unsupported',
      '当前浏览器不支持 WebCodecs 本地编码，没法在页面里导出 MP4。请换新版 Chrome / Edge（电脑端最稳）再试；片段排序和封面截取不受影响。',
    );
  }

  const { width: targetWidth, height: targetHeight } = plan.targetSize;
  const totalDuration = plan.totalDurationSeconds;
  const bitrate = estimateVideoBitrate(targetWidth, targetHeight);
  const warnings: string[] = [];

  options.onPhase?.('正在加载本地编码引擎…');
  let mediabunny: typeof import('mediabunny');
  try {
    mediabunny = await import('mediabunny');
  } catch {
    throw new FinalCutExportError(
      'encode',
      '本地编码引擎加载失败（网络中断或页面版本已更新）。请刷新页面后重试，片段需要重新拖入。',
    );
  }
  const {
    ALL_FORMATS,
    AudioBufferSource,
    BlobSource,
    BufferTarget,
    CanvasSink,
    CanvasSource,
    Input,
    Mp4OutputFormat,
    Output,
    canEncodeAudio,
    canEncodeVideo,
  } = mediabunny;

  throwIfCancelled(options);
  const canEncodeH264 = await canEncodeVideo('avc', {
    width: targetWidth,
    height: targetHeight,
    bitrate,
  }).catch(() => false);
  if (!canEncodeH264) {
    throw new FinalCutExportError(
      'unsupported',
      `当前浏览器编不了 ${targetWidth}×${targetHeight} 的 H.264 视频（WebCodecs 编码器不可用）。请换新版 Chrome / Edge 再试，或把第一段换成更小的分辨率。`,
    );
  }

  // —— 混音（先混，知道有没有声音，再决定加不加音轨）——
  options.onPhase?.('正在混音（原声 + 配音/BGM）…');
  const audioJobs: AudioMixJob[] = plan.segments.map((segment, index) => ({
    file: segments[index].file,
    label: `第 ${index + 1} 段「${segments[index].name}」`,
    offsetSeconds: segment.startOffsetSeconds,
    sourceStartSeconds: segment.sourceStartSeconds,
    durationSeconds: segment.effectiveDurationSeconds,
    volume: options.originalVolume,
  }));
  if (options.extraAudioFile) {
    audioJobs.push({
      file: options.extraAudioFile,
      label: `附加音轨「${options.extraAudioFile.name}」`,
      offsetSeconds: 0,
      sourceStartSeconds: 0,
      durationSeconds: totalDuration,
      volume: options.extraAudioVolume,
    });
  }
  let mixedAudio = await mixAudio(audioJobs, totalDuration, options, warnings);
  throwIfCancelled(options);

  if (mixedAudio) {
    const canEncodeAac = await canEncodeAudio('aac', {
      numberOfChannels: 2,
      sampleRate: AUDIO_SAMPLE_RATE,
      bitrate: 128000,
    }).catch(() => false);
    if (!canEncodeAac) {
      warnings.push('当前浏览器编不了 AAC 音频，这次导出只有画面、没有声音。换 Chrome / Edge 可带声音导出。');
      mixedAudio = null;
    }
  }

  // —— 建输出 ——
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new FinalCutExportError('encode', '浏览器画布（Canvas）不可用，没法编码画面。请刷新页面后重试。');
  }

  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat(),
    target,
  });
  const videoSource = new CanvasSource(canvas, { codec: 'avc', bitrate });
  output.addVideoTrack(videoSource);
  const audioSource = mixedAudio ? new AudioBufferSource({ codec: 'aac', bitrate: 128000 }) : null;
  if (audioSource) {
    output.addAudioTrack(audioSource);
  }

  let outputCancelRequested = false;
  const cancelOutput = async () => {
    if (outputCancelRequested) {
      return;
    }
    outputCancelRequested = true;
    try {
      await output.cancel();
    } catch {
      // 已经结束/已取消时 cancel 可能抛错，忽略即可。
    }
  };
  options.onOutputReady?.(cancelOutput);

  const drawFrame = (sourceCanvas: HTMLCanvasElement | OffscreenCanvas) => {
    ctx.fillStyle = DEEP_SEA;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    const rect = containRect(sourceCanvas.width, sourceCanvas.height, targetWidth, targetHeight);
    ctx.drawImage(sourceCanvas, rect.x, rect.y, rect.width, rect.height);
  };

  try {
    await output.start();
    throwIfCancelled(options);

    // 音频整段喂入（不阻塞画面编码，两路并行进 muxer），最后统一 await。
    let audioError: unknown = null;
    const audioPromise =
      audioSource && mixedAudio
        ? audioSource.add(mixedAudio).catch((error: unknown) => {
            audioError = error;
          })
        : Promise.resolve();

    options.onPhase?.('正在逐帧编码画面…');
    options.onProgress?.(0, 0, totalDuration);

    for (let index = 0; index < plan.segments.length; index += 1) {
      const segment = plan.segments[index];
      const clip = segments[index];
      throwIfCancelled(options);

      const input = new Input({
        source: new BlobSource(clip.file),
        formats: ALL_FORMATS,
      });
      try {
        const readable = await input.canRead().catch(() => false);
        if (!readable) {
          throw new FinalCutExportError(
            'corrupt',
            `第 ${index + 1} 段「${clip.name}」读不出来：文件可能损坏，或是浏览器不支持的格式（如某些 MKV/HEVC）。请先转成 MP4（H.264）再拖进来。`,
          );
        }
        const track = await input.getPrimaryVideoTrack();
        if (!track) {
          throw new FinalCutExportError(
            'corrupt',
            `第 ${index + 1} 段「${clip.name}」里没有视频画面（可能只是音频文件），请换一段视频。`,
          );
        }
        const decodable = await track.canDecode().catch(() => false);
        if (!decodable) {
          throw new FinalCutExportError(
            'corrupt',
            `第 ${index + 1} 段「${clip.name}」的视频编码当前浏览器解不了（常见于 HEVC/H.265）。请先转成 MP4（H.264）再拖进来。`,
          );
        }

        // 文件时间轴不一定从 0 开始：以轨道首帧时间为基准对齐掐头/去尾。
        const baseTimestamp = await track.getFirstTimestamp().catch(() => 0);
        const sink = new CanvasSink(track);
        const segmentEndOffset = segment.startOffsetSeconds + segment.effectiveDurationSeconds;

        type PendingFrame = {
          canvas: HTMLCanvasElement | OffscreenCanvas;
          outTimestamp: number;
          outDuration: number;
        };
        let pending: PendingFrame | null = null;
        let frameCount = 0;

        const flushPending = async (durationOverride?: number) => {
          if (!pending) {
            return;
          }
          const frame = pending;
          pending = null;
          const duration = durationOverride ?? frame.outDuration;
          if (duration <= 0) {
            return;
          }
          drawFrame(frame.canvas);
          await videoSource.add(
            frame.outTimestamp,
            duration,
            frameCount === 0 ? { keyFrame: true } : undefined,
          );
          frameCount += 1;
          const processed = Math.min(totalDuration, frame.outTimestamp + duration);
          options.onProgress?.(
            totalDuration > 0 ? processed / totalDuration : 0,
            processed,
            totalDuration,
          );
        };

        const frameIterator = sink.canvases(
          baseTimestamp + segment.sourceStartSeconds,
          baseTimestamp + segment.sourceEndSeconds,
        );
        for await (const wrapped of frameIterator) {
          throwIfCancelled(options);
          // 帧在成片时间轴上的位置（掐头前的帧 relTimestamp 为负，要裁掉已过去的部分）。
          const relTimestamp = wrapped.timestamp - baseTimestamp - segment.sourceStartSeconds;
          if (relTimestamp + wrapped.duration <= 0) {
            continue;
          }
          const clippedHead = Math.max(0, -relTimestamp);
          const outTimestamp = segment.startOffsetSeconds + Math.max(0, relTimestamp);
          if (outTimestamp >= segmentEndOffset) {
            break;
          }
          const outDuration = Math.min(
            wrapped.duration - clippedHead,
            segmentEndOffset - outTimestamp,
          );
          if (outDuration <= 0) {
            continue;
          }
          // 缓冲一帧：段内帧用自身 duration，最后一帧在段尾补齐到段长。
          await flushPending();
          pending = { canvas: wrapped.canvas, outTimestamp, outDuration };
        }
        throwIfCancelled(options);
        if (pending) {
          await flushPending(segmentEndOffset - pending.outTimestamp);
        }
        if (frameCount === 0) {
          throw new FinalCutExportError(
            'corrupt',
            `第 ${index + 1} 段「${clip.name}」在掐头去尾的区间里没有读到画面帧，文件可能损坏。请检查这段能不能正常播放，或调整掐头/去尾秒数。`,
          );
        }
        options.onProgress?.(
          totalDuration > 0 ? Math.min(1, segmentEndOffset / totalDuration) : 0,
          Math.min(totalDuration, segmentEndOffset),
          totalDuration,
        );
      } finally {
        input.dispose();
      }
    }

    await audioPromise;
    throwIfCancelled(options);
    if (audioError) {
      throw audioError;
    }

    options.onPhase?.('正在封装 MP4…');
    await output.finalize();
  } catch (error) {
    if (options.isCancelled?.()) {
      await cancelOutput();
      throw cancelledError();
    }
    await cancelOutput();
    if (error instanceof FinalCutExportError) {
      throw error;
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new FinalCutExportError(
      'encode',
      `导出编码失败：${detail}。常见原因是浏览器编码器中途出错或内存不够——请关掉其他占内存的页面、缩短片段后重试，长片建议分段导出。`,
    );
  }

  if (!target.buffer) {
    throw new FinalCutExportError('encode', '导出结束但没有拿到 MP4 数据，请刷新页面后重试。');
  }
  options.onProgress?.(1, totalDuration, totalDuration);

  return {
    blob: new Blob([target.buffer], { type: 'video/mp4' }),
    width: targetWidth,
    height: targetHeight,
    totalDurationSeconds: totalDuration,
    hasAudio: Boolean(mixedAudio),
    warnings,
  };
}
