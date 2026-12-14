import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowLeft,
  Camera,
  Check,
  Clapperboard,
  Copy,
  Download,
  FileDown,
  ListChecks,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Trash2,
  Video,
} from '../../../components/studio/techIconShim.tsx';

import { StudioPage, StudioPanel, cx } from '../../../components/studio/StudioPrimitives.tsx';
import {
  CAMERA_MOVES,
  CAMERA_MOVE_LABELS,
  PREVIS_CHECKLIST,
  PREVIS_TEMPLATES,
  VIDEO_MODEL_REGISTRY,
  actorPositionAt,
  assessPrevisWorth,
  assignActorColors,
  buildSegmentPrompt,
  buildShotPacketExport,
  buildShotPacketMarkdown,
  cameraPoseAt,
  createBlankPacket,
  createPrevisId,
  estimateCost,
  packetDurationSec,
  parseShotPacket,
  sortedBeats,
  splitSegments,
  validatePacket,
  type CameraMove,
  type ShotPacket,
} from '../utils/shotPacket.ts';

const STORAGE_KEY = 'oneflow-shot-previs-v1';

type PersistedState = {
  packet: ShotPacket;
  modelId: string;
  resolution: string;
  maxOverrides: Record<string, number>;
  checklist: boolean[];
};

function loadState(): PersistedState {
  const fallback: PersistedState = {
    packet: PREVIS_TEMPLATES[0].build(),
    modelId: 'happywan',
    resolution: '720P',
    maxOverrides: {},
    checklist: PREVIS_CHECKLIST.map(() => false),
  };
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw) as Partial<PersistedState>;
    return {
      packet: parseShotPacket(data.packet),
      modelId: VIDEO_MODEL_REGISTRY.some((item) => item.id === data.modelId)
        ? String(data.modelId)
        : 'happywan',
      resolution: data.resolution === '1080P' ? '1080P' : '720P',
      maxOverrides:
        data.maxOverrides && typeof data.maxOverrides === 'object' ? data.maxOverrides : {},
      checklist: PREVIS_CHECKLIST.map((_, index) => Boolean(data.checklist?.[index])),
    };
  } catch {
    return fallback;
  }
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(textarea);
    return ok;
  }
}

