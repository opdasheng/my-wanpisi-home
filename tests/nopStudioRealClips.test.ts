import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import test from 'node:test';
const ids=['f4f350ce2070614f82cc2e02d3926490b3b38262d073bccb216d7f26e4013b65','ed2a1091d64c993a7d1b8815bf2dcb85ce8a8d3207c143c129e16070f46b2318','9171525bccb8f1945afe36b5ab83a60c19bc813d7f8f22dd450887b96047a6d1'];
test('studio clips are real distinct 15s originals, not brand fallback',()=>{
  const hashes=ids.map((id,i)=>{
    const data=readFileSync(`public/brand/assets/video/studio-${i}.mp4`);
    assert.equal(data.length,[848714,848794,846633][i]);
    return createHash('sha256').update(data).digest('hex');
  });
  assert.deepEqual(hashes,ids);
  assert.equal(new Set(hashes).size,3);
});
test('materialize publishes versioned studio paths, no fallback copy',()=>{
  const m=readFileSync('scripts/materialize-brand-media.mjs','utf8');
  assert.match(m,/publishStudio\(brand\)/);
  assert.doesNotMatch(m,/fallback copy|orbit8-mobile\.mp4'\)\)/);
  const v=readFileSync('scripts/verify-studio.mjs','utf8');
  for(const id of ids) assert.ok(v.includes(id.slice(0,12)));
});
test('first orbit:choose click is queued in boot, retryable load',()=>{
  const boot=readFileSync('public/brand/js/boot.js','utf8');
  assert.match(boot,/document\.addEventListener\('orbit:choose'/);
  assert.match(boot,/wanted=detail/);
  assert.match(boot,/worldTask=undefined/);
  assert.match(boot,/cache\.delete\(key\)/);
  const world=readFileSync('public/brand/js/world.js','utf8');
  assert.match(world,/return function selectCity/);
  assert.doesNotMatch(world,/addEventListener\('orbit:choose'/);
});
test('review stays in place',()=>{
  const html=readFileSync('public/brand/index.html','utf8');
  assert.ok(html.includes('五组项目复盘 · 01:06'));
  assert.ok(html.indexOf('caseReview')<html.indexOf('caseFilm'));
});
