import test from 'node:test';
import assert from 'node:assert/strict';

import {
  FFT_SIZE,
  MAX_PITCHES_PER_SLICE,
  PASS_LEVELS,
  analyzeAudio,
  binFrequency,
  encodeWav,
  fft,
  formatCount,
  formatDuration,
  frameCountFor,
  reconstructAudio,
  synthesizeDemoMelody,
  toneCount,
} from '../src/features/soundLab/utils/soundLab.ts';

function rmsError(a: Float32Array, b: Float32Array): number {
  let sum = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    sum += (a[i] - b[i]) ** 2;
  }
  return Math.sqrt(sum / length);
}

function makeTestSignal(sampleRate = 48000, seconds = 1): Float32Array {
  const samples = new Float32Array(Math.floor(sampleRate * seconds));
  for (let i = 0; i < samples.length; i += 1) {
    const t = i / sampleRate;
    samples[i] =
      0.5 * Math.sin(2 * Math.PI * 440 * t) +
      0.3 * Math.sin(2 * Math.PI * 1320 * t + 0.7) +
      0.15 * Math.sin(2 * Math.PI * 5230 * t + 1.9);
  }
  return samples;
}

test('fft finds the known bin of a pure sine and inverts cleanly', () => {
  const n = 1024;
  const bin = 64;
  const re = new Float64Array(n);
  const im = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    re[i] = Math.sin((2 * Math.PI * bin * i) / n);
  }
  const original = Float64Array.from(re);
  fft(re, im);
  let peakBin = 0;
  let peakMag = 0;
  for (let i = 0; i <= n / 2; i += 1) {
    const mag = Math.hypot(re[i], im[i]);
    if (mag > peakMag) {
      peakMag = mag;
      peakBin = i;
    }
  }
  assert.equal(peakBin, bin);
  assert.ok(Math.abs(peakMag - n / 2) < 1e-6, `peak magnitude ${peakMag}`);
  fft(re, im, true);
  for (let i = 0; i < n; i += 1) {
    assert.ok(Math.abs(re[i] - original[i]) < 1e-9);
    assert.ok(Math.abs(im[i]) < 1e-9);
  }
  assert.throws(() => fft(new Float64Array(100), new Float64Array(100)));
});

test('full reconstruction matches the original sample for sample', () => {
  const sampleRate = 48000;
  const signal = makeTestSignal(sampleRate, 1);
  const analysis = analyzeAudio([signal], sampleRate);
  const [rebuilt] = reconstructAudio(analysis, MAX_PITCHES_PER_SLICE);
  assert.equal(rebuilt.length, signal.length);
  const error = rmsError(signal, rebuilt);
  assert.ok(error < 1e-5, `full reconstruction RMS error ${error}`);
});

test('keeping 1 pitch per slice is audibly lossy, error shrinks as pitches grow', () => {
  const sampleRate = 48000;
  const signal = makeTestSignal(sampleRate, 1);
  const analysis = analyzeAudio([signal], sampleRate);
  const errorAt = (k: number) => rmsError(signal, reconstructAudio(analysis, k)[0]);
  const error1 = errorAt(1);
  const error32 = errorAt(32);
  const errorFull = errorAt(MAX_PITCHES_PER_SLICE);
  assert.ok(error1 > 0.05, `top-1 RMS error ${error1} should be clearly lossy`);
  assert.ok(error32 < error1, `top-32 ${error32} < top-1 ${error1}`);
  assert.ok(errorFull < error32);
  assert.ok(errorFull < 1e-5);
});

test('tone counts are real: slices × pitches × channels', () => {
  const sampleRate = 48000;
  const signal = makeTestSignal(sampleRate, 2);
  const stereo = analyzeAudio([signal, signal], sampleRate);
  assert.equal(stereo.frameCount, frameCountFor(signal.length));
  assert.equal(toneCount(stereo, 1), stereo.frameCount * 2);
  assert.equal(toneCount(stereo, 32), stereo.frameCount * 32 * 2);
  assert.equal(
    toneCount(stereo, MAX_PITCHES_PER_SLICE),
    stereo.frameCount * MAX_PITCHES_PER_SLICE * 2,
  );
  // 超过上限的档位被夹住，不虚报
  assert.equal(toneCount(stereo, 99999), toneCount(stereo, MAX_PITCHES_PER_SLICE));
  assert.deepEqual([...PASS_LEVELS], [1, 6, 32, 256, 2048]);
  assert.equal(FFT_SIZE, 4096);
  // 48kHz 下窗长 85.33ms、步进 42.67ms，与原帖口径一致
  assert.ok(Math.abs((FFT_SIZE / sampleRate) * 1000 - 85.33) < 0.01);
  assert.ok(Math.abs(binFrequency(2048, sampleRate) - 24000) < 1e-9);
});

test('encodeWav writes a valid 16-bit PCM header and data', () => {
  const sampleRate = 44100;
  const left = new Float32Array([0, 0.5, -0.5, 1, -1]);
  const right = new Float32Array([0.25, -0.25, 0.75, -0.75, 0]);
  const wav = encodeWav([left, right], sampleRate);
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const ascii = (offset: number, length: number) =>
    String.fromCharCode(...wav.slice(offset, offset + length));
  assert.equal(ascii(0, 4), 'RIFF');
  assert.equal(ascii(8, 4), 'WAVE');
  assert.equal(ascii(12, 4), 'fmt ');
  assert.equal(ascii(36, 4), 'data');
  assert.equal(view.getUint16(20, true), 1); // PCM
  assert.equal(view.getUint16(22, true), 2); // 双声道
  assert.equal(view.getUint32(24, true), sampleRate);
  assert.equal(view.getUint16(34, true), 16);
  assert.equal(view.getUint32(40, true), 5 * 2 * 2);
  assert.equal(wav.length, 44 + 20);
  assert.equal(view.getUint32(4, true), wav.length - 8);
  // 第一个采样左声道 0、第二个采样左声道 0.5 → 16384（四舍五入）
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(44 + 4, true), Math.round(0.5 * 32767));
});

test('demo melody is stereo, 8 seconds, and does not clip', () => {
  const sampleRate = 48000;
  const [left, right] = synthesizeDemoMelody(sampleRate);
  assert.equal(left.length, sampleRate * 8);
  assert.equal(right.length, left.length);
  let peak = 0;
  let energy = 0;
  for (let i = 0; i < left.length; i += 1) {
    peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
    energy += left[i] * left[i];
  }
  assert.ok(peak <= 0.92, `peak ${peak}`);
  assert.ok(peak > 0.3, 'demo should be clearly audible');
  assert.ok(energy > 0);
  // 演示音全量重建也应无损
  const analysis = analyzeAudio([left, right], sampleRate);
  const rebuilt = reconstructAudio(analysis, MAX_PITCHES_PER_SLICE);
  assert.ok(rmsError(left, rebuilt[0]) < 1e-5);
  assert.ok(rmsError(right, rebuilt[1]) < 1e-5);
});

test('formatters render counts and durations for the UI', () => {
  assert.equal(formatCount(34029979), '34,029,979');
  assert.equal(formatDuration(0), '0:00');
  assert.equal(formatDuration(65), '1:05');
  assert.equal(formatDuration(359), '5:59');
});
