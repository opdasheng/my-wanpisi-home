import test from 'node:test';
import assert from 'node:assert/strict';

import {
  VOICE_PRESETS,
  assessLicense,
  buildCurlCommand,
  buildSrt,
  buildVoiceJob,
  buildVoicePackMarkdown,
  buildVoiceSegments,
  estimateSegmentSeconds,
  formatSrtTimestamp,
  getVoicePreset,
  splitVoiceScript,
  totalDurationSeconds,
} from '../src/features/voiceStudio/utils/voicePlan.ts';

test('VOICE_PRESETS has 4 personas with bilingual design descriptions', () => {
  assert.equal(VOICE_PRESETS.length, 4);
  const ids = VOICE_PRESETS.map((preset) => preset.id);
  assert.deepEqual(ids, ['zh-sales-female', 'en-tiktok-sales', 'ar-friendly-female', 'zh-calm-male']);
  for (const preset of VOICE_PRESETS) {
    assert.ok(preset.designZh.length > 10, preset.id);
    assert.ok(/^[ -~]+$/.test(preset.designEn), `designEn should be English: ${preset.id}`);
    assert.ok(preset.defaultSpeed >= 0.7 && preset.defaultSpeed <= 1.5);
  }
  assert.equal(getVoicePreset('missing').id, 'zh-sales-female');
});

test('splitVoiceScript splits Chinese by sentence punctuation and newlines', () => {
  const segments = splitVoiceScript('姐妹们，这个真的绝了！今晚直播间还有券。\n手慢就没了？链接在左下角', 'zh');
  assert.deepEqual(segments, ['姐妹们，这个真的绝了！', '今晚直播间还有券。', '手慢就没了？', '链接在左下角']);
  assert.deepEqual(splitVoiceScript('  \n ', 'zh'), []);
});

test('splitVoiceScript splits English and protects decimals', () => {
  const segments = splitVoiceScript('Stop scrolling. It costs 3.5 dollars today! Really?', 'en');
  assert.deepEqual(segments, ['Stop scrolling.', 'It costs 3.5 dollars today!', 'Really?']);
});

test('splitVoiceScript splits Arabic by Arabic question mark', () => {
  const segments = splitVoiceScript('مرحباً بالجميع. هل جربتم هذا المنتج؟ الرابط في الأسفل.', 'ar');
  assert.equal(segments.length, 3);
  assert.match(segments[1], /؟/u);
});

test('splitVoiceScript breaks very long sentences into subtitle-sized chunks', () => {
  const longZh = '这款产品真的特别好用，'.repeat(8) + '大家一定要试试。';
  const segments = splitVoiceScript(longZh, 'zh');
  assert.ok(segments.length >= 2);
  for (const segment of segments) {
    assert.ok(Array.from(segment.replace(/\s+/g, '')).length <= 36, segment);
  }
});

test('estimateSegmentSeconds uses per-language rates and speed', () => {
  // 中文 8 字 / 4 字每秒 = 2 秒
  assert.equal(estimateSegmentSeconds('一二三四五六七八', 'zh', 1), 2);
  // 语速翻倍时长减半
  assert.equal(estimateSegmentSeconds('一二三四五六七八', 'zh', 2), 1);
  // 英文 13 词 / 2.6 = 5 秒
  assert.ok(Math.abs(estimateSegmentSeconds('one two three four five six seven eight nine ten eleven twelve thirteen', 'en', 1) - 5) < 1e-9);
  // 阿拉伯语 11 词 / 2.2 = 5 秒
  const ar = Array.from({ length: 11 }, () => 'منتج').join(' ');
  assert.ok(Math.abs(estimateSegmentSeconds(ar, 'ar', 1) - 5) < 1e-9);
  // 短句有最短时长
  assert.equal(estimateSegmentSeconds('好', 'zh', 1), 0.8);
  assert.equal(estimateSegmentSeconds('', 'zh', 1), 0);
});

test('buildVoiceSegments produces contiguous timing and buildSrt formats it', () => {
  const segments = buildVoiceSegments('第一句话说完了。第二句话接着说！', { language: 'zh', speed: 1 });
  assert.equal(segments.length, 2);
  assert.equal(segments[0].startSeconds, 0);
  assert.equal(segments[1].startSeconds, segments[0].endSeconds);
  assert.equal(totalDurationSeconds(segments), segments[1].endSeconds);
  assert.equal(segments[0].unitLabel, '字');

  const srt = buildSrt(segments);
  assert.match(srt, /^1\n00:00:00,000 --> /u);
  assert.match(srt, /\n2\n/u);
  assert.match(srt, /第一句话说完了。/u);
  assert.ok(srt.endsWith('\n'));
  assert.equal(buildSrt([]), '');
});

test('formatSrtTimestamp pads and carries milliseconds', () => {
  assert.equal(formatSrtTimestamp(0), '00:00:00,000');
  assert.equal(formatSrtTimestamp(61.5), '00:01:01,500');
  assert.equal(formatSrtTimestamp(3661.25), '01:01:01,250');
});

