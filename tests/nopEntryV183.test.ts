import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const splash = readFileSync(
  new URL('../src/features/app/components/StartupSplash.tsx', import.meta.url),
  'utf8',
);
const constellation = readFileSync(
  new URL('../src/features/directorDesk/components/PipelineConstellation.tsx', import.meta.url),
  'utf8',
);
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v183 = css.slice(css.indexOf('V18.3 残留清理'));

test('V18.3 双层开屏根治: App 不再叠第二层入口, 首次点击必进', () => {
  assert.match(app, /const \[showStartupSplash, setShowStartupSplash\] = useState\(false\)/);
  assert.equal((splash.match(/onClick=\{onEnter\}/g) ?? []).length, 3);
});

test('V18.3 小面积橙残留清零: 金 token/导航标签/能量条全紫系', () => {
  assert.ok(v183.length > 400);
  assert.match(v183, /--studio-gold: #B8AEEB/);
  assert.match(v183, /\.nav-item-active \.nav-badge/);
  assert.match(v183, /\.cosmos-energy-fill \{[^}]*#7438FF/);
  assert.doesNotMatch(v183, /#FFC9B3|#F97316|#EA580C|#FFB800|#FF6338|#FF8A00/);
  assert.doesNotMatch(constellation, /#EA580C|#FFB800/);
});
