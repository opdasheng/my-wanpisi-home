import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { CAMPAIGN_IMG, GLOBE_IMG, NOP_LOGO } from './nopEntryAssets.ts';
import { PROMO_POSTER } from './nopPromoPoster.ts';

/**
 * OneFlow V18 入口层（原创实现，2026-12-15）。
 *
 * 对外讲 NOP AI 全球分发与品牌内容资产：一款产品、三种构图、
 * 三个市场各三种开场，锁分镜只换首三秒。全部内容为静态预设演示：
 * 未接通生成、投放、获客与预约；画面为自绘 CSS/SVG 示意，
 * 不是真实生成结果。案例数据与联系方式未核对，不在此展示。
 * 「进入工作台」走 onEnter，工作台功能入口不受本层影响。
 */

type StartupSplashProps = {
  onEnter: () => void;
};

type CompositionId = 'product' | 'person' | 'texture';

type Opening = {
  id: string;
  angle: string;
  hook: string;
  gloss: string;
};

type Market = {
  id: string;
  name: string;
  language: string;
  openings: Opening[];
  doseLine: string;
  guideLine: string;
};

const COMPOSITIONS: { id: CompositionId; name: string; note: string }[] = [
  { id: 'product', name: '产品构图', note: '瓶身居中，品牌一眼认出' },
  { id: 'person', name: '人物构图', note: '真人场景，代入使用时刻' },
  { id: 'texture', name: '质地构图', note: '质地特写，放大触感' },
];

const MARKETS: Market[] = [
  {
    id: 'us',
    name: '美国',
    language: 'English',
    openings: [
      { id: 'us-a', angle: '痛点直给', hook: 'Still guessing how much serum to use?', gloss: '还在猜精华该用多少？' },
      { id: 'us-b', angle: '数字钩子', hook: 'Two drops. That is the whole routine.', gloss: '两滴，就是全部步骤。' },
      { id: 'us-c', angle: '场景切入', hook: 'Your 7 a.m. skin, before coffee.', gloss: '早上 7 点、咖啡之前的皮肤状态。' },
    ],
    doseLine: 'Press once — watch the measured dose.',
    guideLine: 'Tap to see sizes and shades.',
  },
  {
    id: 'jp',
    name: '日本',
    language: '日本語',
    openings: [
      { id: 'jp-a', angle: '痛点直给', hook: '量、なんとなくで決めていませんか？', gloss: '用量，是不是一直凭感觉？' },
      { id: 'jp-b', angle: '数字钩子', hook: '2滴で、朝のケアは終わり。', gloss: '两滴，结束晨间护理。' },
      { id: 'jp-c', angle: '场景切入', hook: '出かける前の3分で。', gloss: '出门前的 3 分钟。' },
    ],
    doseLine: '1プッシュで、適量が見える。',
    guideLine: 'サイズと色を見る。',
  },
  {
    id: 'es',
    name: '西班牙',
    language: 'Español',
    openings: [
      { id: 'es-a', angle: '痛点直给', hook: '¿Sigues adivinando cuánto sérum usar?', gloss: '还在猜精华该用多少？' },
      { id: 'es-b', angle: '数字钩子', hook: 'Dos gotas. Nada más.', gloss: '两滴，仅此而已。' },
      { id: 'es-c', angle: '场景切入', hook: 'Tu piel a las 7 de la mañana.', gloss: '早上 7 点的皮肤状态。' },
    ],
    doseLine: 'Un toque y ves la dosis exacta.',
    guideLine: 'Toca para ver tamaños y tonos.',
  },
];

type Shot = {
  start: number;
  end: number;
  title: string;
  visual: string;
  subtitle: string;
  locked: boolean;
};

function shotsFor(market: Market, opening: Opening, editedHook: string | undefined): Shot[] {
  return [
    {
      start: 0,
      end: 3,
      title: '开场钩子',
      visual: '首三秒只换这一镜：构图与开场句随版本切换',
      subtitle: editedHook ?? opening.hook,
      locked: false,
    },
    {
      start: 3,
      end: 10,
      title: '用量演示',
      visual: '锁定分镜：按压出液，定量一滴落入掌心（预设示意）',
      subtitle: market.doseLine,
      locked: true,
    },
    {
      start: 10,
      end: 15,
      title: '商品引导',
      visual: '锁定分镜：瓶身与规格同框，引导查看商品（预设示意）',
      subtitle: market.guideLine,
      locked: true,
    },
  ];
}

