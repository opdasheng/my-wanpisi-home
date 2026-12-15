import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const v171 = css.slice(css.indexOf('V17.1 去橙'));
const desk = readFileSync(new URL('../src/features/directorDesk/components/DirectorDeskWorkspace.tsx', import.meta.url), 'utf8');
const nav = readFileSync(new URL('../src/components/studio/WorkspaceViews.tsx', import.meta.url), 'utf8');
function lum(hex: string): number {
  const rgb = [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(c=>c<=0.03928?c/12.92:((c+0.055)/1.055)**2.4);
  return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2];
}
const contrast=(a:string,b:string)=>{const[hi,lo]=[lum(a),lum(b)].sort((x,y)=>y-x);return(hi+0.05)/(lo+0.05);};
test('V17.1 去橙: 橙 token 全部映射紫系', () => {
  for (const t of ['--nop-orange: #7438FF','--solar-orange: #7438FF','--studio-signal: #7438FF',
    '--color-orange-500: #8B5CF6','--color-amber-500: #8B5CF6','--studio-ember: #9D8EF3'])
    assert.ok(v171.includes(t), t);
  assert.ok(!/#FF6338|#FF5A2E|#FF7A/.test(v171), 'V17.1 层无橙色值');
  assert.ok(!/#FF5A2E|#E85D04|#D97706|#F59E0B/.test(nav), '导航 hue 无橙');
});
test('V17.1 主按钮电光紫渐变白字对比度>=4.5', () => {
  assert.ok(v171.includes('linear-gradient(135deg, #8B5CF6 0%, #7438FF 48%, #5B21D6 100%)'));
  for (const bg of ['#7438FF','#5B21D6']) assert.ok(contrast('#FFFFFF',bg)>=4.5, bg);
});
test('V17.1 顶部窄条深紫 + 圆环毛笔断笔不裁切', () => {
  assert.ok(v171.includes('.app-chrome') && v171.includes('rgba(5, 3, 13, 0.96)'));
  assert.ok(v171.includes('.nop-enso { right: 6px;'));
  assert.ok(desk.includes('strokeDasharray="96 7 54 11 130 5 38 13 88 9"'), '断笔虚线');
  assert.ok(desk.includes('NO.00888'));
});
