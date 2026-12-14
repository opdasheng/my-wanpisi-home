import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BLINDBOX_TRACKS,
  CREATION_PACKS,
  SEED_LETTERS,
  TOPIC_CARDS,
} from '../src/features/inspirationBlindbox/data/blindboxData.ts';
import { BGM_CATEGORIES } from '../src/features/bgmLibrary/data/bgmCatalog.ts';
import {
  EMPTY_BLINDBOX_STATE,
  addUserLetter,
  buildFavoritesMarkdown,
  buildGiftCardHtml,
  buildIntentPack,
  buildPackPrompt,
  buildTasteProfile,
  drawPack,
  escapeHtml,
  handoffPackToDigitalHuman,
  judgeCard,
  openLetter,
  packWeight,
  parseBlindboxState,
  remainingCards,
  removeFavorite,
  resetTaste,
  toggleFavorite,
  validateLetterBody,
} from '../src/features/inspirationBlindbox/utils/blindboxLogic.ts';

test('creation packs: 24 packs, 4 per track, every field complete, BGM category from library', () => {
  assert.equal(CREATION_PACKS.length, 24);
  assert.equal(new Set(CREATION_PACKS.map((pack) => pack.id)).size, 24);
  for (const track of BLINDBOX_TRACKS) {
    assert.equal(CREATION_PACKS.filter((pack) => pack.track === track).length, 4, track);
  }
  for (const pack of CREATION_PACKS) {
    assert.ok(pack.title.length >= 4, pack.id);
    assert.ok(pack.hook.length >= 8, pack.id);
    assert.ok(pack.character.length >= 4, pack.id);
    assert.ok(pack.camera.length >= 8, pack.id);
    assert.ok(pack.cta.length >= 4, pack.id);
    assert.ok(pack.durationSec >= 15 && pack.durationSec <= 90, pack.id);
    assert.ok(BGM_CATEGORIES.includes(pack.bgmCategory), `${pack.id} ${pack.bgmCategory}`);
    assert.ok(pack.tags.length >= 2, pack.id);
  }
});

test('topic cards >= 24 and seed letters >= 12, ids unique', () => {
  assert.ok(TOPIC_CARDS.length >= 24);
  assert.equal(new Set(TOPIC_CARDS.map((card) => card.id)).size, TOPIC_CARDS.length);
  assert.ok(SEED_LETTERS.length >= 12);
  assert.equal(new Set(SEED_LETTERS.map((letter) => letter.id)).size, SEED_LETTERS.length);
  for (const card of TOPIC_CARDS) {
    assert.ok(BLINDBOX_TRACKS.includes(card.track), card.id);
    assert.ok(card.tags.length >= 2, card.id);
  }
});

test('taste profile only activates after 5 keeps and weights tags/tracks', () => {
  const funnyCards = TOPIC_CARDS.filter((card) => card.track === '搞笑反转').slice(0, 5);
  assert.equal(funnyCards.length, 5);
  assert.equal(buildTasteProfile(funnyCards.slice(0, 4).map((card) => card.id)), null);
  const profile = buildTasteProfile(funnyCards.map((card) => card.id));
  assert.ok(profile);
  assert.equal(profile.keptCount, 5);
  assert.equal(profile.trackWeights['搞笑反转'], 5);
  assert.ok((profile.tagWeights['搞笑'] ?? 0) >= 3);
  // 口味命中的包权重明显高于未命中的包
  const funnyPack = CREATION_PACKS.find((pack) => pack.track === '搞笑反转')!;
  const weddingPack = CREATION_PACKS.find((pack) => pack.track === '婚纱情感')!;
  assert.ok(packWeight(funnyPack, profile) > packWeight(weddingPack, profile) + 5);
  assert.equal(packWeight(funnyPack, null), 1);
});

