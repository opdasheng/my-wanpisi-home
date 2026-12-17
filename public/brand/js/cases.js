import {$} from './shared.js';

// 只使用原项目字段，区分单月、全周期和活动整体数据。
export function showCase({ projects, featured }) {
  const names={hisense:'世界杯',washer:'洗衣机',beauty:'女性消费品',mobile:'手机',electronics:'消费电子'};
  const group=$('#projects');
  function choose(item){
    for(const b of group.children)b.setAttribute('aria-pressed',String(b.value===item.id));
    $('#caseFilm').hidden=item.id!=='hisense';
    $('#case-title').textContent=item.title;
    $('#case-intro').textContent=item.intro?item.intro+'决赛赛果类内容贡献了总曝光的 '+item.finalSharePercent+'%。':item.notes+'。';
    $('#case-scope').textContent=(item.scope?item.markets.join('、')+'。'+item.scope:item.details+'。'+item.notes+'。')+' 来源为 NOP AI 项目复盘第 '+item.page+' 页，历史数据仅供参考。';
    $('#case details').open=false;
    const metrics=item.metrics||[{label:item.metric,value:item.amount,unit:item.unit}];
    $('.event .stats').replaceChildren(...metrics.map(({label,value,unit})=>{
      const block=document.createElement('div'),number=document.createElement('strong'),suffix=document.createElement('em');
      number.textContent=value.toLocaleString('zh-CN');
      suffix.textContent=unit;
      number.append(suffix);
      block.append(number,label);
      if(!item.metrics){const extra=document.createElement('p');extra.textContent=item.details;block.append(extra)}
      return block;
    }));
  }
  const first=projects.find(p=>p.id===featured);
  for(const item of [first,...projects.filter(p=>p!==first)]){
    const b=document.createElement('button');
    b.textContent=names[item.id]||item.title;
    b.value=item.id;
    b.onclick=()=>choose(item);
    group.append(b);
  }
  $('#heroProof').onclick=()=>choose(first);
  choose(first);
}
