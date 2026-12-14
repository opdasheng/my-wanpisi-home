import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  ENTER_BUTTON_BOTTOM_OFFSET_PX,
  ENTER_BUTTON_HEIGHT_PX,
  ENTER_BUTTON_MIN_WIDTH_PX,
  enterButtonMarginBottom,
} from '../src/features/app/utils/splashLayout.ts';

test('enter button clears the in-app browser bottom toolbar', () => {
  // Toolbar ~56-64px + breathing room: offset must stay >= 96px so the
  // whole button sits above it (2026-12-15 real-phone screenshot bug).
  assert.ok(ENTER_BUTTON_BOTTOM_OFFSET_PX >= 96);
  assert.match(enterButtonMarginBottom(false), /112px/);
  assert.match(enterButtonMarginBottom(false), /safe-area-inset-bottom/);
  assert.match(enterButtonMarginBottom(true), /max\(12dvh, 112px\)/);
});

test('enter button is a full-size touch target', () => {
  assert.ok(ENTER_BUTTON_HEIGHT_PX >= 52);
  assert.ok(ENTER_BUTTON_MIN_WIDTH_PX >= 180);
});

test('splash layout uses dvh, not vh, so the toolbar cannot push it off-screen', () => {
  const source = readFileSync(
    new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
    'utf8',
  );
  assert.match(source, /100dvh/);
  assert.doesNotMatch(source, /min-h-screen/);
  assert.doesNotMatch(source, /mb-\[12vh\]/);
  // Button keeps pointer events and sits above the decorative layers.
  assert.match(source, /data-enter-button/);
  assert.match(source, /touch-manipulation/);
});
