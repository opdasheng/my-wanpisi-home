import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PUBLISH_PLATFORMS,
  buildChecklist,
  buildProductionZipEntries,
  buildPublishPack,
  buildPublishPackMarkdown,
  buildPublishPlan,
  cleanScript,
  extractFirstSentence,
  extractHookSentence,
  generateHashtags,
  generateTitles,
  getAiDeclaration,
  parseTopicWords,
  selectInitialScript,
  topicToHashtag,
  truncateText,
} from '../src/features/publishDesk/utils/publishPlan.ts';

const ZH_SCRIPT =
  '大家好，我是 NOP 的创始人。今天只讲一件事：模型会越来越便宜，真正值钱的是把意图接住、把任务路由对、把价值结清。下一条，我把一个真实演示跑给你看。';
const EN_SCRIPT =
  'Stop scrolling. This product costs 3.5 dollars and I repurchased it three times. The link below still has the discount.';

function charCount(text: string): number {
  return Array.from(text).length;
}

test('selectInitialScript prefers digital human, then voice, then empty', () => {
  assert.deepEqual(selectInitialScript('数字人台词', '配音台词'), {
    script: '数字人台词',
    source: 'digital',
  });
  assert.deepEqual(selectInitialScript('  ', '配音台词'), {
    script: '配音台词',
    source: 'voice',
  });
  assert.deepEqual(selectInitialScript('', ''), { script: '', source: 'empty' });
});

test('cleanScript normalizes newlines, zero-width chars and blank lines', () => {
  assert.equal(cleanScript('第一行​\r\n\r\n\r\n第二行  有空格  '), '第一行\n\n第二行 有空格');
  assert.equal(cleanScript('  \n '), '');
});

test('extractFirstSentence and extractHookSentence skip greetings', () => {
  assert.equal(extractFirstSentence(ZH_SCRIPT), '大家好，我是 NOP 的创始人');
  assert.match(extractHookSentence(ZH_SCRIPT), /^今天只讲一件事/);
  assert.equal(
    extractHookSentence('姐妹们，这个我真的回购第三次了。质地绝了。'),
    '这个我真的回购第三次了',
  );
  assert.equal(extractFirstSentence(EN_SCRIPT), 'Stop scrolling');
  assert.equal(extractFirstSentence(''), '');
  assert.equal(extractHookSentence(''), '');
  // 小数点不误拆首句
  assert.equal(extractFirstSentence('It costs 3.5 dollars today. Really?'), 'It costs 3.5 dollars today');
});

test('parseTopicWords splits, strips # and dedupes', () => {
  assert.deepEqual(parseTopicWords('NOP, AI数字人，#意图路由、NOP'), [
    'NOP',
    'AI数字人',
    '意图路由',
  ]);
  assert.deepEqual(parseTopicWords([' AI tools ', 'ai tools', '']), ['AI tools']);
  assert.deepEqual(parseTopicWords(undefined), []);
  assert.equal(topicToHashtag('AI tools'), '#AITools');
  assert.equal(topicToHashtag('AI 数字人'), '#AI数字人');
  assert.equal(topicToHashtag('  '), '');
});

