import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WEDDING_ACCEPTANCE_CHECKLIST,
  WEDDING_POSES,
  WEDDING_SERIES,
  buildWeddingPackMarkdown,
  buildWeddingPrompts,
  buildWeddingPublishPack,
  estimateWeddingCost,
  type WeddingPlanInput,
} from '../src/features/weddingPhoto/utils/weddingPlan.ts';

const basePlan: WeddingPlanInput = {
  inputMode: 'pair',
  swapRoles: false,
  aspectRatio: '3:4',
  seriesIds: ['chinese-xijia', 'korean-minimal'],
  poseIds: ['standing-formal', 'forehead-touch'],
};

test('WEDDING_SERIES has 10 series and WEDDING_POSES has 6 poses, all with original copy', () => {
  assert.equal(WEDDING_SERIES.length, 10);
  assert.deepEqual(
    WEDDING_SERIES.map((item) => item.label),
    ['韩系极简', '中式喜嫁', '法式复古', '海边日落', '森系草坪', '高级黑白', '复古油画', '城市夜景', '雪山旅拍', '电影纪实'],
  );
  assert.equal(WEDDING_POSES.length, 6);
  const ids = new Set([...WEDDING_SERIES.map((item) => item.id), ...WEDDING_POSES.map((item) => item.id)]);
  assert.equal(ids.size, 16);
  for (const series of WEDDING_SERIES) {
    assert.ok(series.scene.length > 10, series.id);
    assert.ok(series.brideOutfit.length > 5, series.id);
    assert.ok(series.groomOutfit.length > 5, series.id);
    assert.ok(series.lighting.length > 5, series.id);
  }
  for (const pose of WEDDING_POSES) {
    assert.ok(pose.composition.length > 10, pose.id);
  }
});

test('buildWeddingPrompts combines series x poses (full selection = 60)', () => {
  const prompts = buildWeddingPrompts(basePlan);
  assert.equal(prompts.length, 4);
  assert.deepEqual(
    prompts.map((item) => item.title),
    ['中式喜嫁 · 并肩站立正片', '中式喜嫁 · 额头相抵特写', '韩系极简 · 并肩站立正片', '韩系极简 · 额头相抵特写'],
  );

  const full = buildWeddingPrompts({
    ...basePlan,
    seriesIds: WEDDING_SERIES.map((item) => item.id),
    poseIds: WEDDING_POSES.map((item) => item.id),
  });
  assert.equal(full.length, 60);
  assert.equal(new Set(full.map((item) => item.id)).size, 60);
  assert.equal(new Set(full.map((item) => item.prompt)).size, 60);
});

test('every prompt carries identity-preservation rules and aspect ratio', () => {
  const prompts = buildWeddingPrompts({ ...basePlan, aspectRatio: '9:16' });
  for (const item of prompts) {
    assert.match(item.prompt, /保留参考图中两个人的真实长相、年龄、脸型/u, item.title);
    assert.match(item.prompt, /戴眼镜的人继续戴同样的眼镜/u, item.title);
    assert.match(item.prompt, /不要美化换脸/u, item.title);
    assert.match(item.prompt, /不要互换两人的身份/u, item.title);
    assert.match(item.prompt, /手指数量与关节正常/u, item.title);
    assert.match(item.prompt, /真实皮肤质感/u, item.title);
    assert.match(item.prompt, /不要出现任何文字、字幕、边框、水印/u, item.title);
    assert.match(item.prompt, /画幅比例 9:16/u, item.title);
    assert.match(item.prompt, /只有这两个人/u, item.title);
  }
});

test('input mode and role swap change the role assignment text', () => {
  const pairDefault = buildWeddingPrompts(basePlan)[0].prompt;
  assert.match(pairDefault, /画面左侧的人是 A，右侧的人是 B/u);
  assert.match(pairDefault, /A 穿：红底金线刺绣秀禾服/u);
  assert.match(pairDefault, /B 穿：黑色立领中山装式礼服/u);

  const pairSwapped = buildWeddingPrompts({ ...basePlan, swapRoles: true })[0].prompt;
  assert.match(pairSwapped, /A 穿：黑色立领中山装式礼服/u);
  assert.match(pairSwapped, /B 穿：红底金线刺绣秀禾服/u);

  const singles = buildWeddingPrompts({ ...basePlan, inputMode: 'singles' })[0].prompt;
  assert.match(singles, /两张单人照：第 1 张是 A，第 2 张是 B/u);
  assert.match(singles, /自然地合成到同一画面/u);
});