function downloadBlob(filename: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

const inputClass =
  'w-full rounded-lg border border-[var(--studio-border)] bg-[var(--studio-field)] px-2.5 py-1.5 text-sm text-[var(--studio-text)] outline-none focus:border-[var(--studio-signal,#FFB454)]';
const pillButtonClass =
  'inline-flex items-center gap-1.5 rounded-full border border-[var(--studio-border)] px-3 py-1.5 text-xs font-medium text-[var(--studio-text)] transition hover:border-[var(--studio-border-strong)] disabled:opacity-50';
const signalButtonClass =
  'inline-flex items-center gap-1.5 rounded-full bg-[var(--studio-signal,#FFB454)] px-3.5 py-1.5 text-xs font-semibold text-[var(--studio-signal-ink,#0F1F2E)] transition hover:brightness-110 disabled:opacity-50';

function makeLabelSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = 'rgba(15,31,46,0.82)';
    ctx.beginPath();
    ctx.roundRect(28, 8, 200, 48, 24);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(58, 32, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#EDF3F7';
    ctx.font = '600 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 6), 140, 34);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.5, 0.375, 1);
  return sprite;
}

type ShotPrevisWorkspaceProps = {
  onBack?: () => void;
};

export default function ShotPrevisWorkspace({ onBack }: ShotPrevisWorkspaceProps) {
  const [initial] = useState(loadState);
  const [packet, setPacket] = useState<ShotPacket>(initial.packet);
  const [modelId, setModelId] = useState(initial.modelId);
  const [resolution, setResolution] = useState(initial.resolution);
  const [maxOverrides, setMaxOverrides] = useState<Record<string, number>>(initial.maxOverrides);
  const [checklist, setChecklist] = useState<boolean[]>(initial.checklist);
  const [playing, setPlaying] = useState(false);
  const [timeSec, setTimeSec] = useState(0);
  const [viewMode, setViewMode] = useState<'camera' | 'top'>('camera');
  const [copiedKey, setCopiedKey] = useState('');
  const [recordState, setRecordState] = useState<'idle' | 'recording' | 'unsupported' | 'error'>(
    'idle',
  );
  const [recordMessage, setRecordMessage] = useState('');

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const packetRef = useRef(packet);
  const timeRef = useRef(0);
  const playingRef = useRef(false);
  const viewModeRef = useRef<'camera' | 'top'>('camera');
  packetRef.current = packet;
  playingRef.current = playing;
  viewModeRef.current = viewMode;

  const duration = packetDurationSec(packet);
  const assessment = useMemo(() => assessPrevisWorth(packet), [packet]);
  const warnings = useMemo(() => validatePacket(packet), [packet]);
  const baseModel =
    VIDEO_MODEL_REGISTRY.find((item) => item.id === modelId) ?? VIDEO_MODEL_REGISTRY[0];
  const model = useMemo(
    () => ({
      ...baseModel,
      maxSegmentSec: Math.max(1, maxOverrides[baseModel.id] ?? baseModel.maxSegmentSec),
    }),
    [baseModel, maxOverrides],
  );
  const segments = useMemo(
    () => splitSegments(packet, model.maxSegmentSec),
    [packet, model.maxSegmentSec],
  );
  const cost = useMemo(
    () => estimateCost(segments, model, resolution),
    [segments, model, resolution],
  );
  const beats = sortedBeats(packet);
  const activeBeat =
    beats.find((item) => timeSec >= item.startSec && timeSec < item.endSec) ?? beats[beats.length - 1];

  useEffect(() => {
    try {
      const state: PersistedState = { packet, modelId, resolution, maxOverrides, checklist };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 本地保存失败不阻断使用
    }
  }, [packet, modelId, resolution, maxOverrides, checklist]);

  // Three.js 白模舞台：方块角色 + 道具 + 按节拍运镜平滑跟随
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    rendererRef.current = renderer;
    mount.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#122839');
    scene.fog = new THREE.Fog('#122839', 16, 34);
    const camera = new THREE.PerspectiveCamera(46, 16 / 9, 0.1, 100);
    camera.position.set(0, 3.2, 9.5);

    scene.add(new THREE.HemisphereLight(0xdcecf5, 0x1b3448, 1.15));
    const sun = new THREE.DirectionalLight(0xffe3b3, 1.6);
    sun.position.set(6, 10, 4);
    scene.add(sun);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(30, 30),
      new THREE.MeshStandardMaterial({ color: '#173144', roughness: 0.95 }),
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    const grid = new THREE.GridHelper(20, 20, 0x3a617e, 0x24455e);
    grid.position.y = 0.01;
    scene.add(grid);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);
    let actorMeshes = new Map<string, THREE.Group>();
    let stageSignature = '';

    const rebuildStage = (current: ShotPacket) => {
      const signature = JSON.stringify([
        current.actors.map((item) => [item.id, item.name, item.color]),
        current.scenes.map((item) => item.props),
      ]);
      if (signature === stageSignature) return;
      stageSignature = signature;
      while (stageGroup.children.length > 0) {
        const child = stageGroup.children[0];
        stageGroup.remove(child);
        child.traverse((node) => {
          if (node instanceof THREE.Mesh || node instanceof THREE.Sprite) {
            node.geometry?.dispose?.();
            const material = node.material as THREE.Material & { map?: THREE.Texture };
            material.map?.dispose?.();
            material.dispose?.();
          }
        });
      }
      actorMeshes = new Map();
      for (const sceneItem of current.scenes) {
        for (const prop of sceneItem.props) {
          const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(prop.width, prop.height, prop.depth),
            new THREE.MeshStandardMaterial({ color: prop.color, roughness: 0.85 }),
          );
          mesh.position.set(prop.x, prop.height / 2, prop.z);
          stageGroup.add(mesh);
          const label = makeLabelSprite(prop.label, '#A3BED0');
          label.position.set(prop.x, prop.height + 0.35, prop.z);
          label.scale.set(1.15, 0.29, 1);
          stageGroup.add(label);
        }
      }
      for (const actorItem of current.actors) {
        const group = new THREE.Group();
        const body = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 1.28, 0.36),
          new THREE.MeshStandardMaterial({ color: actorItem.color, roughness: 0.6 }),
        );
        body.position.y = 0.86;
        group.add(body);
        const head = new THREE.Mesh(
          new THREE.BoxGeometry(0.34, 0.34, 0.34),
          new THREE.MeshStandardMaterial({ color: actorItem.color, roughness: 0.45 }),
        );
        head.position.y = 1.72;
        group.add(head);
        const label = makeLabelSprite(actorItem.name, actorItem.color);
        label.position.y = 2.25;
        group.add(label);
        stageGroup.add(group);
        actorMeshes.set(actorItem.id, group);
      }
    };

    const resize = () => {
      const width = mount.clientWidth || 960;
      const height = mount.clientHeight || 540;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const lookTarget = new THREE.Vector3(0, 1.25, 0);
    let raf = 0;
    let lastStamp = performance.now();
    let lastUiSync = 0;
    const tick = (stamp: number) => {
      raf = requestAnimationFrame(tick);
      const delta = Math.min(0.1, (stamp - lastStamp) / 1000);
      lastStamp = stamp;
      const current = packetRef.current;
      const total = Math.max(0.1, packetDurationSec(current));
      if (playingRef.current) {
        timeRef.current += delta;
        if (timeRef.current >= total) {
          timeRef.current = total;
          playingRef.current = false;
          setPlaying(false);
        }
      }
      const t = Math.min(timeRef.current, total);
      rebuildStage(current);
      for (const actorItem of current.actors) {
        const mesh = actorMeshes.get(actorItem.id);
        if (!mesh) continue;
        const pos = actorPositionAt(current, actorItem.id, t);
        mesh.position.set(pos.x, 0, pos.z);
      }
      if (viewModeRef.current === 'top') {
        camera.position.lerp(new THREE.Vector3(0, 15, 0.6), 0.12);
        lookTarget.lerp(new THREE.Vector3(0, 0, 0.4), 0.12);
      } else {
        const pose = cameraPoseAt(current, t);
        camera.position.lerp(
          new THREE.Vector3(pose.position.x, pose.position.y, pose.position.z),
          0.08,
        );
        lookTarget.lerp(new THREE.Vector3(pose.lookAt.x, pose.lookAt.y, pose.lookAt.z), 0.1);
      }
      camera.lookAt(lookTarget);
      renderer.render(scene, camera);
      if (stamp - lastUiSync > 100) {
        lastUiSync = stamp;
        setTimeSec(t);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
      if (renderer.domElement.parentElement === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  const seek = (value: number) => {
    timeRef.current = value;
    setTimeSec(value);
  };

  const togglePlay = () => {
    if (!playing && timeRef.current >= duration - 0.05) {
      seek(0);
    }
    setPlaying((value) => !value);
  };

  const loadPacket = (next: ShotPacket) => {
    setPacket(next);
    setPlaying(false);
    seek(0);
  };

  const updateBeat = (beatId: string, patch: Partial<ShotPacket['beats'][number]>) => {
    setPacket((current) => ({
      ...current,
      beats: current.beats.map((item) => (item.id === beatId ? { ...item, ...patch } : item)),
    }));
  };

  const addBeat = () => {
    const last = beats[beats.length - 1];
    const start = last ? last.endSec : 0;
    setPacket((current) => ({
      ...current,
      beats: [
        ...current.beats,
        {
          id: createPrevisId('beat'),
          startSec: start,
          endSec: start + 5,
          actorId: current.actors[0]?.id ?? '',
          sceneId: current.scenes[0]?.id ?? '',
          action: '（写这个节拍的动作）',
          dialogue: '',
          emotion: '',
          cameraMove: 'follow' as CameraMove,
          from: last ? { ...last.to } : { x: -2, z: 0 },
          to: last ? { x: last.to.x + 1.2, z: last.to.z } : { x: 0, z: 0 },
        },
      ],
    }));
  };

  const addActor = () => {
    setPacket((current) => ({
      ...current,
      actors: assignActorColors([
        ...current.actors,
        {
          id: createPrevisId('actor'),
          name: `角色${current.actors.length + 1}`,
          color: '',
          colorName: '',
          role: '配角',
          appearanceAnchor: '（填角色锁定卡：脸、发型、服装）',
        },
      ]),
    }));
  };

  const removeActor = (actorId: string) => {
    setPacket((current) => {
      if (current.actors.length <= 1) return current;
      const actors = assignActorColors(current.actors.filter((item) => item.id !== actorId));
      return {
        ...current,
        actors,
        beats: current.beats.map((item) =>
          item.actorId === actorId ? { ...item, actorId: actors[0].id } : item,
        ),
      };
    });
  };

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyText(text);
    setCopiedKey(ok ? key : '');
    if (ok) window.setTimeout(() => setCopiedKey(''), 1800);
  };

  const exportPng = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    setViewMode('top');
    window.setTimeout(() => {
      renderer.domElement.toBlob((blob) => {
        if (blob) downloadBlob(`${packet.title}-俯视站位图.png`, blob);
      }, 'image/png');
    }, 450);
  };

  const recordPrevis = () => {
    const renderer = rendererRef.current;
    const canvas = renderer?.domElement;
    if (
      !canvas ||
      typeof MediaRecorder === 'undefined' ||
      typeof canvas.captureStream !== 'function'
    ) {
      setRecordState('unsupported');
      setRecordMessage(
        '当前浏览器不支持 canvas 录制（MediaRecorder / captureStream）。请换 Chrome/Edge，或用系统录屏录下预演播放。',
      );
      return;
    }
    const mimeType = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(
      (candidate) => MediaRecorder.isTypeSupported(candidate),
    );
    if (!mimeType) {
      setRecordState('unsupported');
      setRecordMessage('当前浏览器不支持 WebM 录制。请换 Chrome/Edge，或用系统录屏录下预演播放。');
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 });
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder.onstop = () => {
        setRecordState('idle');
        setRecordMessage('预演视频已导出。把它和角色锁定卡、对应段提示词一起喂给视频模型。');
        downloadBlob(
          `${packet.title}-白模预演.webm`,
          new Blob(chunks, { type: 'video/webm' }),
        );
      };
      setRecordState('recording');
      setRecordMessage(`正在实时录制预演（约 ${Math.ceil(duration)} 秒），请勿切换页面…`);
      seek(0);
      setPlaying(true);
      recorder.start(250);
      window.setTimeout(
        () => {
          if (recorder.state !== 'inactive') recorder.stop();
        },
        duration * 1000 + 400,
      );
    } catch {
      setRecordState('error');
      setRecordMessage('录制启动失败。请换 Chrome/Edge，或用系统录屏录下预演播放。');
    }
  };

  return (
    <StudioPage>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="studio-eyebrow">Shot Previs · 画面阶段</p>
          <h1 className="studio-page-title">长镜头预演</h1>
          <p className="studio-page-description">
            选角之后、生成之前：先用彩色方块把站位和运镜演一遍，再把白模视频 + 角色锁定卡 +
            颜色对应表提示词喂给视频模型。核心资产是镜头意图包（Shot Packet）。
          </p>
        </div>
        {onBack ? (
          <button type="button" className={pillButtonClass} onClick={onBack}>
            <ArrowLeft size={14} /> 回导演台
          </button>
        ) : null}
      </div>

      <StudioPanel
        tone="soft"
        className={cx(
          'mt-4 border-l-4 p-4',
          assessment.recommend
            ? 'border-l-[var(--studio-signal,#FFB454)]'
            : 'border-l-[var(--studio-fjord,#3A617E)]',
        )}
      >
        <p className="text-sm font-semibold text-[var(--studio-text)]">
          {assessment.recommend ? '这条值得预演' : '这条建议跳过预演'}
        </p>
        <p className="mt-1 text-sm text-[var(--studio-muted)]">{assessment.verdict}</p>
        <p className="mt-1 text-xs text-[var(--studio-dim)]">
          判断依据：{assessment.reasons.join('；')}。闸门规则：时长 &gt; 20 秒或角色 ≥ 3 或场景 ≥ 2
          才推荐预演；简单口播直接生成，别浪费。
        </p>
      </StudioPanel>

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        {PREVIS_TEMPLATES.map((template) => (
          <button
            key={template.id}
            type="button"
            onClick={() => loadPacket(template.build())}
            className={cx(
              'rounded-2xl border p-3 text-left transition hover:border-[var(--studio-border-strong)]',
              packet.templateId === template.id
                ? 'border-[var(--studio-signal,#FFB454)] bg-[var(--studio-surface-soft)]'
                : 'border-[var(--studio-border)] bg-[var(--studio-surface)]',
            )}
          >
            <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-text)]">
              <Clapperboard size={14} /> {template.name}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">{template.description}</p>
          </button>
        ))}
        <button
          type="button"
          onClick={() => loadPacket(createBlankPacket())}
          className="rounded-2xl border border-dashed border-[var(--studio-border)] p-3 text-left transition hover:border-[var(--studio-border-strong)]"
        >
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-text)]">
            <Plus size={14} /> 空白新建
          </p>
          <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
            2 角色 2 节拍起步，自己加节拍排走位
          </p>
        </button>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <StudioPanel className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              className={cx(inputClass, 'max-w-56 font-semibold')}
              value={packet.title}
              onChange={(event) => setPacket((current) => ({ ...current, title: event.target.value }))}
              aria-label="镜头标题"
            />
            <span className="text-xs text-[var(--studio-muted)]">
              总时长 {Math.round(duration * 10) / 10} 秒 · {packet.actors.length} 角色 ·{' '}
              {packet.scenes.length} 场景 · {beats.length} 节拍
            </span>
            <span className="ml-auto flex gap-1.5">
              <button
                type="button"
                className={cx(pillButtonClass, viewMode === 'camera' && 'border-[var(--studio-signal,#FFB454)]')}
                onClick={() => setViewMode('camera')}
              >
                <Video size={13} /> 机位视角
              </button>
              <button
                type="button"
                className={cx(pillButtonClass, viewMode === 'top' && 'border-[var(--studio-signal,#FFB454)]')}
                onClick={() => setViewMode('top')}
              >
                <Camera size={13} /> 俯视站位
              </button>
            </span>
          </div>

          <div
            ref={mountRef}
            className="mt-3 aspect-video w-full overflow-hidden rounded-xl border border-[var(--studio-border)] bg-[#122839]"
          />

          <div className="mt-3 flex items-center gap-3">
            <button type="button" className={signalButtonClass} onClick={togglePlay}>
              {playing ? <Pause size={13} /> : <Play size={13} />}
              {playing ? '暂停' : '播放预演'}
            </button>
            <span className="w-24 text-xs tabular-nums text-[var(--studio-muted)]">
              {timeSec.toFixed(1)} / {duration.toFixed(1)} 秒
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, duration)}
              step={0.05}
              value={Math.min(timeSec, duration)}
              onChange={(event) => seek(Number(event.target.value))}
              className="min-w-0 flex-1 accent-[#FFB454]"
              aria-label="预演时间轴"
            />
          </div>
          {activeBeat ? (
            <p className="mt-2 text-xs leading-5 text-[var(--studio-muted)]">
              当前节拍：{packet.actors.find((item) => item.id === activeBeat.actorId)?.name} ·{' '}
              {activeBeat.action}
              {activeBeat.dialogue ? `「${activeBeat.dialogue}」` : ''} · 运镜{' '}
              {CAMERA_MOVE_LABELS[activeBeat.cameraMove]}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={signalButtonClass}
              onClick={recordPrevis}
              disabled={recordState === 'recording'}
            >
              <Download size={13} />
              {recordState === 'recording' ? '录制中…' : '导出预演视频 WebM'}
            </button>
            <button type="button" className={pillButtonClass} onClick={exportPng}>
              <Camera size={13} /> 导出俯视站位图 PNG
            </button>
          </div>
          {recordMessage ? (
            <p className="mt-2 text-xs leading-5 text-[var(--studio-muted)]">{recordMessage}</p>
          ) : null}
          {warnings.length > 0 ? (
            <ul className="mt-2 list-disc pl-5 text-xs leading-5 text-[var(--studio-signal,#FFB454)]">
              {warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          ) : null}
        </StudioPanel>

        <StudioPanel className="p-4">
          <p className="text-sm font-semibold text-[var(--studio-text)]">目标模型与分段</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-xs text-[var(--studio-muted)]">
              视频模型
              <select
                className={cx(inputClass, 'mt-1')}
                value={modelId}
                onChange={(event) => setModelId(event.target.value)}
              >
                {VIDEO_MODEL_REGISTRY.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[var(--studio-muted)]">
              单段上限（秒，可改）
              <input
                type="number"
                min={1}
                max={300}
                className={cx(inputClass, 'mt-1')}
                value={model.maxSegmentSec}
                onChange={(event) =>
                  setMaxOverrides((current) => ({
                    ...current,
                    [baseModel.id]: Math.max(1, Number(event.target.value) || 1),
                  }))
                }
              />
            </label>
            <label className="text-xs text-[var(--studio-muted)]">
              分辨率（估成本用）
              <select
                className={cx(inputClass, 'mt-1')}
                value={resolution}
                onChange={(event) => setResolution(event.target.value)}
              >
                <option value="720P">720P</option>
                <option value="1080P">1080P</option>
              </select>
            </label>
            <div className="text-xs text-[var(--studio-muted)]">
              分段结果
              <p className="mt-1.5 text-sm font-semibold text-[var(--studio-text)]">
                {segments.length} 段
                {segments.length > 1 ? `（拼接 ${segments.length - 1} 次）` : '（一次生成）'}
              </p>
            </div>
          </div>
          <p className="mt-2 text-xs leading-5 text-[var(--studio-dim)]">{baseModel.priceNote}</p>
          {cost ? (
            <p className="mt-2 rounded-lg bg-[var(--studio-surface-soft)] px-3 py-2 text-sm text-[var(--studio-text)]">
              成本估算（{resolution}）：约 <strong>¥{cost.totalYuan}</strong>
              <span className="text-xs text-[var(--studio-muted)]">
                （{cost.totalSec} 秒 × ¥{cost.pricePerSec}/秒；{cost.note}）
              </span>
            </p>
          ) : (
            <p className="mt-2 rounded-lg bg-[var(--studio-surface-soft)] px-3 py-2 text-xs text-[var(--studio-muted)]">
              该模型价格未核查，不估算成本。核查后再填进注册表，别猜。
            </p>
          )}

          <div className="mt-3 space-y-3">
            {segments.map((segment) => {
              const prompt = buildSegmentPrompt(packet, segment, model);
              const copyKey = `segment-${segment.index}`;
              return (
                <div
                  key={segment.index}
                  className="rounded-xl border border-[var(--studio-border)] p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-[var(--studio-text)]">
                      第 {segment.index + 1} 段 · {segment.startSec}–{segment.endSec} 秒
                    </p>
                    {segment.hardCutStart ? (
                      <span className="rounded-full border border-[var(--studio-signal,#FFB454)] px-2 py-0.5 text-[11px] text-[var(--studio-signal,#FFB454)]">
                        段首硬切，注意连续性
                      </span>
                    ) : null}
                    <button
                      type="button"
                      className={cx(pillButtonClass, 'ml-auto')}
                      onClick={() => void handleCopy(copyKey, prompt)}
                    >
                      {copiedKey === copyKey ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === copyKey ? '已复制' : '复制本段提示词'}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-[var(--studio-muted)]">{segment.continuityNote}</p>
                  <pre className="mt-2 max-h-44 overflow-auto whitespace-pre-wrap rounded-lg bg-[var(--studio-field)] p-2.5 text-xs leading-5 text-[var(--studio-muted)]">
                    {prompt}
                  </pre>
                </div>
              );
            })}
          </div>
        </StudioPanel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
        <StudioPanel className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[var(--studio-text)]">角色与颜色对应表</p>
            <button type="button" className={pillButtonClass} onClick={addActor}>
              <Plus size={13} /> 加角色
            </button>
          </div>
          <p className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
            颜色自动分配且稳定，生成时模型靠颜色认人。外貌锚点填角色锁定卡的脸/发型/服装。
          </p>
          <div className="mt-3 space-y-3">
            {packet.actors.map((actorItem) => (
              <div key={actorItem.id} className="rounded-xl border border-[var(--studio-border)] p-3">
                <div className="flex items-center gap-2">
                  <span
                    className="h-4 w-4 shrink-0 rounded"
                    style={{ backgroundColor: actorItem.color }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-medium text-[var(--studio-muted)]">
                    {actorItem.colorName}方块 =
                  </span>
                  <input
                    className={cx(inputClass, 'max-w-32')}
                    value={actorItem.name}
                    aria-label="角色名"
                    onChange={(event) =>
                      setPacket((current) => ({
                        ...current,
                        actors: current.actors.map((item) =>
                          item.id === actorItem.id ? { ...item, name: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                  <input
                    className={cx(inputClass, 'max-w-28')}
                    value={actorItem.role}
                    aria-label="角色定位"
                    onChange={(event) =>
                      setPacket((current) => ({
                        ...current,
                        actors: current.actors.map((item) =>
                          item.id === actorItem.id ? { ...item, role: event.target.value } : item,
                        ),
                      }))
                    }
                  />
                  <button
                    type="button"
                    className={cx(pillButtonClass, 'ml-auto')}
                    onClick={() => removeActor(actorItem.id)}
                    disabled={packet.actors.length <= 1}
                    aria-label={`删除${actorItem.name}`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <input
                  className={cx(inputClass, 'mt-2')}
                  value={actorItem.appearanceAnchor}
                  aria-label="外貌锚点"
                  onChange={(event) =>
                    setPacket((current) => ({
                      ...current,
                      actors: current.actors.map((item) =>
                        item.id === actorItem.id
                          ? { ...item, appearanceAnchor: event.target.value }
                          : item,
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>

          <p className="mt-4 text-sm font-semibold text-[var(--studio-text)]">场景</p>
          <div className="mt-2 space-y-2">
            {packet.scenes.map((sceneItem) => (
              <div key={sceneItem.id} className="flex gap-2">
                <input
                  className={cx(inputClass, 'max-w-32')}
                  value={sceneItem.name}
                  aria-label="场景名"
                  onChange={(event) =>
                    setPacket((current) => ({
                      ...current,
                      scenes: current.scenes.map((item) =>
                        item.id === sceneItem.id ? { ...item, name: event.target.value } : item,
                      ),
                    }))
                  }
                />
                <input
                  className={inputClass}
                  value={sceneItem.description}
                  aria-label="场景描述"
                  onChange={(event) =>
                    setPacket((current) => ({
                      ...current,
                      scenes: current.scenes.map((item) =>
                        item.id === sceneItem.id
                          ? { ...item, description: event.target.value }
                          : item,
                      ),
                    }))
                  }
                />
              </div>
            ))}
          </div>
        </StudioPanel>

        <StudioPanel className="p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-[var(--studio-text)]">节拍表（可增删改）</p>
            <button type="button" className={pillButtonClass} onClick={addBeat}>
              <Plus size={13} /> 加节拍
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {beats.map((beatItem) => (
              <div
                key={beatItem.id}
                className={cx(
                  'rounded-xl border p-3',
                  activeBeat?.id === beatItem.id
                    ? 'border-[var(--studio-signal,#FFB454)]'
                    : 'border-[var(--studio-border)]',
                )}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    className={cx(inputClass, 'w-20')}
                    value={beatItem.startSec}
                    aria-label="节拍开始秒"
                    onChange={(event) =>
                      updateBeat(beatItem.id, { startSec: Number(event.target.value) || 0 })
                    }
                  />
                  <span className="text-xs text-[var(--studio-dim)]">–</span>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    className={cx(inputClass, 'w-20')}
                    value={beatItem.endSec}
                    aria-label="节拍结束秒"
                    onChange={(event) =>
                      updateBeat(beatItem.id, { endSec: Number(event.target.value) || 0 })
                    }
                  />
                  <span className="text-xs text-[var(--studio-dim)]">秒</span>
                  <select
                    className={cx(inputClass, 'w-32')}
                    value={beatItem.actorId}
                    aria-label="节拍角色"
                    onChange={(event) => updateBeat(beatItem.id, { actorId: event.target.value })}
                  >
                    {packet.actors.map((actorItem) => (
                      <option key={actorItem.id} value={actorItem.id}>
                        {actorItem.colorName} · {actorItem.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className={cx(inputClass, 'w-32')}
                    value={beatItem.sceneId}
                    aria-label="节拍场景"
                    onChange={(event) => updateBeat(beatItem.id, { sceneId: event.target.value })}
                  >
                    {packet.scenes.map((sceneItem) => (
                      <option key={sceneItem.id} value={sceneItem.id}>
                        {sceneItem.name}
                      </option>
                    ))}
                  </select>
                  <select
                    className={cx(inputClass, 'w-32')}
                    value={beatItem.cameraMove}
                    aria-label="节拍运镜"
                    onChange={(event) =>
                      updateBeat(beatItem.id, { cameraMove: event.target.value as CameraMove })
                    }
                  >
                    {CAMERA_MOVES.map((move) => (
                      <option key={move} value={move}>
                        {CAMERA_MOVE_LABELS[move]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={cx(pillButtonClass, 'ml-auto')}
                    aria-label="删除节拍"
                    onClick={() =>
                      setPacket((current) => ({
                        ...current,
                        beats: current.beats.filter((item) => item.id !== beatItem.id),
                      }))
                    }
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <input
                  className={cx(inputClass, 'mt-2')}
                  value={beatItem.action}
                  aria-label="节拍动作"
                  placeholder="动作：从哪走到哪、做什么"
                  onChange={(event) => updateBeat(beatItem.id, { action: event.target.value })}
                />
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <input
                    className={inputClass}
                    value={beatItem.dialogue}
                    aria-label="节拍台词"
                    placeholder="台词（可空）"
                    onChange={(event) => updateBeat(beatItem.id, { dialogue: event.target.value })}
                  />
                  <input
                    className={inputClass}
                    value={beatItem.emotion}
                    aria-label="节拍情绪"
                    placeholder="情绪（如：压着火、笃定）"
                    onChange={(event) => updateBeat(beatItem.id, { emotion: event.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>
        </StudioPanel>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <StudioPanel className="p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-text)]">
            <ListChecks size={15} /> 生成后验收清单
          </p>
          <div className="mt-3 space-y-2">
            {PREVIS_CHECKLIST.map((item, index) => (
              <label
                key={item}
                className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--studio-muted)]"
              >
                <input
                  type="checkbox"
                  className="mt-0.5 accent-[#FFB454]"
                  checked={Boolean(checklist[index])}
                  onChange={(event) =>
                    setChecklist((current) =>
                      current.map((value, i) => (i === index ? event.target.checked : value)),
                    )
                  }
                />
                <span className={checklist[index] ? 'line-through opacity-60' : ''}>{item}</span>
              </label>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              className={signalButtonClass}
              onClick={() =>
                downloadBlob(
                  `${packet.title}-镜头意图包.json`,
                  new Blob([JSON.stringify(buildShotPacketExport(packet, model, resolution), null, 2)], {
                    type: 'application/json',
                  }),
                )
              }
            >
              <FileDown size={13} /> 导出 Shot Packet JSON
            </button>
            <button
              type="button"
              className={pillButtonClass}
              onClick={() =>
                downloadBlob(
                  `${packet.title}-预演制作包.md`,
                  new Blob([buildShotPacketMarkdown(packet, model, resolution)], {
                    type: 'text/markdown',
                  }),
                )
              }
            >
              <FileDown size={13} /> 导出 Markdown 制作包
            </button>
          </div>
          <p className="mt-2 text-xs text-[var(--studio-dim)]">
            编辑内容自动保存在本机浏览器（localStorage），不上传服务器。
          </p>
        </StudioPanel>

        <StudioPanel tone="soft" className="p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-[var(--studio-text)]">
            <ShieldCheck size={15} /> 诚实说明
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-6 text-[var(--studio-muted)]">
            <li>OneFlow 不直接生成视频、不上传照片；预演和提示词都在本地完成。</li>
            <li>用法：导出白模预演视频，和每个角色的角色锁定卡、对应段提示词一起喂外部视频模型。</li>
            <li>每段生成后截最后一帧作下一段参考图；拼接后到成片台微调速，修忽快忽慢。</li>
            <li>参考经典长镜头只学运镜节奏，不复制原片画面与角色。</li>
            <li>只用于虚构或已授权人物；不要拿真人照片做未经授权的仿冒视频。</li>
            <li>成本估算只算成功那一遍，不含废片重试；模型价格以官方为准。</li>
          </ul>
        </StudioPanel>
      </div>
    </StudioPage>
  );
}
