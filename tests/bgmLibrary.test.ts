import test from 'node:test';
import assert from 'node:assert/strict';

import { BGM_CATALOG, BGM_CATEGORIES } from '../src/features/bgmLibrary/data/bgmCatalog.ts';
import { buildUsageCsv, filterTracks, formatDuration, recommendTracks } from '../src/features/bgmLibrary/utils/bgmLogic.ts';

test('catalog has 60 tracks, 10 per category, all shield-free and verified', () => {
  assert.equal(BGM_CATALOG.length, 60);
  for (const category of BGM_CATEGORIES) {
    assert.equal(BGM_CATALOG.filter((t) => t.category === category).length, 10, category);
  }
  assert.equal(new Set(BGM_CATALOG.map((t) => t.id)).size, 60);
  assert.equal(new Set(BGM_CATALOG.map((t) => t.url)).size, 60);
  for (const track of BGM_CATALOG) {
    assert.equal(track.contentIdShield, false, track.id);
    assert.equal(track.verifiedAt, '2026-12-14', track.id);
    assert.ok(track.url.startsWith('https://pixabay.com/music/'), track.id);
    assert.ok(track.durationSec > 0, track.id);
  }
});

test('filterTracks filters by category, query and duration', () => {
  assert.equal(filterTracks(BGM_CATALOG, { category: '带货开场', query: '', duration: 'all' }).length, 10);
  const byAuthor = filterTracks(BGM_CATALOG, { category: '全部', query: 'kaazoom', duration: 'all' });
  assert.ok(byAuthor.length > 0 && byAuthor.every((t) => t.author === 'kaazoom'));
  const short = filterTracks(BGM_CATALOG, { category: '全部', query: '', duration: 'under60' });
  assert.ok(short.every((t) => t.durationSec < 60));
  const mid = filterTracks(BGM_CATALOG, { category: '全部', query: '', duration: '60to120' });
  assert.ok(mid.every((t) => t.durationSec >= 60 && t.durationSec <= 120));
  const long = filterTracks(BGM_CATALOG, { category: '全部', query: '', duration: 'over120' });
  assert.ok(long.every((t) => t.durationSec > 120));
  assert.equal(short.length + mid.length + long.length, 60);
  assert.equal(filterTracks(BGM_CATALOG, { category: '全部', query: '不存在的曲名xyz', duration: 'all' }).length, 0);
});

test('recommendTracks returns 首选/备选/安全牌 and prefers 口播垫底 with voiceover', () => {
  const picks = recommendTracks(BGM_CATALOG, { purpose: '带货开场', hasVoiceover: false, isAdOrClient: false });
  assert.deepEqual(picks.map((p) => p.slot), ['首选', '备选', '安全牌']);
  assert.equal(picks[0].track.category, '带货开场');

  const voicePicks = recommendTracks(BGM_CATALOG, { purpose: '带货开场', hasVoiceover: true, isAdOrClient: false });
  assert.ok(voicePicks.some((p) => p.track.category === '口播垫底'));
});

test('recommendTracks license gate excludes shielded or unverified tracks', () => {
  const poisoned = [
    { ...BGM_CATALOG[0], id: 'BAD-1', contentIdShield: true },
    { ...BGM_CATALOG[1], id: 'BAD-2', verifiedAt: '' },
    ...BGM_CATALOG.slice(2),
  ];
  const picks = recommendTracks(poisoned, { purpose: '带货开场', hasVoiceover: false, isAdOrClient: true });
  assert.ok(picks.every((p) => !p.track.id.startsWith('BAD')));
});

test('buildUsageCsv only exports marked tracks with license evidence fields', () => {
  const csv = buildUsageCsv(BGM_CATALOG, {
    [BGM_CATALOG[0].id]: { favorite: true },
    [BGM_CATALOG[1].id]: { downloaded: true },
  });
  const lines = csv.split('\n');
  assert.equal(lines.length, 3);
  assert.ok(lines[0].includes('曲目编号') && lines[0].includes('授权') && lines[0].includes('核查日期'));
  assert.ok(lines[1].includes(BGM_CATALOG[0].id) && lines[1].includes('2026-12-14'));
  assert.equal(buildUsageCsv(BGM_CATALOG, {}).split('\n').length, 1);
});

test('formatDuration renders m:ss', () => {
  assert.equal(formatDuration(136), '2:16');
  assert.equal(formatDuration(59), '0:59');
});
