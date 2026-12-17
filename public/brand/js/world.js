import {setMarket} from './brief.js';
import { $, $$, icon, save } from './shared.js';
import { csvText } from './csv.js';
import { createZones, local, next, stamp } from './zones.js';
import { createGlobe } from './globe.js';
import { createCatalog } from './catalog.js';

// 控制器在初始化时只建一次。items 的每项保留路线，回看时恢复对应文案。
export function initWorld(data) {
  const {
    routes,
    land
  } = data;
  // 前六条沿用 V5。新增一条按影片数据生成，城市顺序与首屏一致。
  const { reels } = data.orbit;
  routes.push({ id:'reels', title:'六城短片', collection:'reels', cities:reels.map(x=>x.city) });
  const zones = createZones(data.timezones, data['city-labels']);
  const {
    routeCities,
    isShowcase,
    copy
  } = createCatalog(data, zones);
  let route = 0,
    primary = [],
    chosen,
    tour = 0,
    items = [];
  const seek = $('#seek'),
    list = $('#matches'),
    hour = $('#hour');
  const globe = createGlobe({
    zones,
    geoDots: land,
    readSelection: () => ({
      primary,
      items,
      chosen
    }),
    choose,
    stopTour
  });

  function setRoute(n, preferred) {
    stopTour();
    route = n;
    primary = routeCities(n);
    $('#multi').disabled = !primary.length;
    $('#tour').disabled = !primary.length;
    $$('#routes button').forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    $('.quick').replaceChildren();
    primary.forEach(z => {
      const b = document.createElement('button');
      b.textContent = z.title;
      b.onclick = () => choose(z);
      $('.quick').append(b);
    });
    $('#multi').textContent = '整条路线加入排期（' + primary.length + ' 城）';
    $('#draft').textContent = isShowcase(n) ? '六城六种品类，比较不同市场的创意。' : '夜间精华 · ' + primary.length + ' 城首映，按每座城市的当地时间排期。';
    choose(preferred || primary[0]);
  }
  routes.forEach(({
    title
  }, i) => {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = () => setRoute(i);
    $('#routes').append(b);
  });
  $('#multi').onclick = () => {
    stopTour();
    const rows = primary.map(z => ({
      z,
      t: next(z, hour.value),
      route
    }));
    if (rows.some(a => !a.t)) {
      $('#notice').textContent = '请先选择发布时间。';
      hour.focus();
      return;
    }
    items = items.filter(a => !primary.includes(a.z)).concat(rows);
    display();
    $('#notice').textContent = '已更新 ' + primary.length + ' 城 · 当地 ' + hour.value + '，按实际先后排序。';
    $('.manifest').scrollIntoView({
      block: 'start'
    });
  };
  const bj = zones.find(z => z.city === 'Shanghai');


  // 选择城市只改展示，手动加城市或批量加入时才更新队列。
  function refresh() {
    const p = next(chosen, hour.value);
    $('#clock').textContent = local(chosen, Date.now()).slice(11);
    $('#when').textContent = p ? '当地 ' + stamp(chosen, p) + '   /   北京 ' + stamp(bj, p) : '请选择有效时间';
    $('#add').disabled = !p;
    $('#add').textContent = items.some(o => o.z === chosen) ? '更新排期' : '加入排期';
  }

  function stopTour() {
    clearInterval(tour);
    tour = 0;
    $('#tour').innerHTML = icon('play') + '播放路线';
  }

  let readyForInput=false;
  function choose(z, manual = true) {
    if (!z) return;
    if (manual) stopTour();
    chosen = z;
    if(manual&&readyForInput)setMarket(z.title,reels.find(r=>r.city===z.city));
    globe.focus(z);
    list.hidden = true;
    seek.value = '';
    $('#where').textContent = z.country + '  /  ' + z.iso;
    $('#place').textContent = z.title;
    const s = copy(z.city, route);
    $("#product").classList.toggle("serum", !isShowcase(route));
    $('#category').textContent = s ? s.category + ' · 创意示例' : '目的地规划 · ' + z.iso;
    $('#native').textContent = s ? s.headline : z.city;
    $('#meaning').textContent = s ? s.translation : '可规划当地时间，市场开放情况及内容方案请与团队确认。';
    $('#product').style.display = s ? 'block' : 'none';
    const card = $('#product').style;
    const film = s && routes[route].collection === 'reels';
    card.backgroundImage = film ? 'url("' + new URL('../assets/images/relay'+Math.floor(s.asset/3)+'.webp', import.meta.url).href + '")' : '';
    card.backgroundSize = film ? '305% auto' : '';
    if (film) card.backgroundPosition = [1,50,99][s.asset%3] + '% 3%';
    else if (s) $('#product').style.backgroundPosition = [1, 50, 99][s.imageIndex % 3] + '% ' + (isShowcase(route) ? s.imageIndex < 3 ? '1%' : '99%' : '50%');
    $$('.quick button').forEach((b, i) => {
      b.classList.toggle('on', primary[i] === z);
      b.setAttribute('aria-pressed', primary[i] === z);
    });
    if (manual) $('#notice').textContent = '';
    refresh();
  }
  $('#tour').onclick = () => {
    if (tour) return stopTour();
    let i = 0;
    choose(primary[0], false);
    $('#tour').innerHTML = icon('pause') + '暂停巡游';
    tour = setInterval(() => {
      if (++i === primary.length) return stopTour();
      choose(primary[i], false);
    }, 3200);
  };

  function search() {
    stopTour();
    list.replaceChildren();
    list.hidden = false;
    const q = seek.value.trim().toLowerCase();
    let found = zones.filter(z => z.key.includes(q)).sort((a, b) => Number(b.iso.toLowerCase() === q) - Number(a.iso.toLowerCase() === q));
    if (!found.length) list.innerHTML = '<div>未找到时区，试试国家名或英文城市名。</div>';
    for (const z of found) {
      let b = document.createElement('button');
      b.textContent = z.country + ' · ' + z.title + '  ' + z.iso;
      b.onclick = () => choose(z);
      list.append(b);
    }
  }
  seek.onfocus = seek.oninput = search;
  seek.onkeydown = e => {
    if (e.key === 'Enter') list.querySelector('button')?.click();
    if (e.key === 'ArrowDown') list.querySelector('button')?.focus();
  };
  document.addEventListener('click', e => {
    if (!e.target.closest('.searchbox,#matches')) list.hidden = true;
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') list.hidden = true;
  });


  // 按绝对时间排序，避免当地日期相同、北京时间跨日的错序。
  function display() {
    items.sort((a, b) => a.t - b.t);
    $('#queue').replaceChildren();
    $('#total').textContent = items.length;
    $('#savePlan').disabled = !items.length;
    items.forEach(({
      z,
      t,
      route: r
    }) => {
      const el = document.createElement('div');
      el.className = 'entry';
      el.innerHTML = [
        '<button class="visit"></button>',
        '<span class="phrase" dir="auto"></span>',
        '<span><small>当地时间</small>' + stamp(z, t) + '</span>',
        '<span><small>北京时间</small>' + stamp(bj, t) + '</span>',
        '<button class="remove">' + icon('close') + '</button>'
      ].join('');
      el.querySelector('.visit').textContent = z.country + ' · ' + z.title;
      el.querySelector('.phrase').textContent = copy(z.city, r)?.headline || '待定';
      el.querySelector('.visit').onclick = () => {
        setRoute(r, z);
        $('.atlas').scrollIntoView({
          block: 'start'
        });
      };
      el.querySelector('.remove').setAttribute('aria-label', '移除' + z.title);
      el.querySelector('.remove').onclick = () => {
        items = items.filter(a => a.z !== z);
        display();
        $('#notice').textContent = '已移除 ' + z.title;
      };
      $('#queue').append(el);
    });
    refresh();
  }
  hour.oninput = () => {
    stopTour();
    refresh();
  };
  $('#add').onclick = () => {
    stopTour();
    const t = next(chosen, hour.value);
    if (!t) return;
    items = items.filter(a => a.z !== chosen);
    items.push({
      z: chosen,
      t,
      route
    });
    display();
    $('#notice').textContent = chosen.title + ' 排期已更新，仅在本页保存。';
  };
  $('#savePlan').onclick = () => {
    const rows = [['市场', '城市', '时区', '当地时间', '北京时间', '创意', '开场文案', '中文释义', '备注']];
    for (const {
      z,
      t,
      route: r
    } of items) {
      const v = copy(z.city, r);
      rows.push([z.country, z.title, z.tz, local(z, t), local(bj, t), v?.category ?? '待定', v?.headline ?? '', v?.translation ?? '', '规划示例，未发布']);
    }
    save(new Blob([csvText(rows)], {
      type: 'text/csv;charset=utf-8;'
    }), 'NOP-AI-Schedule.csv');
    $('#notice').textContent = '已生成 ' + items.length + ' 个城市的排期表。';
  };
  setRoute(routes.findIndex(row => row.id === 'reels'));
  readyForInput=true;
  display();
  $('#notice').textContent = '先选择城市或整条路线。点击排期中的城市，可回看对应开场。';
  setInterval(refresh, 15000);
  // 旅程只切换预览城市。真实加入排期仍需用户点按。
  // 监听器在 boot.js 同步注册(防首次点击事件丢失),这里只返回选择函数。
  return function selectCity(detail) {
    const city = zones.find(z=>z.city===detail.city);
    if (!city) return;
    const target = detail.route ? routes.findIndex(r => r.id === detail.route)
      : routes.findIndex(r => r.id === 'reels' && r.cities.includes(detail.city));
    const match = target >= 0 ? target : routes.findIndex(r => r.cities.includes(detail.city));
    setRoute(Math.max(0,match),city);
    $('.atlas').scrollIntoView({block:'start'});
  };
}
