import { $, $$, icon, source, reduce, save } from './shared.js';
import { csvText } from './csv.js';
import { createStarfield } from './starfield.js';


// 卡组和分镜共用 market、shot、pos。所有状态留在这个实例，不占用 window。
export function initStudio({
  scenes,
  markets: catalog,
  directions
}, modal) {
  const markets = catalog.map(m => m.label),
    lang = catalog.map(m => m.language);
  const codes = catalog.map(m => m.code),
    hooks = catalog.map(m => m.hooks);
  const script = catalog.map(m => m.followup);
  let shot = 1,
    market = 0,
    auto = !reduce,
    elapsed = 0,
    last = 0,
    pos = 0,
    playing = false,
    heroVisible = true;
  let x0 = null,
    dragged = false,
    px = 0,
    py = 0;
  const deck = $('#deck'),
    art = $('.art'),
    control = $('.auto'),
    studio = $('#studio');
  const picks = (list, cls, fn) => $$('.' + cls).forEach(div => list.forEach((label, i) => {
    const el = document.createElement('button');
    el.textContent = label;
    el.onclick = () => fn(i);
    div.append(el);
  }));
  const {
    resize,
    paint
  } = createStarfield(art);
  let mt = 0;
  const preview=$('#openingVideo'), scenePlay=$('#scenePlay'), message=$('#studioNotice');
  let movie=-1, epoch=0, pendingTime=null, timer=0;
  const clearMessage=()=>{clearTimeout(timer);message.hidden=true};
  function showNotice(text){
    clearTimeout(timer);
    message.hidden=false;
    message.textContent=text;
  }
  function pause(){
    epoch++;
    preview.pause();
    playing=false;
    clearMessage();
  }
  function stopAndSync(){
    pause();
    setTime(pos);
  }
  document.addEventListener('studio:pause',stopAndSync);
  document.addEventListener('studio:manual',pauseAuto);

  // 两组市场按钮绑定同一个选择器，切换后同时刷新卡组和时间线。
  picks(markets, 'market', i => {
    market = i;
    choose(shot);
  });

  function choose(i, manual = true) {
    shot = (i + 3) % 3;
    elapsed = 0;
    if (manual) pauseAuto();
    updateDeck();
    if (manual || !playing) {
      pause();
      preview.hidden=true;
      pendingTime=null;
      setTime(0,true);
    }
  }
  scenes.forEach((label, i) => {
    const item = document.createElement('button');
    item.className = 'frame';
    item.innerHTML = '<div class="shot pic' + i + '"></div><div class="meta"><span></span><i></i></div><strong></strong><div class="track"></div>';
    item.onclick = () => {
      if (!dragged) {
        choose(i);
        if (lastFront === i) {studio.scrollIntoView();toggle()}
      }
    };
    deck.append(item);
    for (const name of ['scenes', 'shots']) {
      const b = document.createElement('button');
      b.innerHTML = name === 'scenes' ? '<i class="mini pic' + i + '"></i>' : '';
      b.append(label);
      b.onclick = () => choose(i);
      $('#' + name).append(b);
    }
  });
  let lastFront = shot;

  function updateDeck() {
    $$('.frame').forEach((el, i) => {
      const place = ['front', 'right', 'left'][(i - shot + 3) % 3];
      el.className = 'frame ' + place;
      el.setAttribute('aria-label', scenes[i] + (i === shot ? '，进入分镜预览' : '，切换镜头'));
      el.querySelector('strong').lang = lang[market];
      el.querySelector('strong').textContent = lines(market, i)[0];
      el.querySelector('.meta span').textContent = codes[market] + '  /  15s';
    });
    $$('.market').forEach(div => Array.from(div.children).forEach((el, i) => el.setAttribute('aria-pressed', market === i)));
    for (const list of ['#scenes', '#shots']) $$(list + ' button').forEach((el, i) => el.setAttribute('aria-pressed', shot === i));
  }

  function pauseAuto() {
    auto = false;
    syncButton();
  }

  function syncButton() {
    control.innerHTML = icon(auto ? 'pause' : 'play');
    control.setAttribute('aria-label', auto ? '暂停轮播' : '开始轮播');
  }
  control.onclick = () => {
    auto = !auto;
    stopAndSync();
    syncButton();
  };
  art.addEventListener('pointerdown', e => {
    if (e.target.closest('.orbitFoot')) return;
    lastFront = shot;
    dragged = false;
    x0 = e.clientX;
  });
  art.addEventListener('pointermove', e => {
    if (x0 !== null && Math.abs(e.clientX - x0) > 8) {
      dragged = true;
      deck.style.translate = Math.max(-105, Math.min(105, (e.clientX - x0) * .52)) + 'px 0';
    }
  });
  window.addEventListener('pointerup', e => {
    if (x0 === null) return;
    if (Math.abs(e.clientX - x0) > 32) choose(shot + (e.clientX < x0 ? 1 : -1));
    deck.style.translate = '';
    x0 = null;
  });
  window.addEventListener('pointercancel', () => {
    x0 = null;
    deck.style.translate = '';
    dragged = false;
  });
  art.onkeydown = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      choose(shot + (e.key === 'ArrowLeft' ? -1 : 1));
    }
    if (e.key === 'Enter' && e.target === art) studio.scrollIntoView();
    if (e.key === 'Enter' || e.key === ' ') {
      lastFront = shot;
      dragged = false;
    }
  };
  $('#home').onpointermove = e => {
    if (reduce || e.pointerType !== 'mouse') return;
    px = e.clientX / innerWidth - .5;
    py = e.clientY / innerHeight - .5;
    deck.style.setProperty('--rx', -py * 7 + 'deg');
    deck.style.setProperty('--ry', px * 10 + 'deg');
  };


  // key 的第二段仅在开场包含镜头号。后两段字幕由同一市场的三个版本共享。
  const changes = new Map();

  function key(m, i, n) {
    return [m, n === 0 ? i : 'locked', n].join('-');
  }

  function lines(m, i) {
    return [hooks[m][i], ...script[m]].map((line, n) => changes.get(key(m, i, n)) || line);
  }

  function order(i) {
    return [i, 2, 0];
  }
  const times = ['00–03s', '03–10s', '10–15s'],
    clock = $('#scrub'),
    time = $('#time');
  let current = -1;

  function setTime(v, rebuild = false) {
    pos = Math.max(0, Math.min(15, v));
    let n = pos < 3 ? 0 : pos < 10 ? 1 : 2;
    if (rebuild) {
      $('#script').replaceChildren();
      lines(market, shot).forEach((line, i) => {
        const b = document.createElement('button');
        const phase = document.createElement('span');
        phase.textContent = times[i];
        const caption = document.createElement('b');
        caption.lang = lang[market];
        caption.textContent = line;
        const direction = document.createElement('small');
        direction.textContent = directions[i === 0 ? shot : i + 2];
        b.append(phase, caption, direction);
        b.onclick = () => {
          pauseAuto();
          scrubTo([0, 3, 10][i]);
        };
        $('#script').append(b);
      });
      $('#note').textContent = '';
    }
    if (n !== current || rebuild) {
      current = n;
      $('#caption').value = lines(market, shot)[n];
      $('#artboard .shot').className = 'shot pic' + order(shot)[n];
      $('#subtitle').textContent = lines(market, shot)[n];
      $('#subtitle').lang = lang[market];
      $('#locale').textContent = codes[market] + '   /   NIGHT SERUM';
      $$('#script button').forEach((el, i) => el.setAttribute('aria-pressed', n === i));
      if (!reduce) $('#subtitle').animate([{
        opacity: 0,
        translate: '0 6px'
      }, {
        opacity: 1,
        translate: '0 0'
      }], {
        duration: 270
      });
    }
    clock.value = Math.floor(pos * 10);
    scenePlay.setAttribute('aria-label',playing?'暂停当前开场':'播放当前开场');
    time.textContent = '00:' + String(Math.floor(pos)).padStart(2, '0') + ' / 00:15';
    if ($('#run').dataset.play !== String(playing)) {
      $('#run').innerHTML = icon(playing ? 'pause' : 'play');
      $('#run').setAttribute('aria-label', playing ? '暂停分镜' : '播放分镜');
      $('#run').dataset.play = playing;
    }
  }
  // 三条 15 秒无声底片共用九组实时字幕。以原生视频为时钟，解码前保留旧静态预览。
  function scrubTo(t){
    pause();
    setTime(t);
    if(movie===shot&&preview.readyState>=1&&!preview.error){
      preview.currentTime=pos;
      preview.hidden=false;
    } else preview.hidden=true;
  }
  clock.oninput=()=>{pauseAuto();scrubTo(clock.value/10)};
  function failed(){
    pause();
    preview.hidden=true;
    setTime(pos);
    showNotice('分镜未能播放，请点击画面重试。');
  }
  function toggle(){
    pauseAuto();
    if(playing){stopAndSync();return}
    const id=++epoch;
    clearMessage();
    if(pos>=14.95)setTime(0);
    const fresh=movie!==shot||preview.error||preview.readyState===0;
    movie=shot;
    pendingTime=pos;
    if(fresh){
      preview.hidden=true;
      preview.src=new URL('../assets/video/studio-'+movie+'.mp4',import.meta.url).href;
      preview.load();
    }else{
      preview.currentTime=pos;
      pendingTime=null;
    }
    playing=true;
    setTime(pos);
    preview.muted=true;
    timer=setTimeout(()=>{if(id===epoch&&playing&&preview.readyState<2)failed()},10000);
    preview.play()?.catch(e=>{if(id===epoch&&e.name!=='AbortError')failed()});
  }
  $('#run').onclick=scenePlay.onclick=toggle;
  preview.onloadedmetadata=()=>{
    if(movie===shot&&pendingTime!==null){
      if(pendingTime>0)preview.currentTime=pendingTime;
      pendingTime=null;
    }
  };
  preview.onplaying=()=>{
    if(movie!==shot||!playing){preview.pause();return}
    preview.hidden=false;
    clearMessage();
  };
  preview.onwaiting=()=>{
    if(!playing)return;
    showNotice('分镜缓冲中…');
    timer=setTimeout(()=>{if(playing&&preview.readyState<3)failed()},10000);
  };
  preview.onerror=()=>{if(movie===shot&&preview.error)failed()};
  preview.onended=()=>{if(movie===shot){pause();setTime(15)}};
  preview.onpause=()=>{
    if(playing&&preview.paused&&!preview.ended&&preview.readyState>=1){
      playing=false;
      clearMessage();
      setTime(preview.currentTime);
    }
  };
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&playing)stopAndSync();
  });

  // 3 个市场 × 3 个开场 × 3 个镜头。导出的版本包含正在编辑的字幕。
  $('#csv').onclick = () => {
    const rows = [['项目', '市场', '语言', '开场', '时间段', '画面说明', '本地字幕']];
    markets.forEach((marketName, m) => {
      scenes.forEach((sceneName, shotIndex) => {
        lines(m, shotIndex).forEach((line, segment) => {
          const direction = directions[segment === 0 ? shotIndex : segment + 2];
          rows.push(['夜间精华 · 创意演示', marketName, lang[m], sceneName,
            times[segment], direction, line]);
        });
      });
    });
    save(new Blob([csvText(rows)], {
      type: 'text/csv;charset=utf-8;'
    }), 'OneFlow-Matrix.csv');
    $('#note').textContent = '分镜表已生成，含 9 个版本、27 个镜头。';
  };


  // 海报从同一张三联图裁切，和 style.css 的 .pic0/1/2 对应。
  $('#poster').onclick = async () => {
    pauseAuto();
    stopAndSync();
    try {
      await source.decode();
      const cv = document.createElement('canvas');
      cv.width = 1080;
      cv.height = 1920;
      const c = cv.getContext('2d'),
        n = order(shot)[current],
        w = 1920 * 1.21 * 1.5;
      c.drawImage(source, (1080 - w) * [0, .491, 1][n], -.21 * 1920 * [.47, .43, .48][n], w, 1920 * 1.21);
      let g = c.createLinearGradient(0, 0, 0, 1920);
      [[0, '#06052355'], [.25, '#00000000'], [.53, '#00000000'], [1, '#070517d9']].forEach(p => g.addColorStop(...p));
      c.fillStyle = g;
      c.fillRect(0, 0, 1080, 1920);
      c.fillStyle = 'white';
      c.font = '47px monospace';
      c.fillText($('#locale').textContent, 75, 167);
      c.font = market === 1 ? '74px serif' : 'italic 99px Georgia,serif';
      const words = $('#subtitle').textContent.split(market === 1 ? '' : ' '),
        wrap = [''];
      for (const word of words.flatMap(w => c.measureText(w).width > 930 ? w.match(/.{1,13}/gu) : [w])) {
        const test = wrap.at(-1) + (market === 1 || !wrap.at(-1) ? '' : ' ') + word;
        if (c.measureText(test).width > 936 && wrap.at(-1)) wrap.push(word);
        else wrap[wrap.length - 1] = test;
      }
      wrap.forEach((line, i) => c.fillText(line, 76, 1700 - (wrap.length - i - 1) * 116, 938));
      const name = 'OneFlow-' + codes[market] + '-' + (shot + 1) + '-' + (current + 1) + '.png';
      cv.toBlob(blob => {
        if (blob) {
          save(blob, name);
          $('#note').textContent = '竖版画面已生成 · 1080 × 1920';
        } else $('#note').textContent = '画面保存失败，请重新尝试。';
      });
    } catch {
      $('#note').textContent = '图片未完成加载，请刷新后重试。';
    }
  };


  // 首屏离开视口或弹框打开时停止无用重绘。时间线按秒，滑杆按十分之一秒。
  function scrollState() {
    const hero = $('#home').getBoundingClientRect();
    heroVisible = hero.top < innerHeight && hero.bottom > innerHeight * .55;
    const a = ['#voyage', '#home', '#global', '#studio', '#case'].filter(id => $(id).getBoundingClientRect().top < innerHeight * .43).pop();
    $$('nav a').forEach(el => el.classList.toggle('active', el.hash === a));
  }

  function tick(t) {
    const dt = last ? Math.min(500, t - last) : 0;
    last = t;
    if (!document.hidden && !$('dialog[open]')) {
      if (heroVisible) {
        if (auto && x0 === null) {
          elapsed += dt;
          if (elapsed >= 5400) choose(shot + 1, false);
        }
        deck.style.setProperty('--prog', (auto ? 100 * elapsed / 5400 : 100) + '%');
        if (!reduce && t - mt > 33) {
          paint(t / 1000, px, py);
          mt = t;
        }
      }
      if(playing&&movie===shot&&pendingTime===null&&preview.readyState>=2&&!preview.seeking){
        setTime(preview.currentTime);
        if(preview.currentTime>=15){pause();setTime(15)}
      }
    }
    requestAnimationFrame(tick);
  }
  addEventListener('resize', resize);
  addEventListener('scroll', scrollState, {
    passive: true
  });
  syncButton();
  choose(1, false);
  scrollState();
  resize();
  requestAnimationFrame(tick);
  const edit = $('#caption');
  edit.onfocus = () => {
    pauseAuto();
    stopAndSync();
  };

  function changeLine(value) {
    const k = key(market, shot, current);
    if (value) changes.set(k, value);
    else changes.delete(k);
    const line = lines(market, shot)[current];
    $('#script').children[current].querySelector('b').textContent = line;
    $('#subtitle').textContent = line;
    updateDeck();
    $('#note').textContent = current === 0 ? '仅修改当前开场。' : '同一市场的三个版本共享此镜头的字幕。';
  }
  edit.oninput = () => changeLine(edit.value.trim());
  edit.onblur = () => {
    edit.value = lines(market, shot)[current];
  };
  $('#undo').onclick = () => {
    pauseAuto();
    stopAndSync();
    changeLine('');
    edit.value = lines(market, shot)[current];
  };
  $('#compare').onclick = () => {
    pauseAuto();
    const matrix = $('#matrix');
    matrix.replaceChildren();
    markets.forEach((m, a) => scenes.forEach((name, b) => {
      let el = document.createElement('button');
      el.setAttribute('aria-pressed', a === market && b === shot);
      el.innerHTML = '<i class="mini pic' + b + '"></i><b><small></small><span></span></b>';
      el.querySelector('small').textContent = m + ' · ' + name;
      el.querySelector('span').textContent = lines(a, b)[0];
      el.onclick = () => {
        market = a;
        choose(b);
        $('#all').close();
        toggle();
        $('.work').scrollIntoView({
          block: 'start'
        });
      };
      matrix.append(el);
    }));
    modal('#all');
  };
}