test('drawPack never repeats previous pack and respects taste weighting', () => {
  // 去重：rng 恒为 0 时本会抽中第一个候选，排除后必须换一个
  const first = CREATION_PACKS[0];
  const drawn = drawPack({ profile: null, excludePackId: first.id, rng: () => 0 });
  assert.notEqual(drawn.id, first.id);
  // 加权：确定性 rng 序列下，口味赛道占比显著高于均匀分布（6 赛道均匀约 1/6）
  const funnyCards = TOPIC_CARDS.filter((card) => card.track === '搞笑反转').slice(0, 5);
  const profile = buildTasteProfile(funnyCards.map((card) => card.id));
  let seed = 42;
  const rng = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  let funnyCount = 0;
  let previousId = '';
  for (let i = 0; i < 600; i += 1) {
    const pack = drawPack({ profile, excludePackId: previousId, rng });
    assert.notEqual(pack.id, previousId);
    previousId = pack.id;
    if (pack.track === '搞笑反转') funnyCount += 1;
  }
  assert.ok(funnyCount > 300, `搞笑反转抽中 ${funnyCount}/600，应远超均匀的约 100`);
});

test('judgeCard / remainingCards / resetTaste flow', () => {
  let state = EMPTY_BLINDBOX_STATE;
  const firstCard = TOPIC_CARDS[0];
  state = judgeCard(state, firstCard.id, 'keep');
  assert.deepEqual(state.keptCardIds, [firstCard.id]);
  assert.equal(remainingCards(state).length, TOPIC_CARDS.length - 1);
  // 改判：keep 改 skip 不重复计数
  state = judgeCard(state, firstCard.id, 'skip');
  assert.deepEqual(state.keptCardIds, []);
  assert.deepEqual(state.skippedCardIds, [firstCard.id]);
  // 不存在的卡不改变状态
  assert.equal(judgeCard(state, 'card-不存在', 'keep'), state);
  state = resetTaste(state);
  assert.equal(remainingCards(state).length, TOPIC_CARDS.length);
});

test('favorites toggle/remove and persistence round-trip through parse', () => {
  const pack = CREATION_PACKS[3];
  let state = toggleFavorite(EMPTY_BLINDBOX_STATE, pack);
  assert.equal(state.favorites.length, 1);
  assert.equal(state.favorites[0].title, pack.title);
  // 模拟 localStorage 存取
  const restored = parseBlindboxState(JSON.parse(JSON.stringify(state)));
  assert.equal(restored.favorites.length, 1);
  assert.equal(restored.favorites[0].hook, pack.hook);
  state = toggleFavorite(state, pack);
  assert.equal(state.favorites.length, 0);
  state = removeFavorite(toggleFavorite(state, pack), pack.id);
  assert.equal(state.favorites.length, 0);
  // 脏数据逐项过滤不抛错
  const dirty = parseBlindboxState({
    favorites: [pack, { id: 123 }, null, 'x'],
    keptCardIds: ['card-01', 42],
    userLetters: [{ id: 'a', body: '留给下一位的话' }, { id: 'b' }],
    lastPackId: 9,
  });
  assert.equal(dirty.favorites.length, 1);
  assert.deepEqual(dirty.keptCardIds, ['card-01']);
  assert.equal(dirty.userLetters.length, 1);
  assert.equal(dirty.lastPackId, '');
  assert.deepEqual(parseBlindboxState(null), EMPTY_BLINDBOX_STATE);
});

test('letters: open avoids repeat, user letter joins pool, contact info rejected', () => {
  const first = openLetter({ userLetters: [], rng: () => 0 });
  assert.equal(first.source, 'seed');
  const second = openLetter({ userLetters: [], excludeLetterId: first.id, rng: () => 0 });
  assert.notEqual(second.id, first.id);

  assert.equal(validateLetterBody('太短').ok, false);
  assert.equal(validateLetterBody('加我微信聊聊这个选题吧').ok, true);
  assert.equal(validateLetterBody('看这个 https://example.com 链接里的选题').ok, false);
  assert.equal(validateLetterBody('我的电话是13800138000欢迎联系').ok, false);
  assert.equal(validateLetterBody('邮箱 test@example.com 找我').ok, false);

  const rejected = addUserLetter(EMPTY_BLINDBOX_STATE, { body: '电话13800138000' });
  assert.ok(rejected.error);
  assert.equal(rejected.state.userLetters.length, 0);

  const accepted = addUserLetter(EMPTY_BLINDBOX_STATE, {
    body: '卡住的时候，先拍今天真实遇到的那件小事。',
    signoff: '夜猫子创作者',
    now: new Date('2026-12-14T23:30:00+08:00'),
  });
  assert.equal(accepted.error, undefined);
  assert.equal(accepted.state.userLetters.length, 1);
  // rng 接近 1 时抽到池尾的本机留信
  const mine = openLetter({ userLetters: accepted.state.userLetters, rng: () => 0.999 });
  assert.equal(mine.source, 'mine');
  assert.equal(mine.signoff, '夜猫子创作者');
});