test('buildVoiceJob matches the n8n voice_job contract', () => {
  const job = buildVoiceJob({
    providerId: 'voicestudio-local',
    engine: 'tts-1',
    voiceProfile: '',
    language: 'zh',
    scriptText: '  姐妹们，这个绝了。  ',
    speed: 1.05,
    commercialUseConfirmed: false,
  });
  assert.deepEqual(Object.keys(job), [
    'provider',
    'base_url',
    'engine',
    'voice_profile',
    'language',
    'script_text',
    'response_format',
    'speed',
    'commercial_use_confirmed',
    'license_note',
  ]);
  assert.equal(job.provider, 'voicestudio-local');
  assert.equal(job.base_url, 'http://127.0.0.1:3900/v1');
  assert.equal(job.voice_profile, 'REPLACE_WITH_PROFILE_ID');
  assert.equal(job.script_text, '姐妹们，这个绝了。');
  assert.equal(job.response_format, 'mp3');
  assert.equal(job.commercial_use_confirmed, false);
  assert.match(job.license_note, /CC-BY-NC/u);

  const cloud = buildVoiceJob({
    providerId: 'cloud-openai-compat',
    baseUrlOverride: 'https://tts.example.com/v1',
    engine: 'custom-engine',
    voiceProfile: 'matrix-a-zh',
    language: 'en',
    scriptText: 'Stop scrolling.',
    speed: 1,
    commercialUseConfirmed: true,
  });
  assert.equal(cloud.provider, 'cloud-openai-compat');
  assert.equal(cloud.base_url, 'https://tts.example.com/v1');
  assert.equal(cloud.commercial_use_confirmed, true);
});

test('assessLicense covers default, unconfirmed custom, and confirmed custom', () => {
  const def = assessLicense({ engine: 'tts-1', commercialUseConfirmed: true });
  assert.equal(def.status, 'internal-only');
  assert.equal(def.canPublishCommercially, false);
  assert.match(def.message, /非商用/u);

  const omni = assessLicense({ engine: 'OmniVoice', commercialUseConfirmed: true });
  assert.equal(omni.status, 'internal-only');

  const pending = assessLicense({ engine: 'cosyvoice', commercialUseConfirmed: false });
  assert.equal(pending.status, 'needs-confirmation');
  assert.equal(pending.canPublishCommercially, false);

  const ok = assessLicense({ engine: 'cosyvoice', commercialUseConfirmed: true });
  assert.equal(ok.status, 'commercial-ok');
  assert.equal(ok.canPublishCommercially, true);
});

test('buildCurlCommand targets local 3900 and keeps cloud key in env var', () => {
  const local = buildCurlCommand(
    buildVoiceJob({
      providerId: 'voicestudio-local',
      engine: 'tts-1',
      voiceProfile: 'matrix-a-zh',
      language: 'zh',
      scriptText: "it's great，姐妹们",
      speed: 1,
      commercialUseConfirmed: false,
    }),
  );
  assert.match(local, /curl http:\/\/127\.0\.0\.1:3900\/v1\/audio\/speech/u);
  assert.match(local, /GET|audio\/voices/u);
  assert.match(local, /--output voice\.mp3/u);
  assert.doesNotMatch(local, /Authorization/u);
  // 单引号被正确转义，不会把 shell 命令截断
  assert.match(local, /it'\\''s great/u);

  const cloud = buildCurlCommand(
    buildVoiceJob({
      providerId: 'cloud-openai-compat',
      engine: 'custom-engine',
      voiceProfile: 'matrix-a-en',
      language: 'en',
      scriptText: 'Stop scrolling.',
      speed: 1,
      commercialUseConfirmed: true,
    }),
  );
  assert.match(cloud, /Authorization: Bearer \$TTS_API_KEY/u);
  assert.doesNotMatch(cloud, /sk-/u);
});

test('buildVoicePackMarkdown assembles preset, segments, srt, job and license gate', () => {
  const preset = getVoicePreset('zh-sales-female');
  const script = '姐妹们，这个我真的回购第三次了。今晚直播间还有券，手慢就没了。';
  const segments = buildVoiceSegments(script, { language: preset.language, speed: preset.defaultSpeed });
  const job = buildVoiceJob({
    providerId: 'voicestudio-local',
    engine: 'tts-1',
    voiceProfile: '',
    language: preset.language,
    scriptText: script,
    speed: preset.defaultSpeed,
    commercialUseConfirmed: false,
  });
  const pack = buildVoicePackMarkdown({ preset, script, segments, job });

  assert.match(pack, /# 配音制作包 · 中文带货女声/u);
  assert.match(pack, /声音设计（英文/u);
  assert.match(pack, /授权状态：\*\*只能内部测试\*\*/u);
  assert.match(pack, /CC-BY-NC/u);
  assert.match(pack, /## 分段表/u);
  assert.match(pack, /```srt/u);
  assert.match(pack, /"voice_job"/u);
  assert.match(pack, /127\.0\.0\.1:3900\/v1\/audio\/voices/u);
  assert.match(pack, /不克隆真人博主/u);
  assert.match(pack, /标注 AI 配音/u);
});
