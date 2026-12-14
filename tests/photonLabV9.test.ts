import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v9 = css.slice(css.indexOf('V9 光子实验室'));
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const themeHook = readFileSync(
  new URL('../src/features/app/hooks/useThemeModeStorage.ts', import.meta.url),
  'utf8',
);
const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);

function token(name: string): string {
  const match = v9.match(new RegExp(`${name}:\\s*(#[0-9A-Fa-f]{6})`));
  assert.ok(match, `missing token ${name}`);
  return match[1];
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('V9 base is bright pearl, never blue-black', () => {
  assert.ok(v9.length > 4000, 'V9 layer present');
  for (const name of ['--studio-bg', '--studio-bg-secondary', '--studio-bg-tertiary']) {
    assert.ok(luminance(token(name)) > 0.75, `${name} must be a bright base`);
  }
  for (const banned of ['#04101F', '#071A33', '#030C18', '#0A2342', '#0C1B29']) {
    assert.ok(!v9.includes(banned), `blue-black ${banned} must not return in V9 layer`);
  }
  assert.match(v9, /color-scheme: light/);
});

test('V9 colour jumps: six saturated domains on stage at once', () => {
  for (const name of [
    '--studio-photon-violet',
    '--studio-photon-cyan',
    '--studio-photon-magenta',
    '--studio-photon-orange',
    '--studio-photon-gold',
    '--studio-photon-mint',
  ]) {
    const hex = token(name);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    assert.ok(Math.max(r, g, b) - Math.min(r, g, b) > 120, `${name} must be saturated`);
  }
  assert.match(v9, /--studio-gradient-rainbow:/);
  assert.match(v9, /44px 44px/, 'glowing lab grid present');
});

test('V9 text contrast holds on the pearl base', () => {
  const bg = token('--studio-bg');
  for (const name of ['--studio-text', '--studio-muted', '--studio-dim']) {
    assert.ok(contrast(token(name), bg) >= 4.5, `${name} contrast >= 4.5`);
  }
});

test('V9 bright lab is the default, old dark preference cannot override it', () => {
  assert.match(app, /useThemeModeStorage\('light'/);
  assert.match(themeHook, /ui_theme_mode_v9/);
});

test('entry button fix is not regressed by the re-skin', () => {
  assert.match(splash, /112px\+env\(safe-area-inset-bottom/);
  assert.match(splash, /linear-gradient\(100deg, #7C3AED/);
});