const DEMO_NOTICE = '静态预设演示 · 未接通生成 / 投放 / 获客 / 预约';

/** 紫色飞白星环：自绘 SVG，多段弧线粗细与透明度渐变，留断口。 */
function VioletRing({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="nop-entry-ring-grad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#6040DF" />
          <stop offset="55%" stopColor="#815AFF" />
          <stop offset="100%" stopColor="#B4A2FF" />
        </linearGradient>
      </defs>
      <circle cx="100" cy="100" r="86" fill="none" stroke="url(#nop-entry-ring-grad)" strokeWidth="3" strokeDasharray="430 110" strokeLinecap="round" opacity="0.95" transform="rotate(-38 100 100)" />
      <circle cx="100" cy="100" r="78" fill="none" stroke="#B4A2FF" strokeWidth="7" strokeDasharray="300 190" strokeLinecap="round" opacity="0.5" transform="rotate(24 100 100)" />
      <circle cx="100" cy="100" r="93" fill="none" stroke="#815AFF" strokeWidth="1.6" strokeDasharray="180 404" strokeLinecap="round" opacity="0.65" transform="rotate(128 100 100)" />
      <circle cx="100" cy="100" r="70" fill="none" stroke="#6040DF" strokeWidth="10" strokeDasharray="120 320" strokeLinecap="round" opacity="0.35" transform="rotate(-96 100 100)" />
      <circle cx="168" cy="42" r="3.2" fill="#F8F8FF" opacity="0.9" />
      <circle cx="30" cy="150" r="2.2" fill="#B4A2FF" opacity="0.8" />
      <circle cx="182" cy="128" r="1.8" fill="#B4A2FF" opacity="0.7" />
    </svg>
  );
}

