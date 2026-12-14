import test from 'node:test';
import assert from 'node:assert/strict';

import {
  EN_MAX_WORDS_PER_SEGMENT,
  ZH_MAX_CHARS_PER_SEGMENT,
  buildChecklist,
  buildColabAgentInstruction,
  buildFlowSegmentPrompt,
  buildPortraitPrompt,
  buildProductionPackMarkdown,
  estimatePlan,
  splitChineseScript,
  splitEnglishScript,
  splitScript,
} from '../src/features/digitalHuman/utils/digitalHumanPlan.ts';

test('splitChineseScript packs sentences into ~34-char segments', () => {
  const script =
    '大家好，我是这条视频的主讲人。今天只讲一件事：数字人不用先买一堆工具。先把定妆照做对，再把台词拆成八秒一段。画面交给 Flow，声音用自己的原声克隆。最后逐段验收，拼起来就是一条能发的口播。';
  const segments = splitChineseScript(script);

  assert.ok(segments.length >= 3);
  for (const segment of segments) {
    assert.ok(
      Array.from(segment.replace(/\s+/g, '')).length <= ZH_MAX_CHARS_PER_SEGMENT,
      `segment too long: ${segment}`,
    );
  }
  assert.equal(segments.join(''), script);
});

test('splitChineseScript hard-splits a long sentence without punctuation', () => {
  const segments = splitChineseScript('这'.repeat(80));

  assert.equal(segments.length, 3);
  assert.equal(segments.join('').length, 80);
});

test('splitChineseScript returns empty for blank input', () => {
  assert.deepEqual(splitChineseScript('  \n '), []);
});

test('splitEnglishScript packs sentences into ~20-word segments', () => {
  const script =
    'Hello everyone, welcome back to the channel. Today we are building a digital human pipeline step by step, without buying a pile of new tools first. Let us start with the portrait photo.';
  const segments = splitEnglishScript(script);

  assert.ok(segments.length >= 2);
  for (const segment of segments) {
    assert.ok(segment.split(/\s+/).filter(Boolean).length <= EN_MAX_WORDS_PER_SEGMENT, segment);
  }
});

test('splitScript picks the splitter by route and detects language for visual-only', () => {
  assert.ok(splitScript('你好世界。今天讲数字人。', 'visual-only').length >= 1);
  const english = splitScript(
    'This is a fairly long English sentence that keeps going with more and more words added to it here today now.',
    'visual-only',
  );
  for (const segment of english) {
    assert.ok(segment.split(/\s+/).filter(Boolean).length <= EN_MAX_WORDS_PER_SEGMENT, segment);
  }
});

test('estimatePlan counts credits per route and checks remaining balance', () => {
  const zh = estimatePlan({ segmentCount: 40, route: 'zh-clone', tierId: 'pro-1000', usedCredits: 0 });
  assert.equal(zh.flowCredits, 960);
  assert.equal(zh.colabUnits, 80);
  assert.equal(zh.durationSeconds, 320);
  assert.equal(zh.enough, true);
  assert.equal(zh.creditsAfter, 40);

  const short = estimatePlan({ segmentCount: 10, route: 'zh-clone', tierId: 'pro-1000', usedCredits: 900 });
  assert.equal(short.enough, false);
  assert.equal(short.shortfall, 140);
  assert.equal(short.maxSegmentsAffordable, 4);

  const en = estimatePlan({ segmentCount: 10, route: 'en-avatar', tierId: 'ultra-10000', usedCredits: 0 });
  assert.equal(en.flowCredits, 80);
  assert.equal(en.colabUnits, 0);

  const freeTwo = estimatePlan({ segmentCount: 2, route: 'zh-clone', tierId: 'free-50', usedCredits: 0 });
  assert.equal(freeTwo.flowCredits, 48);
  assert.equal(freeTwo.enough, true);
  assert.equal(freeTwo.periodLabel, '今日');

  const freeThree = estimatePlan({ segmentCount: 3, route: 'zh-clone', tierId: 'free-50', usedCredits: 0 });
  assert.equal(freeThree.enough, false);
  assert.equal(freeThree.shortfall, 22);
  assert.equal(freeThree.maxSegmentsAffordable, 2);

  const visual = estimatePlan({ segmentCount: 5, route: 'visual-only', tierId: 'pro-1000', usedCredits: 2000 });
  assert.equal(visual.flowCredits, 120);
  assert.equal(visual.usedCredits, 1000);
  assert.equal(visual.remainingCredits, 0);
});

