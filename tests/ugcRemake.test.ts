import test from 'node:test';
import assert from 'node:assert/strict';

import { UGC_CATEGORIES, UGC_SCENE_TEMPLATES } from '../src/features/ugcRemake/data/sceneTemplates.ts';
import {
  COMPLIANCE_CHECKLIST,
  EXAMPLE_PRODUCT,
  buildHookVariants,
  buildProductionPackMarkdown,
  filterScenes,
  normalizeProductInput,
} from '../src/features/ugcRemake/utils/remakeLogic.ts';

const PRODUCT = {
  name: '山茶花洗发水',
  sellingPoint: '洗完头皮清爽，头发不贴头皮',
  price: '79',
  audience: '头发容易油的上班族',
  platform: '小红书' as const,
};

test('scene templates: >= 8 scenes, unique ids, shots tile the duration exactly', () => {
  assert.ok(UGC_SCENE_TEMPLATES.length >= 8);
  assert.equal(new Set(UGC_SCENE_TEMPLATES.map((scene) => scene.id)).size, UGC_SCENE_TEMPLATES.length);
  for (const scene of UGC_SCENE_TEMPLATES) {
    assert.ok(scene.name.length >= 4, scene.id);
    assert.ok(scene.hookExample.length >= 6, scene.id);
    assert.ok(scene.shots.length >= 4, scene.id);
    assert.equal(scene.shots[0].startSec, 0, scene.id);
    assert.equal(scene.shots[scene.shots.length - 1].endSec, scene.durationSec, scene.id);
    for (let i = 1; i < scene.shots.length; i += 1) {
      assert.equal(scene.shots[i].startSec, scene.shots[i - 1].endSec, `${scene.id} shot ${i}`);
    }
    // 每条分镜都有钩子、演示、收尾三种角色
    const roles = new Set(scene.shots.map((shot) => shot.role));
    assert.ok(roles.has('hook') && roles.has('demo') && roles.has('cta'), scene.id);
    assert.ok(scene.subtitleLines.length >= 3, scene.id);
    assert.equal(scene.gradient.length, 3, scene.id);
  }
});

test('filterScenes: every category chip has scenes, 全部 returns all', () => {
  assert.equal(filterScenes('全部').length, UGC_SCENE_TEMPLATES.length);
  for (const category of UGC_CATEGORIES.slice(1)) {
    const scenes = filterScenes(category as never);
    assert.ok(scenes.length >= 1, category);
    assert.ok(scenes.every((scene) => scene.category === category), category);
  }
});

test('core invariant: 3 variants share locked storyboard, only hook/demo copy differs', () => {
  for (const scene of UGC_SCENE_TEMPLATES) {
    const variants = buildHookVariants(scene, PRODUCT);
    assert.equal(variants.length, 3, scene.id);
    assert.deepEqual(variants.map((variant) => variant.kind), ['pain', 'result', 'demo']);
    for (const variant of variants) {
      // 镜头数、顺序、时长、机位与锁定分镜完全一致
      assert.equal(variant.shots.length, scene.shots.length, scene.id);
      variant.shots.forEach((shot, index) => {
        const locked = scene.shots[index];
        assert.equal(shot.shotId, locked.id);
        assert.equal(shot.role, locked.role);
        assert.equal(shot.startSec, locked.startSec);
        assert.equal(shot.endSec, locked.endSec);
        assert.equal(shot.camera, locked.camera);
        assert.ok(shot.promptZh.includes(PRODUCT.name), `${scene.id} ${shot.shotId}`);
        assert.ok(shot.promptEn.length >= 40, `${scene.id} ${shot.shotId}`);
        assert.ok(shot.subtitle.length >= 4);
      });
    }
    // 钩子台词三版各不相同
    const openings = variants.map((variant) => variant.openingLine);
    assert.equal(new Set(openings).size, 3, scene.id);
    // 非钩子/非演示镜头的台词三版一致（一次只改一个变量）
    scene.shots.forEach((locked, index) => {
      if (locked.role === 'hook' || locked.role === 'demo') return;
      const lines = variants.map((variant) => variant.shots[index].line);
      assert.equal(new Set(lines).size, 1, `${scene.id} ${locked.id}`);
    });
    // 演示镜头文案三版不同
    const demoIndex = scene.shots.findIndex((shot) => shot.role === 'demo');
    const demoLines = variants.map((variant) => variant.shots[demoIndex].line);
    assert.equal(new Set(demoLines).size, 3, scene.id);
  }
});

test('deterministic: same input gives identical variants and pack', () => {
  const scene = UGC_SCENE_TEMPLATES[0];
  assert.deepEqual(buildHookVariants(scene, PRODUCT), buildHookVariants(scene, PRODUCT));
  const variants = buildHookVariants(scene, PRODUCT);
  assert.equal(
    buildProductionPackMarkdown(scene, PRODUCT, variants),
    buildProductionPackMarkdown(scene, PRODUCT, variants),
  );
});

test('empty input falls back to example product without crashing, price stays empty', () => {
  for (const input of [null, undefined, {}, { name: '  ', sellingPoint: '' }]) {
    const { product, exampleFields } = normalizeProductInput(input as never);
    assert.equal(product.name, EXAMPLE_PRODUCT.name);
    assert.equal(product.sellingPoint, EXAMPLE_PRODUCT.sellingPoint);
    assert.equal(product.price, '');
    assert.ok(exampleFields.includes('name'));
    const variants = buildHookVariants(UGC_SCENE_TEMPLATES[0], input as never);
    assert.equal(variants.length, 3);
    assert.ok(variants.every((variant) => variant.copyText.includes(EXAMPLE_PRODUCT.name)));
    // 没填价格时文案里不出现价格数字
    assert.ok(!variants.some((variant) => variant.copyText.includes('元，链接')));
  }
});

