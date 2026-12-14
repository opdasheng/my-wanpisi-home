// 声音拆解（SoundLab）纯逻辑层：FFT / STFT / iSTFT / WAV 编码 / 演示音合成。
// 原理是傅里叶变换：任何声音都能拆成许多正弦小音（不同音高、音量、时机），
// 再叠加回去。保留的音高越多，重建越接近原声；全部保留时与原声一致。
// 注意：这不是「从无到有」——原声的信息就藏在这些正弦音的参数里。

export const FFT_SIZE = 4096;
export const HOP_SIZE = 2048;
/** 每片可保留的音高数上限：bin 1..2048（不含直流分量 bin 0）。 */
export const MAX_PITCHES_PER_SLICE = FFT_SIZE / 2;
export const PASS_LEVELS = [1, 6, 32, 256, MAX_PITCHES_PER_SLICE] as const;
export const MAX_ANALYZE_SECONDS = 60;

const BIN_COUNT = FFT_SIZE / 2 + 1; // 0..2048，共 2049 个 bin
const PAD = FFT_SIZE / 2;

/** 迭代 radix-2 FFT。re/im 原地变换；inverse=true 时做逆变换并除以 N。 */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length;
  if (n === 0 || (n & (n - 1)) !== 0) {
    throw new Error(`FFT 长度必须是 2 的幂，收到 ${n}`);
  }
  // 位反转置换
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) {
      j ^= bit;
    }
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  const sign = inverse ? 1 : -1;
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (sign * 2 * Math.PI) / len;
    const wRe = Math.cos(ang);
    const wIm = Math.sin(ang);
    const half = len >> 1;
    for (let i = 0; i < n; i += len) {
      let curRe = 1;
      let curIm = 0;
      for (let k = 0; k < half; k += 1) {
        const aRe = re[i + k];
        const aIm = im[i + k];
        const bRe = re[i + k + half] * curRe - im[i + k + half] * curIm;
        const bIm = re[i + k + half] * curIm + im[i + k + half] * curRe;
        re[i + k] = aRe + bRe;
        im[i + k] = aIm + bIm;
        re[i + k + half] = aRe - bRe;
        im[i + k + half] = aIm - bIm;
        const nextRe = curRe * wRe - curIm * wIm;
        curIm = curRe * wIm + curIm * wRe;
        curRe = nextRe;
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i += 1) {
      re[i] /= n;
      im[i] /= n;
    }
  }
}