/** 三种构图：GPT 原包 campaign 素材三裁切（产品/人物/质地）。 */
const CAMPAIGN_POS: Record<CompositionId, string> = {
  product: '0% 47%',
  person: '49.1% 43%',
  texture: '100% 48%',
};
function CompositionArt({ id }: { id: CompositionId }) {
  return (
    <img
      className="nop-entry-art nop-entry-photo"
      src={CAMPAIGN_IMG}
      
      sizes="(max-width: 720px) 60vw, 320px"
      alt=""
      loading="lazy"
      style={{ objectPosition: CAMPAIGN_POS[id] }}
    />
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function csvCell(value: string | number): string {
  const text = String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}


/**
 * V18.9 主宣传片《让世界，为你停一秒》双版本 (用户批准 2026-12-15):
 * 电脑 1080 高清版 / 手机流畅版按视口自动选, 点击才动态加载, 海报先行。
 * 旧 35 秒品牌片下架留档, 只剩停一秒 + 月球跳舞。
 */
type FilmKind = 'promo' | 'moon';

function useFilm() {
  const [filmOpen, setFilmOpen] = useState(false);
  const [filmKind, setFilmKind] = useState<FilmKind>('promo');
  const [promoSrc, setPromoSrc] = useState('');
  const openFilm = (kind: FilmKind = 'promo') => {
    setFilmKind(kind);
    setFilmOpen(true);
    if (kind === 'promo' && !promoSrc) {
      const isMobile = window.matchMedia('(max-width: 719px)').matches;
      const load = isMobile
        ? Promise.all([import('./nopPromoMobile1.ts'), import('./nopPromoMobile2.ts')]).then((ms) => ms.map((m) => m.PART).join(''))
        : Promise.all([import('./nopPromoDesktop1.ts'), import('./nopPromoDesktop2.ts'), import('./nopPromoDesktop3.ts'), import('./nopPromoDesktop4.ts')]).then((ms) => ms.map((m) => m.PART).join(''));
      void load.then((b64) => {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        setPromoSrc(URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' })));
      });
    }
  };
  return { filmOpen, setFilmOpen, filmKind, promoSrc, openFilm };
}

function FilmDialog({ film }: { film: ReturnType<typeof useFilm> }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [needSoundTap, setNeedSoundTap] = useState(false);
  // V18.10 iOS: 异步 blob 丢手势, 带声自动播被拦停 00:00。
  // ref 强制 muted 落 DOM 静音首播, 播起来后尝试出声, 被拦留「点出声」。
  const soundWantedRef = useRef(false);
  const attachVideo = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (!node) return;
    // 只在挂载时静音首播; ref 身份稳定, 重渲染不重挂, 不会把用户开的声音关回去。
    node.muted = !soundWantedRef.current;
    node.defaultMuted = true;
    void node.play().catch(() => undefined);
  }, []);
  const tryUnmute = () => {
    const video = videoRef.current;
    if (!video || !video.muted) return;
    video.muted = false;
    soundWantedRef.current = true;
    void video.play().then(() => setNeedSoundTap(false)).catch(() => {
      video.muted = true;
      soundWantedRef.current = false;
      setNeedSoundTap(true);
      void video.play().catch(() => undefined);
    });
  };
  if (!film.filmOpen) return null;
  return (
    <div className="nop-entry-film" role="dialog" aria-label="NOP AI 宣传片">
      <button type="button" className="nop-entry-film-close" onClick={() => film.setFilmOpen(false)} aria-label="关闭宣传片">✕</button>
      <div className="nop-entry-film-tabs" role="tablist" aria-label="宣传片切换">
        <button type="button" className={film.filmKind === 'promo' ? 'is-on' : ''} onClick={() => film.openFilm('promo')}>宣传片 · 停一秒</button>
        <button type="button" className={film.filmKind === 'moon' ? 'is-on' : ''} onClick={() => film.openFilm('moon')}>月球跳舞</button>
      </div>
      {film.filmKind === 'moon' ? (
        <video key="moon" ref={attachVideo} controls autoPlay muted playsInline preload="auto" poster="/assets/hero-poster.jpg" src="/assets/temp.mp4" onPlaying={tryUnmute} />
      ) : (
        <video key="promo" ref={attachVideo} controls autoPlay muted playsInline preload="auto" poster={PROMO_POSTER} src={film.promoSrc || undefined} onPlaying={tryUnmute} />
      )}
      {needSoundTap ? (
        <button type="button" className="nop-entry-film-sound" onClick={tryUnmute}>🔇 点出声</button>
      ) : null}
    </div>
  );
}

export function StartupSplash({ onEnter }: StartupSplashProps) {
  const [compositionIndex, setCompositionIndex] = useState(0);
  const [marketId, setMarketId] = useState(MARKETS[0].id);
  const [openingId, setOpeningId] = useState(MARKETS[0].openings[0].id);
  const [editedHooks, setEditedHooks] = useState<Record<string, string>>({});
  const [playhead, setPlayhead] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [exportNote, setExportNote] = useState('');
  const film = useFilm();
  const openFilm = film.openFilm;

  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(0);
  const storyboardRef = useRef<HTMLElement | null>(null);
  const compareRef = useRef<HTMLElement | null>(null);

  const market = MARKETS.find((item) => item.id === marketId) ?? MARKETS[0];
  const opening = market.openings.find((item) => item.id === openingId) ?? market.openings[0];
  const composition = COMPOSITIONS[compositionIndex];
  const shots = useMemo(
    () => shotsFor(market, opening, editedHooks[opening.id]),
    [market, opening, editedHooks],
  );
  const currentShotIndex = playhead < 3 ? 0 : playhead < 10 ? 1 : 2;
  const currentShot = shots[currentShotIndex];

  const stepComposition = (delta: number) => {
    setCompositionIndex((index) => (index + delta + COMPOSITIONS.length) % COMPOSITIONS.length);
  };

  // 键盘左右键切换构图；正在编辑字幕等输入时不拦截。
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (target?.isContentEditable) return;
      if (event.key === 'ArrowLeft') stepComposition(-1);
      if (event.key === 'ArrowRight') stepComposition(1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // 预设播放：推进播放头，当前分镜行与字幕随之同步。
  useEffect(() => {
    if (!playing) return;
    const timer = window.setInterval(() => {
      setPlayhead((value) => {
        const next = Math.round((value + 0.1) * 10) / 10;
        if (next >= 15) {
          setPlaying(false);
          return 15;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing]);

  const selectVersion = (nextMarket: Market, nextOpening: Opening, scrollBack: boolean) => {
    setMarketId(nextMarket.id);
    setOpeningId(nextOpening.id);
    setPlayhead(0);
    setPlaying(false);
    if (scrollBack) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      storyboardRef.current?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  // 水平拖动超过 32px 切换构图；纵向手势交给页面滚动（touch-action: pan-y）。
  const handleStagePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragStartRef.current = { x: event.clientX, y: event.clientY };
  };
  const handleStagePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    dragStartRef.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
      suppressClickRef.current = Date.now();
      stepComposition(dx < 0 ? 1 : -1);
    }
  };

  const handleCardClick = (index: number) => {
    if (Date.now() - suppressClickRef.current < 350) return;
    setCompositionIndex(index);
  };

  const exportCsv = () => {
    const rows: string[][] = [
      ['版本', '市场', '语言', '开场角度', '镜头', '时间（秒）', '画面说明', '字幕', '状态'],
    ];
    for (const item of MARKETS) {
      for (const itemOpening of item.openings) {
        const versionShots = shotsFor(item, itemOpening, editedHooks[itemOpening.id]);
        versionShots.forEach((shot, shotIndex) => {
          rows.push([
            `${item.name} · ${itemOpening.angle}`,
            item.name,
            item.language,
            itemOpening.angle,
            `镜头 ${shotIndex + 1} ${shot.title}`,
            `${shot.start}-${shot.end}`,
            shot.visual,
            shot.subtitle,
            shot.locked ? '锁定' : '首三秒可换',
          ]);
        });
      }
    }
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\n')}`;
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'nop-ai-storyboard-9x3.csv');
    setExportNote('已生成 CSV：9 版 × 3 镜 = 27 镜，含你改过的开场字幕。');
  };

  const exportPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setExportNote('当前浏览器不支持画布导出，PNG 未生成。');
      return;
    }
    ctx.fillStyle = '#05050B';
    ctx.fillRect(0, 0, 1080, 1920);

    // 自绘紫色飞白星环
    const ring = (radius: number, width: number, color: string, alpha: number, start: number, sweep: number) => {
      ctx.beginPath();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.arc(540, 760, radius, start, start + sweep);
      ctx.stroke();
      ctx.globalAlpha = 1;
    };
    ring(360, 10, '#815AFF', 0.95, -2.4, 4.6);
    ring(326, 26, '#B4A2FF', 0.45, -0.6, 3.4);
    ring(392, 5, '#6040DF', 0.8, 0.8, 2.2);
    ring(292, 40, '#6040DF', 0.3, 2.2, 1.6);

    // 瓶身示意
    const bottleGrad = ctx.createLinearGradient(430, 520, 650, 1020);
    bottleGrad.addColorStop(0, '#B4A2FF');
    bottleGrad.addColorStop(0.5, '#815AFF');
    bottleGrad.addColorStop(1, '#6040DF');
    ctx.fillStyle = '#2A1B63';
    ctx.fillRect(508, 470, 64, 70);
    ctx.fillStyle = '#B4A2FF';
    ctx.fillRect(494, 536, 92, 30);
    ctx.fillStyle = bottleGrad;
    ctx.beginPath();
    ctx.roundRect(430, 566, 220, 470, 44);
    ctx.fill();
    ctx.fillStyle = 'rgba(5,5,11,0.55)';
    ctx.beginPath();
    ctx.roundRect(472, 742, 136, 140, 14);
    ctx.fill();
    ctx.fillStyle = '#F8F8FF';
    ctx.textAlign = 'center';
    ctx.font = '700 44px sans-serif';
    ctx.fillText('NOP', 540, 806);
    ctx.fillStyle = '#B7B6CA';
    ctx.font = '24px sans-serif';
    ctx.fillText('S E R U M', 540, 848);

    ctx.fillStyle = '#B4A2FF';
    ctx.font = '600 34px sans-serif';
    ctx.fillText('NOP AI · 全球分发', 540, 190);
    ctx.fillStyle = '#F8F8FF';
    ctx.font = '700 76px sans-serif';
    ctx.fillText('一款产品', 540, 292);
    ctx.fillText('拍出全球版本', 540, 386);

    ctx.font = '600 40px sans-serif';
    ctx.fillStyle = '#F8F8FF';
    ctx.fillText(`${market.name} · ${opening.angle} · ${composition.name}`, 540, 1220);

    // 开场字幕（自动换行）
    const subtitle = editedHooks[opening.id] ?? opening.hook;
    ctx.font = '500 46px sans-serif';
    ctx.fillStyle = '#F8F8FF';
    const words = subtitle.split('');
    const lines: string[] = [];
    let line = '';
    for (const ch of words) {
      if (ctx.measureText(line + ch).width > 880 && line) {
        lines.push(line);
        line = ch;
      } else {
        line += ch;
      }
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((text, index) => ctx.fillText(text, 540, 1330 + index * 66));

    ctx.fillStyle = '#B7B6CA';
    ctx.font = '30px sans-serif';
    ctx.fillText(DEMO_NOTICE, 540, 1620);
    ctx.fillText('画面为品牌演示素材，非真实生成结果', 540, 1676);
    ctx.font = '32px sans-serif';
    ctx.fillText('丸霹斯（杭州）科技有限公司', 540, 1800);

    canvas.toBlob((blob) => {
      if (!blob) {
        setExportNote('PNG 生成失败，请换浏览器再试。');
        return;
      }
      downloadBlob(blob, `nop-ai-${opening.id}-1080x1920.png`);
      setExportNote('已生成 PNG 海报：1080 × 1920，当前市场与开场版本。');
    }, 'image/png');
  };

  const enterButtonStyle = {
    backgroundImage: 'linear-gradient(100deg, #7C3AED 0%, #6040DF 45%, #815AFF 100%)',
  } as const;

  return (
    <div className="nop-entry fixed inset-0 z-50 h-[100dvh] min-h-[100dvh] overflow-y-auto">
      <VioletRing className="nop-entry-bg-ring" />

      <header className="nop-entry-topbar">
        <div className="nop-entry-brand">
          <img className="nop-entry-logo" src={NOP_LOGO} alt="NOP AI" loading="lazy" />
          <span className="nop-entry-brand-name">NOP AI</span>
        </div>
        <nav className="nop-entry-nav" aria-label="入口导航">
          <button type="button" onClick={() => window.scrollTo({ top: 0 })}>内容矩阵</button>
          <button type="button" onClick={() => storyboardRef.current?.scrollIntoView({ behavior: 'smooth' })}>创作实验室</button>
          <button type="button" onClick={() => compareRef.current?.scrollIntoView({ behavior: 'smooth' })}>品牌案例</button>
        </nav>
        <div className="nop-entry-topbar-actions">
          <button type="button" data-enter-button="true" className="nop-entry-topbar-enter touch-manipulation" onClick={onEnter}>
            OneFlow 工作台
          </button>
          <button type="button" className="nop-entry-contact touch-manipulation" onClick={() => document.querySelector('.nop-entry-footer')?.scrollIntoView({ behavior: 'smooth' })}>
            联系团队
          </button>
        </div>
      </header>

      <main className="nop-entry-main">
        {/* 首屏：一款产品，三种构图 */}
        <section className="nop-entry-hero" aria-label="NOP AI 全球分发">
          <p className="nop-entry-eyebrow">AI CONTENT MATRIX</p>
          <h1 className="nop-entry-title">一款产品，<br /><span>多国内容矩阵</span></h1>
          <p className="nop-entry-lead">
            用 AI 制作本地化短视频，协同运营海外 TikTok 账号，
            让每次发布都为品牌积累内容与受众洞察。
          </p>
          <p className="nop-entry-demo-badge">{DEMO_NOTICE}</p>

          <div
            className="nop-entry-stage"
            role="group"
            aria-label={`构图切换：当前${composition.name}。左右拖动、点击侧卡或用键盘左右键切换`}
            tabIndex={0}
            onPointerDown={handleStagePointerDown}
            onPointerUp={handleStagePointerUp}
            onPointerCancel={() => { dragStartRef.current = null; }}
          >
            {COMPOSITIONS.map((item, index) => {
              const offset = index - compositionIndex;
              const wrapped = offset > 1 ? offset - COMPOSITIONS.length : offset < -1 ? offset + COMPOSITIONS.length : offset;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nop-entry-card${wrapped === 0 ? ' is-center' : wrapped < 0 ? ' is-side is-left' : ' is-side is-right'}`}
                  style={{ transform: `translate(-50%, -50%) translateX(${wrapped * 74}%) scale(${wrapped === 0 ? 1 : 0.82})` }}
                  onClick={() => handleCardClick(index)}
                  aria-pressed={wrapped === 0}
                  aria-label={`${item.name}${wrapped === 0 ? '（当前）' : '，点击切换'}`}
                >
                  <CompositionArt id={item.id} />
                  <span className="nop-entry-card-label">{item.name}</span>
                </button>
              );
            })}
          </div>

          <div className="nop-entry-stage-meta">
            <button type="button" className="nop-entry-step touch-manipulation" onClick={() => stepComposition(-1)} aria-label="上一种构图">←</button>
            <div className="nop-entry-stage-caption">
              <strong>{composition.name}</strong>
              <span>{composition.note} · 左右拖动切换</span>
            </div>
            <button type="button" className="nop-entry-step touch-manipulation" onClick={() => stepComposition(1)} aria-label="下一种构图">→</button>
          </div>
          <div className="nop-entry-dots" aria-hidden="true">
            {COMPOSITIONS.map((item, index) => (
              <span key={item.id} className={index === compositionIndex ? 'is-on' : ''} />
            ))}
          </div>

          <div className="nop-entry-market-switch" role="group" aria-label="首屏市场切换">
            {MARKETS.map((item) => (
              <button key={item.id} type="button" className={item.id === market.id ? 'is-on' : ''}
                onClick={() => selectVersion(item, item.openings[0], false)}>{item.name}</button>
            ))}
            <span>拖动切换镜头</span>
          </div>
          <div className="nop-entry-base">
            <strong>创意演示 / 夜间精华</strong>
            {COMPOSITIONS.map((item, index) => (
              <button key={item.id} type="button" className={index === compositionIndex ? 'is-on' : ''}
                onClick={() => handleCardClick(index)}>
                {item.id === 'product' ? '产品特写' : item.id === 'person' ? '人物出镜' : '质地微距'}
              </button>
            ))}
          </div>
          <div className="nop-entry-hero-actions">
            <button
              type="button"
              onClick={() => storyboardRef.current?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}
              style={enterButtonStyle}
              className="nop-entry-primary planet-badge-btn touch-manipulation"
            >
              体验矩阵创作
            </button>
            <button type="button" className="nop-entry-ghost touch-manipulation" onClick={() => openFilm('promo')}>
              ▶ 宣传片 · 停一秒
            </button>
            <button type="button" className="nop-entry-ghost touch-manipulation" onClick={() => openFilm('moon')}>
              ▶ 月球跳舞
            </button>
            <button type="button" data-enter-button="true" className="nop-entry-ghost touch-manipulation" onClick={onEnter}>
              进入 OneFlow 工作台
            </button>
          </div>
        </section>

        {/* 市场与开场 + 锁分镜 */}
        <section ref={storyboardRef} className="nop-entry-section" aria-label="市场开场与分镜">
          <h2 className="nop-entry-h2">锁分镜，只换首三秒</h2>
          <p className="nop-entry-section-lead">
            3–10 秒用量演示、10–15 秒商品引导锁定不变；每个市场换三种开场，
            首三秒决定这一版给谁看。
          </p>

          <div className="nop-entry-tabs" role="tablist" aria-label="选择市场">
            {MARKETS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={item.id === market.id}
                className={`nop-entry-tab touch-manipulation${item.id === market.id ? ' is-on' : ''}`}
                onClick={() => selectVersion(item, item.openings[0], false)}
              >
                {item.name}
                <small>{item.language}</small>
              </button>
            ))}
          </div>
          <div className="nop-entry-openings" role="group" aria-label="选择开场">
            {market.openings.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={item.id === opening.id}
                className={`nop-entry-opening touch-manipulation${item.id === opening.id ? ' is-on' : ''}`}
                onClick={() => selectVersion(market, item, false)}
              >
                <strong>{item.angle}</strong>
                <span>{editedHooks[item.id] ?? item.hook}</span>
                <small>{item.gloss}</small>
              </button>
            ))}
          </div>

          <div className="nop-entry-board">
            <div className="nop-entry-preview">
              <CompositionArt id={composition.id} />
              <div className="nop-entry-preview-subtitle">{currentShot.subtitle}</div>
              <div className="nop-entry-preview-time">{playhead.toFixed(1)}s / 15.0s</div>
            </div>

            <div className="nop-entry-shots">
              {shots.map((shot, index) => (
                <button
                  key={shot.title}
                  type="button"
                  className={`nop-entry-shot touch-manipulation${index === currentShotIndex ? ' is-current' : ''}`}
                  onClick={() => { setPlayhead(shot.start); }}
                  aria-label={`跳到 ${shot.start} 秒：${shot.title}`}
                >
                  <span className="nop-entry-shot-time">{shot.start}–{shot.end}s</span>
                  <span className="nop-entry-shot-body">
                    <strong>
                      {shot.title}
                      {shot.locked
                        ? <em className="nop-entry-lock">锁定</em>
                        : <em className="nop-entry-swap">只换这一镜</em>}
                    </strong>
                    <span>{shot.visual}</span>
                    <small>{shot.subtitle}</small>
                  </span>
                </button>
              ))}

              <div className="nop-entry-player">
                <button
                  type="button"
                  className="nop-entry-play touch-manipulation"
                  onClick={() => {
                    if (!playing && playhead >= 15) setPlayhead(0);
                    setPlaying((value) => !value);
                  }}
                  aria-label={playing ? '暂停预设播放' : '播放预设分镜'}
                >
                  {playing ? '❚❚' : '▶'}
                </button>
                <input
                  type="range"
                  min={0}
                  max={15}
                  step={0.1}
                  value={playhead}
                  onChange={(event) => setPlayhead(Number(event.target.value))}
                  aria-label="拖动进度，同步当前分镜与字幕"
                />
                <span>{playhead.toFixed(1)}s</span>
              </div>
              <p className="nop-entry-sync-note">
                当前：{currentShot.title}（{currentShot.start}–{currentShot.end}s）· 字幕「{currentShot.subtitle}」
              </p>

              <label className="nop-entry-edit">
                <span>开场字幕（只改本版本：{market.name} · {opening.angle}）</span>
                <textarea
                  value={editedHooks[opening.id] ?? opening.hook}
                  rows={2}
                  onChange={(event) => setEditedHooks((prev) => ({ ...prev, [opening.id]: event.target.value }))}
                />
              </label>
              <div className="nop-entry-edit-actions">
                <button
                  type="button"
                  className="nop-entry-ghost touch-manipulation"
                  disabled={editedHooks[opening.id] === undefined}
                  onClick={() => setEditedHooks((prev) => {
                    const next = { ...prev };
                    delete next[opening.id];
                    return next;
                  })}
                >
                  还原本版字幕
                </button>
                <span>改动只影响这一版，其他 8 版不变；锁定分镜不可编辑。</span>
              </div>
            </div>
          </div>
        </section>

        {/* 九版对比 */}
        <section ref={compareRef} className="nop-entry-section" aria-label="九版对比">
          <h2 className="nop-entry-h2">九版对比，点选回对应版本</h2>
          <p className="nop-entry-section-lead">
            美国、日本、西班牙各三种开场。点任意一版，回到上面的分镜看这一版。
          </p>
          <div className="nop-entry-grid">
            {MARKETS.flatMap((item) => item.openings.map((itemOpening) => {
              const selected = item.id === market.id && itemOpening.id === opening.id;
              return (
                <button
                  key={itemOpening.id}
                  type="button"
                  aria-pressed={selected}
                  className={`nop-entry-version touch-manipulation${selected ? ' is-on' : ''}`}
                  onClick={() => selectVersion(item, itemOpening, true)}
                >
                  <span className="nop-entry-version-market">{item.name} · {itemOpening.angle}</span>
                  <strong>{editedHooks[itemOpening.id] ?? itemOpening.hook}</strong>
                  <small>{itemOpening.gloss}</small>
                  {selected ? <em>当前版本</em> : null}
                </button>
              );
            }))}
          </div>
        </section>

        {/* 导出 */}
        <section className="nop-entry-section" aria-label="导出演示资产">
          <h2 className="nop-entry-h2">导出这套资产</h2>
          <p className="nop-entry-section-lead">
            CSV 含 9 版 × 3 镜 = 27 镜分镜表；PNG 为当前版本的 1080 × 1920 海报。
            导出的是静态预设内容，不是生成或投放结果。
          </p>
          <div className="nop-entry-export-actions">
            <button type="button" className="nop-entry-primary nop-entry-export-btn touch-manipulation" onClick={exportCsv}>
              导出 CSV（27 镜）
            </button>
            <button type="button" className="nop-entry-ghost touch-manipulation" onClick={exportPng}>
              导出 PNG（1080×1920）
            </button>
          </div>
          {exportNote ? <p className="nop-entry-export-note" role="status">{exportNote}</p> : null}
        </section>

        <footer className="nop-entry-footer">
          <img className="nop-entry-globe" src={GLOBE_IMG} alt="" loading="lazy" />
          <p className="nop-entry-footer-brand">NOP AI · 全球分发 · 品牌内容资产</p>
          <p>
            画面为品牌演示素材，静态预设演示，未接通生成/投放/获客/预约。
            案例数据与联系方式未核对，暂不展示。
          </p>
          <div className="mb-[calc(112px+env(safe-area-inset-bottom,0px))]">
            <button
              type="button"
              data-enter-button="true"
              onClick={onEnter}
              style={enterButtonStyle}
              className="nop-entry-primary planet-badge-btn touch-manipulation"
              aria-label="进入 OneFlow 工作台"
            >
              进入 OneFlow 工作台
            </button>
          </div>
          <p className="nop-entry-company">丸霹斯（杭州）科技有限公司</p>
        </footer>
      </main>
      <FilmDialog film={film} />
    </div>
  );
}

/**
 * V18.7 导演台回路: 进入状态被 session 记住后入口页不再出现,
 * 用户在工作台里找不到宣传片/月球跳舞。工作台常驻浮动入口:
 * 双片弹窗 (停一秒/月球跳舞可切换) + 返回官网回到入口页。
 * 记住状态保留, 但必须有回路。
 */
export function BrandFilmDock({ onReturn }: { onReturn: () => void }) {
  const film = useFilm();
  const openFilm = film.openFilm;
  return (
    <>
      <div className="nop-film-dock" role="group" aria-label="宣传片与官网入口">
        <button type="button" className="nop-film-dock-main touch-manipulation" onClick={() => openFilm('promo')}>
          ▶ 宣传片 / 月球跳舞
        </button>
        <button type="button" className="nop-film-dock-return touch-manipulation" onClick={onReturn}>
          返回官网
        </button>
      </div>
      <FilmDialog film={film} />
    </>
  );
}

/**
 * V18.8 月球跳舞开屏 (用户流程 2026-12-15): 打开官网先一起跳舞,
 * 点「进入主页」到 NOP AI 入口页, 主页再进工作台。
 * 海报先行防黑屏, 视频静音自动播, 点画面出声; 加载失败按钮照常可进。
 */
export function MoonDanceSplash({ onEnterHome }: { onEnterHome: () => void }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [lang, setLang] = useState<'zh' | 'en'>(() => {
    try {
      const q = new URLSearchParams(window.location.search).get('lang');
      return (q || window.localStorage.getItem('nop-lang')) === 'en' ? 'en' : 'zh';
    } catch { return 'zh'; }
  });
  const toggleLang = () => {
    const next = lang === 'en' ? 'zh' : 'en';
    setLang(next);
    try { window.localStorage.setItem('nop-lang', next); } catch { /* ignore */ }
  };
  const [soundOn, setSoundOn] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  // V18.10 iOS: React muted 不落 DOM 致自动播被拦黑屏, ref 强制静音首播。
  const soundOnRef = useRef(false);
  const attachSplashVideo = useCallback((node: HTMLVideoElement | null) => {
    videoRef.current = node;
    if (!node) return;
    node.muted = !soundOnRef.current;
    node.defaultMuted = true;
    void node.play().catch(() => undefined);
  }, []);
  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    const next = video.muted;
    video.muted = !next;
    soundOnRef.current = next;
    setSoundOn(next);
    void video.play().catch(() => undefined);
  };
  return (
    <div className="nop-moon-splash" role="dialog" aria-label="月球跳舞开屏">
      <img className="nop-moon-splash-video nop-moon-splash-poster" src="/assets/hero-poster.jpg" alt="月球跳舞" />
      {!videoFailed ? (
        <video
          ref={attachSplashVideo}
          className={`nop-moon-splash-video${videoPlaying ? ' is-playing' : ''}`}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/assets/hero-poster.jpg"
          src="/assets/temp.mp4"
          onClick={toggleSound}
          onPlaying={() => setVideoPlaying(true)}
          onError={() => setVideoFailed(true)}
        />
      ) : null}
      <div className="nop-moon-splash-shade" aria-hidden="true" />
      <button type="button" className="touch-manipulation" onClick={toggleLang} aria-label="Switch language / 切换语言"
        style={{ position: 'absolute', top: 'calc(16px + env(safe-area-inset-top,0px))', right: 16, zIndex: 2, minHeight: 44, minWidth: 56, padding: '8px 16px', border: '1px solid rgba(180,162,255,.6)', borderRadius: 999, background: 'rgba(5,5,11,.55)', color: '#F8F8FF', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
        {lang === 'en' ? '中文' : 'EN'}
      </button>
      <div className="nop-moon-splash-copy">
        <p className="nop-moon-splash-eyebrow">NOP AI · ONEFLOW</p>
        <h1>{lang === 'en' ? 'Dance Together' : '一起跳舞'}</h1>
        <p className="nop-moon-splash-sub">{lang === 'en' ? 'Dance on the moon. Turn ideas into film.' : '在月球上起舞，把灵感变成电影。'}</p>
        <button type="button" className="nop-moon-splash-enter touch-manipulation" onClick={onEnterHome}>
          {lang === 'en' ? 'Enter Home →' : '进入主页 →'}
        </button>
        <button type="button" className="nop-moon-splash-sound touch-manipulation" onClick={toggleSound}>
          {soundOn ? (lang === 'en' ? '🔊 Sound on — tap to mute' : '🔊 声音已开，点画面可静音') : (lang === 'en' ? 'Tap for sound' : '点画面出声')}
        </button>
      </div>
    </div>
  );
}
