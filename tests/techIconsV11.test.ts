import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';

import {
  NAV_TECH_ICON_BY_VIEW,
  STAGE_TECH_ICON_BY_ID,
  TECH_ICON_DEFS,
  TECH_ICON_STROKE_WIDTH,
  TECH_ICON_VIEWBOX,
} from '../src/components/studio/techIconPaths.ts';

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');

function walkTsx(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walkTsx(full));
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

test('every tech icon def has real paths, circuit dots and a label on the 24 grid', () => {
  const names = Object.keys(TECH_ICON_DEFS);
  assert.ok(names.length >= 80, `expected a full icon system, got ${names.length}`);
  for (const [name, def] of Object.entries(TECH_ICON_DEFS)) {
    assert.ok(def.label.length > 0, `${name} needs a label`);
    assert.ok(def.paths.length >= 1, `${name} needs stroke paths`);
    for (const d of def.paths) {
      assert.ok(d.trim().length > 3, `${name} has an empty path`);
      assert.match(d, /^[ML]/, `${name} path must start with M/L: ${d}`);
    }
    assert.ok(def.dots.length >= 1, `${name} needs circuit node dots`);
    for (const [x, y] of def.dots) {
      assert.ok(x >= 0 && x <= 24 && y >= 0 && y <= 24, `${name} dot off grid: ${x},${y}`);
    }
  }
  assert.equal(TECH_ICON_VIEWBOX, '0 0 24 24');
  assert.equal(TECH_ICON_STROKE_WIDTH, 1.7);
});

test('all 18 sidebar entries have their own exclusive tech icon', () => {
  const views = Object.keys(NAV_TECH_ICON_BY_VIEW);
  assert.equal(views.length, 18);
  const icons = Object.values(NAV_TECH_ICON_BY_VIEW);
  assert.equal(new Set(icons).size, 18, 'nav icons must not repeat');
  for (const icon of icons) assert.ok(icon in TECH_ICON_DEFS, `${icon} missing from defs`);
  for (const view of ['directorDesk', 'inspirationBlindbox', 'ugcRemake', 'shotPrevis', 'characterLock', 'digitalHuman']) {
    assert.ok(view in NAV_TECH_ICON_BY_VIEW, `${view} missing from nav icon map`);
  }
});

test('six constellation stages have exclusive tech icons', () => {
  const icons = Object.values(STAGE_TECH_ICON_BY_ID);
  assert.equal(icons.length, 6);
  assert.equal(new Set(icons).size, 6);
  for (const icon of icons) assert.ok(icon in TECH_ICON_DEFS);
});

test('no generic lucide icons remain anywhere in src', () => {
  const srcDir = new URL('../src', import.meta.url).pathname;
  const offenders = walkTsx(srcDir).filter((file) => {
    const text = readFileSync(file, 'utf8');
    return text.includes("from 'lucide-react'") || text.includes('from "lucide-react"');
  });
  assert.deepEqual(offenders, [], `lucide imports remain: ${offenders.join(', ')}`);
});

test('nav, constellation and director desk are wired to the tech icon system', () => {
  const nav = read('src/components/studio/WorkspaceViews.tsx');
  assert.match(nav, /TechIcons\.tsx/);
  assert.match(nav, /frame active=\{isActive\}/);
  const constellation = read('src/features/directorDesk/components/PipelineConstellation.tsx');
  assert.match(constellation, /orbit frame/);
  assert.match(constellation, /checkHex/);
  const desk = read('src/features/directorDesk/components/DirectorDeskWorkspace.tsx');
  assert.match(desk, /STAGE_TECH_ICON_BY_ID/);
  const css = read('src/index.css');
  const v11 = css.slice(css.indexOf('V11 专属科技图标'));
  assert.match(v11, /ti-draw/);
  assert.match(v11, /ti-dot-pulse/);
  assert.match(v11, /ti-orbit-spin/);
  assert.match(v11, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(v11, /#04101F/i, 'blue-black base must not return');
});