function hannWindow(size: number): Float64Array {
  const window = new Float64Array(size);
  for (let i = 0; i < size; i += 1) {
    window[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  }
  return window;
}

const WINDOW = hannWindow(FFT_SIZE);

export type ChannelAnalysis = {
  /** 每帧 bin 0..2048 的实部，frame-major。 */
  re: Float32Array;
  im: Float32Array;
  /** 每帧 bin 1..2048 按幅度从强到弱排序的 bin 号，frame-major。 */
  rankedBins: Uint16Array;
};

export type SoundAnalysis = {
  sampleRate: number;
  sampleCount: number;
  durationSeconds: number;
  frameCount: number;
  fftSize: number;
  hopSize: number;
  channels: ChannelAnalysis[];
  maxMagnitude: number;
};

export function frameCountFor(sampleCount: number): number {
  return Math.max(1, Math.ceil(sampleCount / HOP_SIZE) + 1);
}

function analyzeFrame(
  samples: Float32Array,
  frameIndex: number,
  channel: ChannelAnalysis,
  scratchRe: Float64Array,
  scratchIm: Float64Array,
): number {
  const start = frameIndex * HOP_SIZE - PAD;
  for (let i = 0; i < FFT_SIZE; i += 1) {
    const idx = start + i;
    const sample = idx >= 0 && idx < samples.length ? samples[idx] : 0;
    scratchRe[i] = sample * WINDOW[i];
    scratchIm[i] = 0;
  }
  fft(scratchRe, scratchIm);
  const base = frameIndex * BIN_COUNT;
  let frameMax = 0;
  for (let bin = 0; bin < BIN_COUNT; bin += 1) {
    channel.re[base + bin] = scratchRe[bin];
    channel.im[base + bin] = scratchIm[bin];
    const mag = Math.hypot(scratchRe[bin], scratchIm[bin]);
    if (mag > frameMax) frameMax = mag;
  }
  // bin 1..2048 按幅度排序，供任意档位 top-K 直接取用
  const bins = new Array<number>(MAX_PITCHES_PER_SLICE);
  for (let i = 0; i < MAX_PITCHES_PER_SLICE; i += 1) bins[i] = i + 1;
  bins.sort((a, b) => {
    const magA = scratchRe[a] * scratchRe[a] + scratchIm[a] * scratchIm[a];
    const magB = scratchRe[b] * scratchRe[b] + scratchIm[b] * scratchIm[b];
    return magB - magA;
  });
  channel.rankedBins.set(bins, frameIndex * MAX_PITCHES_PER_SLICE);
  return frameMax;
}

function emptyChannel(frameCount: number): ChannelAnalysis {
  return {
    re: new Float32Array(frameCount * BIN_COUNT),
    im: new Float32Array(frameCount * BIN_COUNT),
    rankedBins: new Uint16Array(frameCount * MAX_PITCHES_PER_SLICE),
  };
}

/** 同步分析（测试与短音频用）。channels 为各声道采样，长度以最短为准。 */
export function analyzeAudio(channels: Float32Array[], sampleRate: number): SoundAnalysis {
  const sampleCount = Math.min(...channels.map((c) => c.length));
  const frameCount = frameCountFor(sampleCount);
  const scratchRe = new Float64Array(FFT_SIZE);
  const scratchIm = new Float64Array(FFT_SIZE);
  let maxMagnitude = 0;
  const analyzed = channels.map((samples) => {
    const channel = emptyChannel(frameCount);
    for (let frame = 0; frame < frameCount; frame += 1) {
      const frameMax = analyzeFrame(samples, frame, channel, scratchRe, scratchIm);
      if (frameMax > maxMagnitude) maxMagnitude = frameMax;
    }
    return channel;
  });
  return {
    sampleRate,
    sampleCount,
    durationSeconds: sampleCount / sampleRate,
    frameCount,
    fftSize: FFT_SIZE,
    hopSize: HOP_SIZE,
    channels: analyzed,
    maxMagnitude,
  };
}

/** 分片异步分析，避免长音频卡死 UI；onProgress 收到 0..1。 */
export async function analyzeAudioAsync(
  channels: Float32Array[],
  sampleRate: number,
  onProgress?: (ratio: number) => void,
): Promise<SoundAnalysis> {
  const sampleCount = Math.min(...channels.map((c) => c.length));
  const frameCount = frameCountFor(sampleCount);
  const scratchRe = new Float64Array(FFT_SIZE);
  const scratchIm = new Float64Array(FFT_SIZE);
  const analyzed = channels.map(() => emptyChannel(frameCount));
  let maxMagnitude = 0;
  const totalWork = frameCount * channels.length;
  let doneWork = 0;
  const CHUNK_FRAMES = 96;
  for (let c = 0; c < channels.length; c += 1) {
    for (let frame = 0; frame < frameCount; frame += 1) {
      const frameMax = analyzeFrame(channels[c], frame, analyzed[c], scratchRe, scratchIm);
      if (frameMax > maxMagnitude) maxMagnitude = frameMax;
      doneWork += 1;
      if (doneWork % CHUNK_FRAMES === 0) {
        onProgress?.(doneWork / totalWork);
        // 让出主线程，进度条和界面能刷新
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
    }
  }
  onProgress?.(1);
  return {
    sampleRate,
    sampleCount,
    durationSeconds: sampleCount / sampleRate,
    frameCount,
    fftSize: FFT_SIZE,
    hopSize: HOP_SIZE,
    channels: analyzed,
    maxMagnitude,
  };
}

/**
 * 按「每片保留最强 K 个音高」重建各声道（iSTFT 重叠相加）。
 * K = MAX_PITCHES_PER_SLICE（全部）时与原声一致（浮点误差级）。
 */
export function reconstructAudio(analysis: SoundAnalysis, pitchesPerSlice: number): Float32Array[] {
  const k = Math.max(0, Math.min(MAX_PITCHES_PER_SLICE, Math.floor(pitchesPerSlice)));
  const { frameCount, sampleCount } = analysis;
  const outLength = frameCount * HOP_SIZE + PAD;
  return analysis.channels.map((channel) => {
    const out = new Float64Array(outLength);
    const envelope = new Float64Array(outLength);
    const scratchRe = new Float64Array(FFT_SIZE);
    const scratchIm = new Float64Array(FFT_SIZE);
    for (let frame = 0; frame < frameCount; frame += 1) {
      scratchRe.fill(0);
      scratchIm.fill(0);
      const base = frame * BIN_COUNT;
      // 直流分量始终保留（不计入音高数），保证全量重建无损
      scratchRe[0] = channel.re[base];
      scratchIm[0] = channel.im[base];
      const rankBase = frame * MAX_PITCHES_PER_SLICE;
      for (let i = 0; i < k; i += 1) {
        const bin = channel.rankedBins[rankBase + i];
        scratchRe[bin] = channel.re[base + bin];
        scratchIm[bin] = channel.im[base + bin];
        if (bin < FFT_SIZE / 2) {
          scratchRe[FFT_SIZE - bin] = channel.re[base + bin];
          scratchIm[FFT_SIZE - bin] = -channel.im[base + bin];
        }
      }
      fft(scratchRe, scratchIm, true);
      const start = frame * HOP_SIZE;
      for (let i = 0; i < FFT_SIZE; i += 1) {
        const idx = start + i;
        if (idx >= outLength) break;
        out[idx] += scratchRe[i] * WINDOW[i];
        envelope[idx] += WINDOW[i] * WINDOW[i];
      }
    }
    const result = new Float32Array(sampleCount);
    for (let i = 0; i < sampleCount; i += 1) {
      const idx = i + PAD;
      result[i] = envelope[idx] > 1e-8 ? out[idx] / envelope[idx] : 0;
    }
    return result;
  });
}

/** 某个档位下真实用到的正弦音总数（切片数 × 每片音高 × 声道数）。 */
export function toneCount(analysis: SoundAnalysis, pitchesPerSlice: number): number {
  const k = Math.max(0, Math.min(MAX_PITCHES_PER_SLICE, Math.floor(pitchesPerSlice)));
  return analysis.frameCount * k * analysis.channels.length;
}

export function binFrequency(bin: number, sampleRate: number): number {
  return (bin * sampleRate) / FFT_SIZE;
}

export function magnitudeAt(channel: ChannelAnalysis, frame: number, bin: number): number {
  const idx = frame * BIN_COUNT + bin;
  return Math.hypot(channel.re[idx], channel.im[idx]);
}

/** 16-bit PCM WAV 编码（交织声道）。 */
export function encodeWav(channels: Float32Array[], sampleRate: number): Uint8Array {
  const channelCount = channels.length;
  const sampleCount = Math.min(...channels.map((c) => c.length));
  const bytesPerSample = 2;
  const dataSize = sampleCount * channelCount * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channelCount, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channelCount * bytesPerSample, true);
  view.setUint16(32, channelCount * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < sampleCount; i += 1) {
    for (let c = 0; c < channelCount; c += 1) {
      const clamped = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, Math.round(clamped * 32767), true);
      offset += 2;
    }
  }
  return new Uint8Array(buffer);
}

