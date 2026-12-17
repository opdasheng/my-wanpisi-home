import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const player = readFileSync(new URL('../public/brand/js/player.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/brand/index.html', import.meta.url), 'utf8');
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
test('V8.0.1 播放器加载提示与重试', () => {
  assert.ok(html.includes('id="filmLoading"'));
  assert.ok(html.includes('id="filmRetry"'));
  assert.ok(player.includes('视频加载失败'));
  assert.ok(player.includes('重新加载'));
});
test('缓存: 页面no-cache, 独立媒体周缓存', () => {
  const bySource = Object.fromEntries(vercel.headers.map((h: any) => [h.source, h.headers[0].value]));
  assert.ok(bySource['/'].includes('no-cache'));
  assert.ok(bySource['/brand/'].includes('no-cache'));
  assert.ok(bySource['/brand/assets/(.*)'].includes('max-age=604800'));
  assert.ok(!('/brand/video-b64/(.*)' in bySource));
});
