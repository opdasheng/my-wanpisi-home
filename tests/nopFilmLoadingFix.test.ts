import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const media = readFileSync(new URL('../public/brand/js/media.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../public/brand/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/brand/styles/cinema.css', import.meta.url), 'utf8');
const vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
test('分镜加载: 弹窗有加载提示与重试按钮', () => {
  assert.ok(html.includes('id="filmLoading"'));
  assert.ok(html.includes('id="filmRetry"'));
  assert.ok(css.includes('#filmLoading{'));
  assert.ok(media.includes('视频加载中…'));
  assert.ok(media.includes('视频加载失败，请检查网络后重试'));
});
test('分镜加载: fetch 检查 ok、失败重试、catch 不再黑屏', () => {
  assert.ok(media.includes('if(!r.ok)'));
  assert.ok(media.includes('attempt<3'));
  assert.ok(media.includes('.catch(err=>'));
  assert.ok(media.includes('showLoadError'));
  assert.ok(!media.includes("videoUrl(name).then(u=>{video.src=u;"));
});
test('分镜加载: 桌面空闲预取、手机竖屏不预取', () => {
  assert.ok(media.includes('requestIdleCallback(prefetch'));
  assert.ok(media.includes("?'orbit8'") || media.includes(":'orbit8'"));
  assert.ok(media.includes('pointerover'));
});
test('缓存: index no-cache、分片长缓存', () => {
  const bySource = Object.fromEntries(vercel.headers.map((h: any) => [h.source, h.headers[0].value]));
  assert.ok(bySource['/'].includes('no-cache'));
  assert.ok(bySource['/brand/'].includes('no-cache'));
  assert.ok(bySource['/brand/video-b64/(.*)'].includes('immutable'));
});
