// 网站只展示一条主案例。其他四条保留为视频内容索引，修改 JSON 不会改写视频。
export function showCase({ projects, featured }) {
  const item = projects.find(project => project.id === featured);
  if (!item?.metrics) throw new Error('主案例缺少 metrics 字段');
  const section = document.querySelector('#case');
  section.querySelector('#case-title').textContent = item.title;
  section.querySelector('#case-intro').textContent = item.intro +
    (item.finalSharePercent == null ? '' : '决赛赛果类内容贡献了项目总曝光的 ' + item.finalSharePercent + '%。');
  section.querySelector('#case-scope').textContent = item.markets.join('、') + '。' + item.scope;
  const blocks = item.metrics.map(({label, value, unit}) => {
    const block = document.createElement('div');
    const number = document.createElement('strong');
    number.textContent = value.toLocaleString('zh-CN');
    if (unit) {
      const suffix = document.createElement('em');
      suffix.textContent = unit;
      number.append(suffix);
    }
    block.append(number, label);
    return block;
  });
  section.querySelector('.stats').replaceChildren(...blocks);
}