/**
 * 内置演示音：浏览器内合成的一段旋律 + 和声垫 + 低音，零版权。
 * 让用户没有音频文件时也能立刻拆解、试听各档位。
 */
export function synthesizeDemoMelody(sampleRate: number): Float32Array[] {
  const durationSeconds = 8;
  const sampleCount = Math.floor(sampleRate * durationSeconds);
  const left = new Float32Array(sampleCount);
  const right = new Float32Array(sampleCount);

  // C 大调五声音阶旋律（频率 Hz），每音 0.5 秒
  const melody = [
    523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0,
    523.25, 587.33, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25,
  ];
  // 每 2 秒一个和弦垫（C / Am / F / G）
  const chords = [
    [261.63, 329.63, 392.0],
    [220.0, 261.63, 329.63],
    [174.61, 220.0, 261.63],
    [196.0, 246.94, 293.66],
  ];
  const bassRoots = [130.81, 110.0, 87.31, 98.0];

  const addTone = (
    freq: number,
    startSec: number,
    lengthSec: number,
    gain: number,
    harmonics: number[],
    pan: number,
  ) => {
    const start = Math.floor(startSec * sampleRate);
    const length = Math.floor(lengthSec * sampleRate);
    const leftGain = gain * Math.cos(((pan + 1) * Math.PI) / 4);
    const rightGain = gain * Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < length && start + i < sampleCount; i += 1) {
      const t = i / sampleRate;
      const attack = Math.min(1, t / 0.02);
      const release = Math.min(1, (lengthSec - t) / 0.08);
      const envelope = attack * Math.max(0, release) * Math.exp(-t * 1.6);
      let value = 0;
      harmonics.forEach((harmonicGain, index) => {
        value += harmonicGain * Math.sin(2 * Math.PI * freq * (index + 1) * t);
      });
      left[start + i] += value * envelope * leftGain;
      right[start + i] += value * envelope * rightGain;
    }
  };

  melody.forEach((freq, index) => {
    addTone(freq, index * 0.5, 0.62, 0.34, [1, 0.42, 0.18, 0.07], index % 2 === 0 ? -0.25 : 0.25);
  });
  chords.forEach((chord, index) => {
    chord.forEach((freq, voice) => {
      addTone(freq, index * 2, 2.1, 0.1, [1, 0.25, 0.08], (voice - 1) * 0.4);
    });
    addTone(bassRoots[index], index * 2, 1.9, 0.22, [1, 0.3], 0);
    addTone(bassRoots[index] * 2, index * 2 + 1, 0.9, 0.12, [1, 0.2], 0);
  });

  // 归一化，避免削波
  let peak = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  }
  if (peak > 0.92) {
    const scale = 0.92 / peak;
    for (let i = 0; i < sampleCount; i += 1) {
      left[i] *= scale;
      right[i] *= scale;
    }
  }
  return [left, right];
}

export function formatCount(value: number): string {
  return Math.round(value).toLocaleString('zh-CN');
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