test('buildWeddingPrompts ignores unknown ids, dedupes, and handles empty selection', () => {
  const prompts = buildWeddingPrompts({
    ...basePlan,
    seriesIds: ['chinese-xijia', 'chinese-xijia', 'not-a-series'],
    poseIds: ['standing-formal', 'not-a-pose'],
  });
  assert.equal(prompts.length, 1);
  assert.deepEqual(buildWeddingPrompts({ ...basePlan, seriesIds: [], poseIds: [] }), []);
  assert.deepEqual(buildWeddingPrompts({ ...basePlan, poseIds: [] }), []);
});

test('estimateWeddingCost multiplies and clamps bad input', () => {
  assert.equal(estimateWeddingCost(60, 1.5), 90);
  assert.equal(estimateWeddingCost(9, 0.333), 3);
  assert.equal(estimateWeddingCost(0, 5), 0);
  assert.equal(estimateWeddingCost(10, -2), 0);
  assert.equal(estimateWeddingCost(10, Number.NaN), 0);
});

test('buildWeddingPublishPack follows selected series and covers 16 seconds', () => {
  const pack = buildWeddingPublishPack(['chinese-xijia', 'seaside-sunset']);
  assert.equal(pack.douyinTitles.length, 3);
  assert.equal(pack.xiaohongshuTitles.length, 3);
  assert.match(pack.douyinTitles[0], /中式喜嫁/u);
  assert.equal(pack.storyboard16s.length, 8);
  assert.match(pack.storyboard16s[0], /^0-2 秒：中式喜嫁/u);
  assert.match(pack.storyboard16s[7], /^14-16 秒/u);
  assert.match(pack.caption, /AI 生成/u);
  assert.ok(pack.hashtags.includes('#AI婚纱照'));
  assert.ok(pack.commentGuide.some((line) => line.includes('双方同意')));

  const fallback = buildWeddingPublishPack([]);
  assert.equal(fallback.storyboard16s.length, 8);
  assert.match(fallback.douyinTitles[0], /中式喜嫁/u);
});

test('acceptance checklist covers consent, face, hands, AI label, no fake studio', () => {
  assert.equal(WEDDING_ACCEPTANCE_CHECKLIST.length, 5);
  const text = WEDDING_ACCEPTANCE_CHECKLIST.map((item) => `${item.label}${item.detail}`).join('');
  assert.match(text, /双方同意/u);
  assert.match(text, /核脸像不像/u);
  assert.match(text, /手指正常、身份没互换/u);
  assert.match(text, /标注 AI 生成/u);
  assert.match(text, /不冒充真实影楼拍摄/u);
});

test('buildWeddingPackMarkdown assembles steps, prompts, publish pack and credit', () => {
  const prompts = buildWeddingPrompts(basePlan);
  const pack = buildWeddingPackMarkdown({ plan: basePlan, prompts, unitCost: 2 });

  assert.match(pack, /# AI 婚纱照制作包 · OneFlow/u);
  assert.match(pack, /双人合照（左 A 右 B）/u);
  assert.match(pack, /A 穿婚纱、B 穿西装/u);
  assert.match(pack, /共 4 张（2 个系列 × 2 种姿势）/u);
  assert.match(pack, /单张 ¥2\.00 × 4 张 = ¥8\.00/u);
  assert.match(pack, /OneFlow 不上传照片、不直接出图/u);
  assert.match(pack, /## 使用步骤/u);
  assert.match(pack, /不要拿生成图当参考滚雪球/u);
  assert.match(pack, /- \[ \] \*\*双方同意使用照片\*\*/u);
  assert.match(pack, /### 1\. 中式喜嫁 · 并肩站立正片/u);
  assert.match(pack, /```text/u);
  assert.match(pack, /## 发布包（抖音 \/ 小红书）/u);
  assert.match(pack, /16 秒合集分镜顺序/u);
  assert.match(pack, /guiji-wedding-photo（MIT 协议）https:\/\/github\.com\/10291124jcjc-dotcom\/guiji-wedding-photo/u);

  const empty = buildWeddingPackMarkdown({
    plan: { ...basePlan, seriesIds: [], poseIds: [] },
    prompts: [],
    unitCost: 1,
  });
  assert.match(empty, /还没选系列和姿势/u);
});
