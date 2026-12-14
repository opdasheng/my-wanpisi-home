import {
  useRef,
  useState,
  useEffect,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Volume2, VolumeX } from '../../../components/studio/techIconShim.tsx';

import { FlowlineLockup } from '../../../components/studio/FlowlineBrand.tsx';
import {
  ENTER_BUTTON_HEIGHT_PX,
  ENTER_BUTTON_MIN_WIDTH_PX,
} from '../utils/splashLayout.ts';

type StartupSplashProps = {
  onEnter: () => void;
};

const clampPercent = (value: number) => Math.max(0, Math.min(100, value));
const STARTUP_TITLE = 'OneFlow';
const TYPEWRITER_START_DELAY_MS = 120;
const TYPEWRITER_INTERVAL_MS = 70;
const TITLE_COMPANION_REVEAL_DELAY_MS = 150;
const ENTER_BUTTON_REVEAL_DELAY_MS = 500;
const EXIT_ANIMATION_MS = 950;

export function StartupSplash({ onEnter }: StartupSplashProps) {
  const [isVideoReady, setIsVideoReady] = useState(false);
  // The video mounts on every screen size now, phones included. The poster
  // <img> underneath is always visible, and the video layer starts at
  // opacity-0: it only fades in after playback has provably advanced
  // (currentTime > 0.25s, readyState >= 3, and a presented frame via
  // requestVideoFrameCallback when available). In iOS in-app browsers this
  // full-screen video previously composited as pure black and covered the
  // poster; with the strict gate, a black/stalled/errored video simply
  // stays transparent and the poster keeps showing — never a black hero.
  const [isMuted, setIsMuted] = useState(true);
  const [titleCharCount, setTitleCharCount] = useState(0);
  const [showTitleCompanions, setShowTitleCompanions] = useState(false);
  const [showEnterButton, setShowEnterButton] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [exitShrink, setExitShrink] = useState(false);
  const [pointerGlow, setPointerGlow] = useState({ x: 50, y: 50, active: false });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const interactionRef = useRef<HTMLDivElement | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Browsers forbid autoplay with sound, so the hero starts muted. The
  // first tap anywhere on the splash auto-unmutes (a user gesture, so iOS
  // honours it) — but only once, and never again after the user has
  // toggled sound manually: if they mute via the button, later taps on
  // the page must not turn sound back on behind their back.
  const hasAutoUnmutedRef = useRef(false);
  const hasManualSoundToggleRef = useRef(false);

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const bounds = interactionRef.current?.getBoundingClientRect();
    if (!bounds) {
      return;
    }

    setPointerGlow({
      x: clampPercent(((event.clientX - bounds.left) / bounds.width) * 100),
      y: clampPercent(((event.clientY - bounds.top) / bounds.height) * 100),
      active: true,
    });
  };

  const handlePointerLeave = () => {
    setPointerGlow((prev) => ({
      ...prev,
      x: 50,
      y: 50,
      active: false,
    }));
  };

  const pointerX = pointerGlow.x;
  const pointerY = pointerGlow.y;

  const ambientGlowStyle: CSSProperties = {
    backgroundImage:
      'linear-gradient(180deg, rgba(15, 31, 46, 0.35) 0%, rgba(15, 31, 46, 0) 28%, rgba(15, 31, 46, 0) 55%, rgba(15, 31, 46, 0.66) 100%)',
  };

  const buttonStyle: CSSProperties = {
    height: ENTER_BUTTON_HEIGHT_PX,
    minHeight: ENTER_BUTTON_HEIGHT_PX,
    minWidth: ENTER_BUTTON_MIN_WIDTH_PX,
    backgroundImage: 'linear-gradient(100deg, #7C3AED 0%, #E11D8F 52%, #FF6A00 100%)',
    boxShadow: '0 12px 36px rgba(225, 29, 143, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.45) inset',
    transform: `translate3d(${(pointerX - 50) * 0.02}px, ${(pointerY - 50) * 0.02}px, 0)`,
  };
  const titleText = STARTUP_TITLE.slice(0, titleCharCount);
  const hasFinishedTitle = titleCharCount >= STARTUP_TITLE.length;
  // No clip-path at rest: a permanent clip-path on this fixed container makes
  // iOS in-app browsers (WKWebView) fail to composite the poster/video layers
  // underneath, leaving a pure-black hero. Apply the circle clip only for the
  // exit animation, in two phases so the transition still runs.
  const splashStyle: CSSProperties = isExiting
    ? {
        clipPath: exitShrink ? 'circle(0% at 50% 50%)' : 'circle(150vmax at 50% 50%)',
        WebkitClipPath: exitShrink ? 'circle(0% at 50% 50%)' : 'circle(150vmax at 50% 50%)',
        transition: `clip-path ${EXIT_ANIMATION_MS}ms cubic-bezier(0.76, 0, 0.24, 1), -webkit-clip-path ${EXIT_ANIMATION_MS}ms cubic-bezier(0.76, 0, 0.24, 1)`,
      }
    : {};

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    for (let index = 1; index <= STARTUP_TITLE.length; index += 1) {
      timers.push(setTimeout(() => {
        setTitleCharCount(index);
      }, TYPEWRITER_START_DELAY_MS + index * TYPEWRITER_INTERVAL_MS));
    }

    const typewriterCompleteMs = TYPEWRITER_START_DELAY_MS + STARTUP_TITLE.length * TYPEWRITER_INTERVAL_MS;
    timers.push(setTimeout(() => {
      setShowTitleCompanions(true);
    }, typewriterCompleteMs + TITLE_COMPANION_REVEAL_DELAY_MS));
    timers.push(setTimeout(() => {
      setShowEnterButton(true);
    }, typewriterCompleteMs + ENTER_BUTTON_REVEAL_DELAY_MS));

    return () => {
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  useEffect(() => {
    return () => {
      if (exitTimerRef.current) {
        clearTimeout(exitTimerRef.current);
      }
      // Never leave sound playing after the splash unmounts.
      const video = videoRef.current;
      if (video) {
        video.muted = true;
        video.volume = 0;
        video.pause();
      }
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    video.muted = isMuted;
    video.volume = isMuted ? 0 : 1;
  }, [isMuted]);

  // Strict fade-in gate + autoplay nudge. requestVideoFrameCallback (where
  // supported) confirms a frame was actually presented; the timeupdate
  // handler below is the fallback gate. Either way the video stays
  // transparent until currentTime has advanced past 0.25s with enough data
  // buffered (readyState >= 3), so a black first frame can never cover the
  // poster. If autoplay is refused or the video errors/stalls, nothing
  // fades in and the poster remains the hero.
  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }

    video.muted = true;
    void video.play()?.catch(() => {
      // Autoplay refused: keep the poster, no black layer.
    });

    type VideoFrameCallback = (
      now: number,
      metadata: { mediaTime: number },
    ) => void;
    const rvfcVideo = video as HTMLVideoElement & {
      requestVideoFrameCallback?: (callback: VideoFrameCallback) => number;
      cancelVideoFrameCallback?: (handle: number) => void;
    };
    if (typeof rvfcVideo.requestVideoFrameCallback !== 'function') {
      return;
    }

    let handle = 0;
    let cancelled = false;
    const onFrame: VideoFrameCallback = (_now, metadata) => {
      if (cancelled) {
        return;
      }
      if (metadata.mediaTime > 0.25 && video.readyState >= 3) {
        setIsVideoReady(true);
        return;
      }
      handle = rvfcVideo.requestVideoFrameCallback?.(onFrame) ?? 0;
    };
    handle = rvfcVideo.requestVideoFrameCallback(onFrame);

    return () => {
      cancelled = true;
      rvfcVideo.cancelVideoFrameCallback?.(handle);
    };
  }, []);

  const handleToggleMuted = async () => {
    if (isExiting) {
      return;
    }
    // Any manual toggle wins over auto-unmute for the rest of the splash.
    hasManualSoundToggleRef.current = true;

    const nextMuted = !isMuted;
    // Set the element's muted state synchronously inside the tap handler:
    // iOS only honours unmuting from a direct user gesture, and React's
    // muted prop does not reliably sync to the element property.
    const video = videoRef.current;
    if (video) {
      video.muted = nextMuted;
      video.volume = nextMuted ? 0 : 1;
    }
    setIsMuted(nextMuted);

    if (!nextMuted && video) {
      try {
        await video.play();
      } catch {
        video.muted = true;
        video.volume = 0;
        setIsMuted(true);
      }
    }
  };

  // First tap anywhere on the splash turns sound on. Runs on pointerdown
  // (bubbling to the root; the decorative layers are pointer-events-none,
  // so taps land on the root/poster and bubble here). Exceptions:
  // - Taps on the sound button itself are left to the button's own toggle
  //   (pointerdown fires before click; handling both would double-toggle
  //   back to muted). The button marks the interaction manual.
  // - Taps on 开始创作 skip auto-unmute so there is no sound blip before
  //   the exit animation mutes everything.
  // Failure (play() refused, video not ready) reverts to muted and clears
  // the auto flag so the next tap can try again — never fake "sound on".
  const handleSplashPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      isExiting ||
      !isMuted ||
      hasAutoUnmutedRef.current ||
      hasManualSoundToggleRef.current
    ) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target?.closest('[data-sound-toggle], [data-enter-button]')) {
      return;
    }
    const video = videoRef.current;
    if (!video) {
      return;
    }

    hasAutoUnmutedRef.current = true;
    // Synchronous inside the gesture, same as the button: iOS only
    // honours unmuting from a direct user interaction.
    video.muted = false;
    video.volume = 1;
    setIsMuted(false);
    void video.play()?.catch(() => {
      video.muted = true;
      video.volume = 0;
      setIsMuted(true);
      hasAutoUnmutedRef.current = false;
    });
  };

  const handleEnterClick = () => {
    if (!showEnterButton || isExiting) {
      return;
    }

    setIsExiting(true);
    setIsMuted(true);
    // Mute synchronously too, so no sound leaks into/after the exit
    // animation even if the tap that entered also unmuted.
    const video = videoRef.current;
    if (video) {
      video.muted = true;
      video.volume = 0;
    }
    // Phase 2 of the exit clip: shrink on the next frame so the transition runs.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setExitShrink(true));
    });
    exitTimerRef.current = setTimeout(() => {
      onEnter();
    }, EXIT_ANIMATION_MS);
  };

  return (
    <div
      className="fixed inset-0 z-50 h-[100dvh] min-h-[100dvh] overflow-hidden bg-[#0F1F2E] text-[#EDF3F7]"
      style={splashStyle}
      onPointerDown={handleSplashPointerDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Poster: plain <img>, visible by default, no animation/blend/mask.
          Explicit z-order: poster z-0, video z-[1], shade z-[2],
          top bar and text z-10. Nothing opaque sits above the poster
          except the shade gradient, which is transparent through the
          middle where the dancer is. The 86KB poster is preloaded in
          index.html, so this paints first. */}
      <img
        src="/assets/hero-poster.jpg"
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        className="absolute inset-0 z-0 h-full w-full object-cover"
      />
      <video
        ref={videoRef}
        className={`pointer-events-none absolute inset-0 z-[1] h-full w-full bg-transparent object-cover transition-opacity duration-700 ${isVideoReady ? 'opacity-100' : 'opacity-0'}`}
        src="/assets/temp.mp4"
        autoPlay
        loop
        muted={isMuted}
        playsInline
        preload="auto"
        onTimeUpdate={(event) => {
          // Fallback gate (no requestVideoFrameCallback): fade in only
          // once playback time has actually advanced past the first
          // frames with data buffered, so a black frame never covers
          // the poster.
          const video = event.currentTarget;
          if (video.currentTime > 0.25 && video.readyState >= 3) {
            setIsVideoReady(true);
          }
        }}
        onError={() => setIsVideoReady(false)}
        onStalled={() => {
          // Keep whatever is showing: if it never advanced, the poster
          // stays; timeupdate/rVFC can still fade it in after recovery.
          if (!isVideoReady) {
            setIsVideoReady(false);
          }
        }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 z-[2]" style={ambientGlowStyle} />

      {/* Top bar sits above the full-screen text layer (z-20 > z-10):
          the text container below spans the whole viewport and comes
          later in the DOM, so at equal z-index it covered this bar and
          swallowed taps on the sound button. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-16 items-center justify-between border-b border-[#A3BED0]/15 px-6 sm:px-10">
        <div className="text-[#EDF3F7]">
          <FlowlineLockup size={42} />
        </div>
        <button
          type="button"
          data-sound-toggle="true"
          onClick={() => void handleToggleMuted()}
          disabled={isExiting}
          className="pointer-events-auto relative inline-flex h-10 min-h-[40px] items-center gap-2 rounded-full border border-[#3A617E]/60 bg-[rgba(15,31,46,0.72)] px-4 text-[13px] font-medium text-[#EDF3F7] transition duration-200 ease-out hover:bg-[rgba(58,97,126,0.45)] hover:text-[#EDF3F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB454]/70 active:bg-[rgba(58,97,126,0.55)]"
          aria-pressed={!isMuted}
          aria-label={isMuted ? '开启视频声音' : '关闭视频声音'}
        >
          {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          <span>{isMuted ? '声音关闭' : '声音开启'}</span>
        </button>
      </div>

      {/* Decorative text layer: pointer-events-none so it never covers
          the top bar / sound button; the enter button re-enables events
          on itself below. */}
      <div className="pointer-events-none relative z-10 flex min-h-[100dvh] justify-center px-6 sm:px-10">
        <div
          ref={interactionRef}
          className="flex min-h-[100dvh] w-full max-w-4xl flex-col"
        >
          <div className="mt-[12dvh] text-center sm:mt-[13dvh] lg:mt-[11dvh]">
            <div className={`text-[0.72rem] font-medium uppercase tracking-[0.32em] text-[#A3BED0] transition-all duration-700 sm:text-[0.82rem] ${showTitleCompanions ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}>
              <span aria-hidden="true" className="mr-3 inline-block h-1.5 w-1.5 rounded-full bg-[#FFB454] align-middle" />
              Dance with your imagination
            </div>
            <h1
              className="mt-4 min-h-[1.05em] scale-x-[0.78] whitespace-nowrap text-[clamp(3rem,9vw,8.25rem)] font-semibold leading-none tracking-[0.06em] text-[#EDF3F7] sm:scale-x-100 sm:tracking-[0.12em]"
              aria-label={STARTUP_TITLE}
            >
              <span aria-hidden="true">{titleText}</span>
              <span
                aria-hidden="true"
                className={`ml-2 inline-block h-[0.76em] w-[0.045em] translate-y-[0.08em] bg-[#FFB454] transition-opacity duration-300 ${hasFinishedTitle ? 'opacity-0' : 'opacity-100 animate-pulse'}`}
              />
            </h1>
            <div className={`mt-6 transition-all duration-700 ${showTitleCompanions ? 'translate-y-0 opacity-100' : 'translate-y-2 opacity-0'}`}>
              <div className="text-xl font-semibold tracking-[-0.01em] sm:text-2xl">
                <span className="text-[#EDF3F7]">从一个想法，</span>
                <span className="text-[#A3BED0]">跳到一支成片</span>
              </div>
              <div className="mt-3 text-sm font-normal tracking-[0.08em] text-[#A3BED0]">
                集成 Seedance 2.0 的 AI 导演工作台
              </div>
            </div>
          </div>

          <div className={`mb-[calc(112px+env(safe-area-inset-bottom,0px))] mt-auto flex justify-center sm:mb-[max(12dvh,112px)] transition-all duration-700 ease-out ${showEnterButton ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-6 opacity-0'}`}>
            <button
              type="button"
              data-enter-button="true"
              onClick={handleEnterClick}
              disabled={!showEnterButton || isExiting}
              style={buttonStyle}
              className={`group planet-badge-btn relative z-30 inline-flex cursor-pointer touch-manipulation select-none appearance-none items-center justify-center overflow-hidden rounded-full px-10 text-base font-semibold active:scale-[0.98] text-white transition duration-200 ease-out hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D8F]/80 ${showEnterButton && !isExiting ? 'pointer-events-auto' : 'pointer-events-none'}`}
              aria-label="进入 OneFlow"
            >
              <span aria-hidden="true" className="planet-badge-orb" /><span className="relative block tracking-[0.18em]">开始创作</span><span aria-hidden="true" className="planet-badge-ring" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