test('buildPortraitPrompt locks closed-mouth smile, hidden hands and real skin', () => {
  const prompt = buildPortraitPrompt({ characterName: 'Luffy', scene: '办公室窗边，黑色卫衣' });

  assert.match(prompt, /Luffy/u);
  assert.match(prompt, /closed-mouth smile/u);
  assert.match(prompt, /Hands completely out of frame/u);
  assert.match(prompt, /visible pores/u);
  assert.match(prompt, /办公室窗边，黑色卫衣/u);
  assert.match(prompt, /No text, no subtitles/u);
});

test('buildFlowSegmentPrompt keeps the Chinese line verbatim and bans subtitles', () => {
  const prompt = buildFlowSegmentPrompt({
    route: 'zh-clone',
    brief: { characterName: 'Luffy', scene: '' },
    segmentText: '先把定妆照做对。',
    index: 1,
    total: 4,
  });

  assert.match(prompt, /Segment 2 of 4/u);
  assert.match(prompt, /「先把定妆照做对。」/u);
  assert.match(prompt, /exactly this Chinese line once/u);
  assert.match(prompt, /No subtitles/u);
  assert.match(prompt, /720p/u);
});

test('buildFlowSegmentPrompt for English avatar uses 360p then upscale', () => {
  const prompt = buildFlowSegmentPrompt({
    route: 'en-avatar',
    brief: { characterName: '', scene: '' },
    segmentText: 'Welcome back to the channel.',
    index: 0,
    total: 1,
  });

  assert.match(prompt, /360p/u);
  assert.match(prompt, /upscale to 720p/u);
  assert.match(prompt, /"Welcome back to the channel\."/u);
});

test('buildColabAgentInstruction carries budget, 25fps, raw audio and shutdown', () => {
  const instruction = buildColabAgentInstruction({
    brief: { characterName: 'Luffy', scene: '' },
    segments: ['第一段台词。', '第二段台词。'],
    colabUnits: 4,
  });

  assert.match(instruction, /IndexTTS/u);
  assert.match(instruction, /LatentSync/u);
  assert.match(instruction, /25 帧/u);
  assert.match(instruction, /原始克隆音轨/u);
  assert.match(instruction, /约 4 个 Colab 单元/u);
  assert.match(instruction, /A100/u);
  assert.match(instruction, /关机确认/u);
  assert.match(instruction, /第一段台词。/u);
});

test('buildChecklist differs by route and always ends with AI disclosure', () => {
  const zh = buildChecklist('zh-clone');
  const en = buildChecklist('en-avatar');
  const visual = buildChecklist('visual-only');

  assert.ok(zh.some((step) => step.id === 'colab'));
  assert.ok(!en.some((step) => step.id === 'colab'));
  assert.ok(!visual.some((step) => step.id === 'voice-sample'));
  for (const steps of [zh, en, visual]) {
    assert.match(steps[steps.length - 1].detail, /标注 AI 生成/u);
  }
});

test('buildProductionPackMarkdown assembles the full honest pack', () => {
  const script = '大家好，今天讲数字人。先把定妆照做对。';
  const segments = splitScript(script, 'zh-clone');
  const pack = buildProductionPackMarkdown({
    brief: { characterName: 'Luffy', scene: '办公室' },
    route: 'zh-clone',
    tierId: 'pro-1000',
    usedCredits: 100,
    script,
    segments,
    checkedStepIds: ['portrait'],
  });

  assert.match(pack, /# 数字人制作包 · Luffy/u);
  assert.match(pack, /免费档每天 50 积分/u);
  assert.match(pack, /一天够测 2 段/u);
  assert.match(pack, /不直接出片/u);
  assert.match(pack, /## 定妆照提示词/u);
  assert.match(pack, /## Colab Agent 指令/u);
  assert.match(pack, /- \[x\] \*\*做定妆照并验收\*\*/u);
});