test('production pack contains storyboard table, 3 variants, compliance and AI label', () => {
  const scene = UGC_SCENE_TEMPLATES[1];
  const variants = buildHookVariants(scene, PRODUCT);
  const pack = buildProductionPackMarkdown(scene, PRODUCT, variants);
  assert.ok(pack.includes('锁定的分镜'));
  assert.ok(pack.includes('| 镜头 | 时间 |'));
  for (const variant of variants) {
    assert.ok(pack.includes(variant.label), variant.label);
    assert.ok(pack.includes(variant.openingLine), variant.label);
  }
  for (const item of COMPLIANCE_CHECKLIST) {
    assert.ok(pack.includes(item), item);
  }
  assert.ok(pack.includes('标注 AI 生成'));
  assert.ok(pack.includes('学结构，不抄素材'));
  assert.ok(pack.includes(PRODUCT.name));
  assert.ok(pack.includes('79'));
});

test('no fake metrics or third-party claims in templates and generated copy', () => {
  const banned = ['播放量', '580亿', '30000', '30,000', '会员', '销量第一', '全网最低'];
  const scene = UGC_SCENE_TEMPLATES[0];
  const pack = buildProductionPackMarkdown(scene, PRODUCT, buildHookVariants(scene, PRODUCT));
  for (const word of banned) {
    assert.ok(!pack.includes(word), word);
    for (const template of UGC_SCENE_TEMPLATES) {
      assert.ok(!template.hookExample.includes(word), `${template.id} ${word}`);
      assert.ok(!template.subtitleLines.join('').includes(word), `${template.id} ${word}`);
    }
  }
});

import {
  outlierMultiple,
  parseUgcDiscipline,
  scriptBudget,
  sortByOutlier,
  toggleVariable,
} from '../src/features/ugcRemake/utils/remakeLogic.ts';

test('script budget: english 3 words/sec, over budget warns last word cut', () => {
  const ok = scriptBudget('one two three four five', 8);
  assert.equal(ok.englishWords, 5);
  assert.equal(ok.budgetWords, 24);
  assert.equal(ok.overBudget, false);
  const over = scriptBudget(Array(31).fill('word').join(' '), 10);
  assert.equal(over.overBudget, true);
  assert.match(over.summary, /最后一词会被切/);
});

test('script budget: chinese counted with calibration placeholder, not english rate', () => {
  const zh = scriptBudget('别再一帧一帧抄爆款了', 10);
  assert.equal(zh.chineseChars, 10);
  assert.equal(zh.englishWords, 0);
  assert.equal(zh.overBudget, false);
  assert.match(zh.summary, /语速待校准/);
});

test('outlier multiple and sorting: incomplete data last, never fabricated', () => {
  assert.equal(outlierMultiple({ views: 100000, usualViews: 10000 }), 10);
  assert.equal(outlierMultiple({ views: 0, usualViews: 10000 }), null);
  assert.equal(outlierMultiple({ views: 100, usualViews: 0 }), null);
  const sorted = sortByOutlier([
    { id: 'a', title: 'big account', views: 500000, usualViews: 400000 },
    { id: 'b', title: 'small breakout', views: 80000, usualViews: 4000 },
    { id: 'c', title: 'unknown', views: 0, usualViews: 0 },
  ]);
  assert.deepEqual(sorted.map((e) => e.id), ['b', 'a', 'c']);
});

test('one variable only: second pick switches with notice', () => {
  const first = toggleVariable([], 'hook');
  assert.deepEqual(first.selected, ['hook']);
  const second = toggleVariable(first.selected, 'format');
  assert.deepEqual(second.selected, ['format']);
  assert.match(second.notice, /一次只测一个变量/);
  assert.deepEqual(toggleVariable(['format'], 'format').selected, []);
});

test('discipline parse clamps junk and keeps at most one variable', () => {
  const parsed = parseUgcDiscipline({
    scriptText: '台词',
    scriptDurationSec: 15,
    references: [{ id: 'x', title: 't', views: -5, usualViews: 100.9 }],
    variables: ['hook', 'format'],
    finalQc: { transcript: true },
  });
  assert.equal(parsed.scriptDurationSec, 15);
  assert.equal(parsed.references[0].views, 0);
  assert.equal(parsed.references[0].usualViews, 100);
  assert.equal(parsed.variables.length, 1);
  assert.equal(parsed.finalQc.transcript, true);
  assert.equal(parsed.finalQc.phoneSpeaker, false);
  assert.equal(parseUgcDiscipline('junk').references.length, 3);
});

test('production pack carries asset six-folder log section', () => {
  const scene = UGC_SCENE_TEMPLATES[0];
  const pack = buildProductionPackMarkdown(scene, PRODUCT, buildHookVariants(scene, PRODUCT));
  assert.match(pack, /资产六格留痕/);
  assert.match(pack, /01-brief/);
  assert.match(pack, /06-exports/);
  assert.match(pack, /原提示词 \| 成本 \| 质检结论/);
});
