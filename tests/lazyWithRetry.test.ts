import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CHUNK_RELOAD_GUARD_MS,
  importWithRetry,
  isChunkLoadError,
  shouldAutoReload,
} from '../src/features/app/utils/lazyWithRetry.ts';

test('isChunkLoadError: recognises real dynamic-import failures', () => {
  assert.equal(
    isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://www.wanpisi.com/assets/App-abc.js')),
    true,
  );
  assert.equal(isChunkLoadError(new Error('Importing a module script failed.')), true);
  assert.equal(isChunkLoadError(new Error('Loading chunk 42 failed.')), true);
  const named = new Error('whatever');
  named.name = 'ChunkLoadError';
  assert.equal(isChunkLoadError(named), true);
});

test('isChunkLoadError: render crashes are not chunk errors (2026-12-15 hue incident)', () => {
  // 导航 hue 缺失的渲染崩溃曾被误报为旧资源失效，刷新循环进不了工作台。
  assert.equal(
    isChunkLoadError(new TypeError("Cannot read properties of undefined (reading '0')")),
    false,
  );
  assert.equal(isChunkLoadError(new Error('boom')), false);
  assert.equal(isChunkLoadError(null), false);
  assert.equal(isChunkLoadError(undefined), false);
});

test('shouldAutoReload: only chunk errors, and never inside the guard window', () => {
  const chunkError = new TypeError('Failed to fetch dynamically imported module');
  const renderError = new TypeError("Cannot read properties of undefined (reading '0')");
  const now = 1_800_000_000_000;

  // 首次 chunk 失效：允许自动刷新一次拿新资源。
  assert.equal(shouldAutoReload(chunkError, 0, now), true);
  assert.equal(shouldAutoReload(chunkError, now - CHUNK_RELOAD_GUARD_MS - 1, now), true);
  // 防循环窗口内再次失败：不许再刷，抛给边界给明确出口。
  assert.equal(shouldAutoReload(chunkError, now - 1_000, now), false);
  assert.equal(shouldAutoReload(chunkError, now - CHUNK_RELOAD_GUARD_MS + 1, now), false);
  // 渲染崩溃永远不自动刷新，刷新治不好只会循环。
  assert.equal(shouldAutoReload(renderError, 0, now), false);
  assert.equal(shouldAutoReload(renderError, now - 999_999, now), false);
});

test('importWithRetry: transient failure retries once and succeeds', async () => {
  let calls = 0;
  const result = await importWithRetry(async () => {
    calls += 1;
    if (calls === 1) {
      throw new TypeError('Failed to fetch dynamically imported module');
    }
    return 'ok';
  });
  assert.equal(result, 'ok');
  assert.equal(calls, 2);
});

test('importWithRetry: reloadOnFailure=false throws instead of reloading (splash preload)', async () => {
  let calls = 0;
  await assert.rejects(
    importWithRetry(
      async () => {
        calls += 1;
        throw new TypeError('Failed to fetch dynamically imported module');
      },
      { reloadOnFailure: false },
    ),
    /Failed to fetch dynamically imported module/,
  );
  assert.equal(calls, 2);
});

test('importWithRetry: failureMessage replaces raw error for service imports', async () => {
  await assert.rejects(
    importWithRetry(
      async () => {
        throw new Error('network down');
      },
      { reloadOnFailure: false, failureMessage: '加载失败，请检查网络后重试' },
    ),
    /加载失败，请检查网络后重试/,
  );
});