test('buildPublishPlan returns four platform packs in order with full structure', () => {
  const plan = buildPublishPlan({ script: ZH_SCRIPT, topicWords: 'NOP, AI数字人' });
  assert.equal(plan.hasScript, true);
  assert.deepEqual(
    plan.packs.map((pack) => pack.platformId),
    ['tiktok', 'douyin', 'xiaohongshu', 'youtube-shorts'],
  );
  assert.deepEqual(
    plan.packs.map((pack) => pack.platformLabel),
    ['TikTok', '抖音', '小红书', 'YouTube Shorts'],
  );

  for (const pack of plan.packs) {
    const meta = PUBLISH_PLATFORMS.find((item) => item.id === pack.platformId);
    assert.ok(meta, pack.platformId);
    assert.equal(pack.titles.length, 3, pack.platformId);
    assert.equal(new Set(pack.titles).size, 3, `${pack.platformId} titles distinct`);
    for (const title of pack.titles) {
      assert.ok(title.length > 0);
      assert.ok(
        charCount(title) <= meta.titleMaxChars,
        `${pack.platformId} title too long: ${title}`,
      );
    }
    assert.ok(pack.description.includes('今天只讲一件事'), pack.platformId);
    assert.equal(pack.hashtags.length, meta.hashtagTargetCount, pack.platformId);
    assert.ok(pack.hashtags.every((tag) => tag.startsWith('#')));
    assert.equal(pack.hashtagText, pack.hashtags.join(' '));
    assert.ok(pack.aiDeclaration.copyText.length > 0);
    assert.ok(pack.aiDeclaration.reminder.length > 0);
    assert.ok(pack.checklist.length >= 5);
    // 整包文本包含每一节，可一键复制
    for (const title of pack.titles) {
      assert.ok(pack.copyText.includes(title), pack.platformId);
    }
    assert.ok(pack.copyText.includes(pack.hashtagText));
    assert.ok(pack.copyText.includes(pack.aiDeclaration.copyText));
    assert.ok(pack.copyText.includes('发布检查清单'));
  }
});

test('titles are hook-style and respect platform length habits', () => {
  const xiaohongshu = generateTitles('xiaohongshu', {
    script: ZH_SCRIPT,
    topicWords: 'NOP',
  });
  assert.ok(xiaohongshu.every((title) => charCount(title) <= 20));
  assert.ok(xiaohongshu.some((title) => title.includes('NOP')));

  const douyin = generateTitles('douyin', { script: ZH_SCRIPT, topicWords: 'NOP' });
  assert.ok(douyin.some((title) => title.startsWith('别划走')));

  const tiktokEn = generateTitles('tiktok', {
    script: EN_SCRIPT,
    topicWords: 'AI tools',
  });
  assert.equal(tiktokEn[0], 'Stop scrolling');
  assert.ok(tiktokEn.some((title) => title.includes('AI tools')));

  // 极短台词也不撞车、永远 3 个
  for (const platform of PUBLISH_PLATFORMS) {
    const titles = generateTitles(platform.id, { script: '好。' });
    assert.equal(titles.length, 3, platform.id);
    assert.equal(new Set(titles).size, 3, platform.id);
  }
});

test('hashtags put topics first, fill with platform generics, keep #Shorts', () => {
  const youtube = generateHashtags('youtube-shorts', {
    script: ZH_SCRIPT,
    topicWords: 'NOP, 意图路由',
  });
  assert.deepEqual(youtube.slice(0, 2), ['#NOP', '#意图路由']);
  assert.ok(youtube.includes('#Shorts'));
  assert.equal(youtube.length, 4);

  const xiaohongshu = generateHashtags('xiaohongshu', { script: ZH_SCRIPT });
  assert.equal(xiaohongshu.length, 8);
  assert.ok(xiaohongshu.includes('#AI生成'));

  const tiktok = generateHashtags('tiktok', {
    script: EN_SCRIPT,
    topicWords: 'AI tools, skincare, extra1, extra2, extra3, extra4',
  });
  assert.equal(tiktok.length, 6);
  assert.equal(tiktok[0], '#AITools');
  // 通用标签至少留 2 个位置
  assert.ok(tiktok.includes('#fyp'));
});

test('AI declarations use each platform wording with an operation reminder', () => {
  assert.match(getAiDeclaration('tiktok').copyText, /AI assistance/);
  assert.match(getAiDeclaration('tiktok').reminder, /AI-generated content/);
  assert.match(getAiDeclaration('douyin').copyText, /AI 生成/);
  assert.match(getAiDeclaration('douyin').reminder, /「AI生成」标注/);
  assert.match(getAiDeclaration('xiaohongshu').copyText, /AI 生成/);
  assert.match(getAiDeclaration('xiaohongshu').reminder, /AI 内容标识/);
  assert.match(getAiDeclaration('youtube-shorts').copyText, /altered content/);
  assert.match(getAiDeclaration('youtube-shorts').reminder, /altered content/);
});