test('gift card html escapes injection and hides content until click', () => {
  const evil = {
    ...CREATION_PACKS[0],
    title: '<script>alert(1)</script>',
    hook: '"><img src=x onerror=alert(2)>',
  };
  const html = buildGiftCardHtml(evil);
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!html.includes('onerror=alert(2)>'));
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(html.includes('拆开礼物'));
  assert.ok(html.includes('display:none') || html.includes('display: none'));
  assert.equal(escapeHtml(`a&b<c>d"e'f`), 'a&amp;b&lt;c&gt;d&quot;e&#39;f');
  // 正常包的全部字段都在礼物卡里
  const pack = CREATION_PACKS[5];
  const normal = buildGiftCardHtml(pack);
  for (const field of [pack.title, pack.hook, pack.character, pack.camera, pack.cta, pack.bgmCategory]) {
    assert.ok(normal.includes(field), field);
  }
});

test('prompt / intent pack / favorites markdown carry every pack field', () => {
  const pack = CREATION_PACKS[8];
  const prompt = buildPackPrompt(pack);
  for (const field of [pack.title, pack.hook, pack.character, pack.camera, pack.cta, pack.bgmCategory]) {
    assert.ok(prompt.includes(field), field);
  }
  const intent = buildIntentPack(pack) as { type: string; stage: string; pack: Record<string, unknown> };
  assert.equal(intent.type, 'oneflow-intent-pack');
  assert.equal(intent.stage, 'intent');
  assert.equal(intent.pack.id, pack.id);
  assert.equal(intent.pack.durationSec, pack.durationSec);
  const markdown = buildFavoritesMarkdown([pack]);
  assert.ok(markdown.includes(pack.title) && markdown.includes(pack.hook));
  assert.ok(buildFavoritesMarkdown([]).includes('还没有收藏'));
});

test('handoff to digital human merges only script/scene/character and never overwrites', () => {
  const pack = CREATION_PACKS[0];
  const empty = handoffPackToDigitalHuman(pack, null);
  assert.equal(empty.status, 'merged');
  if (empty.status === 'merged') {
    assert.ok(empty.next.script.includes(pack.hook));
    assert.equal(empty.next.scene, pack.camera);
    assert.equal(empty.next.characterName, pack.character);
  }
  // 已有设置原样保留，已有场景/角色名不被覆盖
  const existing = {
    characterName: '我的角色',
    scene: '我自己的场景',
    script: '',
    route: 'en-avatar',
    tierId: 'pro-1000',
    usedCredits: '37',
    checkedStepIds: ['step-1'],
  };
  const merged = handoffPackToDigitalHuman(pack, existing);
  assert.equal(merged.status, 'merged');
  if (merged.status === 'merged') {
    assert.equal(merged.next.characterName, '我的角色');
    assert.equal(merged.next.scene, '我自己的场景');
    assert.equal(merged.next.route, existing.route);
    assert.equal(merged.next.usedCredits, '37');
    assert.deepEqual(merged.next.checkedStepIds, ['step-1']);
    assert.ok(merged.next.script.length > 0);
  }
  // 已有台词时拒绝合并
  const occupied = handoffPackToDigitalHuman(pack, { ...existing, script: '我已经写好的台词' });
  assert.equal(occupied.status, 'occupied');
});
