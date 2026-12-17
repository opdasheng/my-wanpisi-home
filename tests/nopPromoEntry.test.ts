import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';

test('promo entry sits beside interactive short, review in place, no price', () => {
  const html = readFileSync('public/brand/index.html', 'utf8');
  assert.ok(html.includes('id="watchPromo"'));
  assert.ok(html.includes('让世界为你停一秒'));
  assert.ok(html.indexOf('watchOrbit') < html.indexOf('watchPromo'));
  assert.ok(html.indexOf('caseReview') < html.indexOf('caseFilm'));
  assert.ok(html.includes('五组项目复盘 · 01:06'));
  assert.doesNotMatch(html, /1999|¥1,999/);
});

test('promo plays independent mp4 dual version, no base64 blob at runtime', () => {
  const player = readFileSync('public/brand/js/player.js', 'utf8');
  assert.match(player, /promo-mobile/);
  assert.match(player, /assets\/video\/'\+name\+'\.mp4/);
  assert.doesNotMatch(player, /video-b64|createObjectURL|atob/);
  const m = readFileSync('scripts/materialize-brand-media.mjs', 'utf8');
  assert.match(m, /'promo', 'promo-mobile'/);
});

test('promo shards reconstruct exact 40s dual masters', () => {
  const cases: [string, number, string][] = [
    ['promo', 9883697, 'fe289bfb88358efc674c559fc7a75acef1683d81971db49072d10f174b09787a'],
    ['promo-mobile', 3743026, 'eb73f904fa437de3240b2fda22ca784119aa1fac99f8834d408915770e16da3a'],
  ];
  for (const [name, size, sha] of cases) {
    const parts = readdirSync('public/brand/video-b64')
      .filter((f) => new RegExp('^' + name + '-\\d+\\.txt$').test(f))
      .sort((a, b) => Number(a.slice(name.length + 1, -4)) - Number(b.slice(name.length + 1, -4)));
    assert.ok(parts.length > 0, name);
    const buf = Buffer.from(parts.map((f) => readFileSync('public/brand/video-b64/' + f, 'utf8').trim()).join(''), 'base64');
    assert.equal(buf.length, size);
    assert.equal(createHash('sha256').update(buf).digest('hex'), sha);
  }
});