test('checklist covers cover, subtitles, declaration, banned words and timing', () => {
  for (const platform of PUBLISH_PLATFORMS) {
    const checklist = buildChecklist(platform.id);
    const joined = checklist.join('\n');
    assert.match(joined, /封面/, platform.id);
    assert.match(joined, /字幕/, platform.id);
    assert.match(joined, /AI 声明/, platform.id);
    assert.match(joined, /违禁词自查/, platform.id);
    assert.match(joined, /发布时间/, platform.id);
    // 只给通用建议，不编造具体最佳时间
    assert.doesNotMatch(joined, /\d{1,2}\s*点(发|发布)/, platform.id);
  }
});

test('empty script degrades to placeholders without inventing content', () => {
  const plan = buildPublishPlan({ script: '   \n ' });
  assert.equal(plan.hasScript, false);
  assert.equal(plan.firstSentence, '');
  for (const pack of plan.packs) {
    assert.equal(pack.titles.length, 3, pack.platformId);
    assert.match(pack.titles[0], /台词/, pack.platformId);
    assert.match(pack.description, /先填台词/, pack.platformId);
    // 标签和声明在空台词时仍然完整可用
    assert.ok(pack.hashtags.length > 0, pack.platformId);
    assert.ok(pack.aiDeclaration.copyText.length > 0, pack.platformId);
    assert.ok(pack.checklist.length >= 5, pack.platformId);
  }
  const markdown = buildPublishPackMarkdown(plan);
  assert.match(markdown, /未填台词/);
});

test('buildPublishPackMarkdown contains all platforms and the honesty boundary', () => {
  const plan = buildPublishPlan({ script: ZH_SCRIPT, topicWords: 'NOP' });
  const markdown = buildPublishPackMarkdown(plan);
  assert.match(markdown, /不接平台 API、不自动发布/);
  for (const label of ['TikTok', '抖音', '小红书', 'YouTube Shorts']) {
    assert.ok(markdown.includes(`## ${label}`), label);
  }
  assert.ok(markdown.includes(ZH_SCRIPT));
  assert.match(markdown, /- \[ \] /);
});

test('buildPublishPack single platform matches plan pack', () => {
  const single = buildPublishPack('douyin', { script: ZH_SCRIPT, topicWords: 'NOP' });
  const plan = buildPublishPlan({ script: ZH_SCRIPT, topicWords: 'NOP' });
  assert.deepEqual(single, plan.packs[1]);
});

test('truncateText cuts at clause boundaries and adds ellipsis otherwise', () => {
  assert.equal(truncateText('短标题', 20), '短标题');
  assert.equal(
    truncateText('今天只讲一件事：模型会越来越便宜，真正值钱的是意图', 18),
    '今天只讲一件事：模型会越来越便宜',
  );
  const cut = truncateText('What you need to know about AI tools today', 20);
  assert.ok(charCount(cut) <= 20);
  assert.equal(cut, 'What you need to');
});

test('buildProductionZipEntries orders files and only includes SRT when present', () => {
  const withSrt = buildProductionZipEntries({
    publishMarkdown: '# 发布包',
    srt: '1\n00:00:00,000 --> 00:00:02,000\n你好\n',
    digitalHumanMarkdown: '# 数字人制作包',
    script: '你好。',
  });
  assert.deepEqual(
    withSrt.map((entry) => entry.name),
    ['发布包.md', '字幕.srt', '数字人制作包.md', '台词.txt'],
  );
  assert.equal(withSrt[3].content, '你好。\n');

  const withoutSrt = buildProductionZipEntries({
    publishMarkdown: '# 发布包',
    srt: '  ',
    digitalHumanMarkdown: '# 数字人制作包',
    script: '你好。',
  });
  assert.deepEqual(
    withoutSrt.map((entry) => entry.name),
    ['发布包.md', '数字人制作包.md', '台词.txt'],
  );
});
