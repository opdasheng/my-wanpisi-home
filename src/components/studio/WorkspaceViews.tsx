import type { CSSProperties, Dispatch, ReactNode, SetStateAction } from 'react';

import type { Project, ProjectType } from '../../types.ts';
import { getProjectGroupImageAssets, type ProjectGroupSummary } from '../../services/projectGroups.ts';
import { StudioMetricCard, StudioModal, StudioPage, StudioPageHeader, StudioPanel, StudioSelect, cx } from './StudioPrimitives.tsx';
import { FlowlineMark } from './FlowlineBrand.tsx';
import { TechIcon, techIcon, type TechIconComponent } from './TechIcons.tsx';
import { NAV_TECH_ICON_BY_VIEW } from './techIconPaths.ts';
import { motion, useReducedMotion } from 'motion/react';
import { buildWorkspaceTelemetry, type WorkspaceTelemetryStats } from '../../features/app/utils/workspaceTelemetry.ts';

export type WorkspaceView =
  | 'home'
  | 'imageCreation'
  | 'assetLibrary'
  | 'portraitLibrary'
  | 'characterLock'
  | 'cliQueue'
  | 'groupDetail'
  | 'input'
  | 'brief'
  | 'shots'
  | 'timeline'
  | 'videos'
  | 'apiConfig'
  | 'fastInput'
  | 'fastStoryboard'
  | 'fastDirector'
  | 'fastVideo'
  | 'videoEdit'
  | 'infiniteCanvas'
  | 'tutorials'
  | 'digitalHuman'
  | 'voiceStudio'
  | 'soundLab'
  | 'weddingPhoto'
  | 'bgmLibrary'
  | 'directorDesk'
  | 'finalCut'
  | 'publishDesk'
  | 'inspirationBlindbox'
  | 'ugcRemake'
  | 'shotPrevis';

export type WorkspaceThemeMode = 'light' | 'dark';
export type WorkspaceHomeViewMode = 'projects' | 'groups';

export type WorkspaceCreateProjectDraft = {
  projectType: ProjectType;
  projectName: string;
  groupMode: 'new' | 'existing';
  newGroupName: string;
  existingGroupId: string;
};

type NavItem = {
  view: WorkspaceView;
  label: string;
  icon: TechIconComponent;
};

type SupportedWorkspaceProjectType = 'creative-video' | 'fast-video' | 'video-edit' | 'infinite-canvas';

const PROJECT_UI_TYPE_BY_PROJECT_TYPE: Record<ProjectType, SupportedWorkspaceProjectType> = {
  'creative-video': 'creative-video',
  'fast-video': 'fast-video',
  'video-edit': 'video-edit',
  'infinite-canvas': 'infinite-canvas',
};

function getWorkspaceProjectType(projectType: ProjectType): SupportedWorkspaceProjectType {
  return PROJECT_UI_TYPE_BY_PROJECT_TYPE[projectType];
}

function buildProjectContextLabel(project: Project, fallback: string): string {
  const projectName = project.name.trim();
  const groupName = (project.groupName || '').trim();

  if (projectName && groupName) {
    return `${projectName} / ${groupName}`;
  }

  if (projectName) {
    return projectName;
  }

  if (groupName) {
    return groupName;
  }

  return fallback;
}

const PROJECT_META: Record<SupportedWorkspaceProjectType, {
  label: string;
  subtitle: string;
  eyebrow: string;
  icon: TechIconComponent;
  chipClassName: string;
  accentTextClassName: string;
  activeNavClassName: string;
  inactiveNavClassName: string;
  completedLineClassName: string;
}> = {
  'creative-video': {
    label: '创意视频',
    subtitle: '故事、资产、分镜与生成',
    eyebrow: 'Creative Workflow',
    icon: techIcon('clapper'),
    chipClassName: 'studio-accent-chip-cyan',
    accentTextClassName: 'studio-accent-text-cyan',
    activeNavClassName: 'studio-accent-chip-cyan shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
    inactiveNavClassName: 'border-transparent text-[var(--studio-muted)] hover:border-white/8 hover:bg-white/5 hover:text-[var(--studio-text)]',
    completedLineClassName: 'studio-accent-line-cyan',
  },
  'fast-video': {
    label: '极速视频',
    subtitle: 'Seedance 快速执行链路',
    eyebrow: 'Fast Workflow',
    icon: techIcon('fastPlay'),
    chipClassName: 'studio-accent-chip-sky',
    accentTextClassName: 'studio-accent-text-sky',
    activeNavClassName: 'studio-accent-chip-sky shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
    inactiveNavClassName: 'border-transparent text-[var(--studio-muted)] hover:border-white/8 hover:bg-white/5 hover:text-[var(--studio-text)]',
    completedLineClassName: 'studio-accent-line-sky',
  },
  'video-edit': {
    label: '编辑视频',
    subtitle: '局部新增、移除与替换',
    eyebrow: 'Edit Workflow',
    icon: techIcon('editCut'),
    chipClassName: 'studio-accent-chip-indigo',
    accentTextClassName: 'studio-accent-text-indigo',
    activeNavClassName: 'studio-accent-chip-indigo shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
    inactiveNavClassName: 'border-transparent text-[var(--studio-muted)] hover:border-white/8 hover:bg-white/5 hover:text-[var(--studio-text)]',
    completedLineClassName: 'studio-accent-line-indigo',
  },
  'infinite-canvas': {
    label: '无限画布',
    subtitle: '自由编排文字、图片、音频与视频',
    eyebrow: 'Infinite Canvas',
    icon: techIcon('canvasNodes'),
    chipClassName: 'studio-accent-chip-emerald',
    accentTextClassName: 'studio-accent-text-emerald',
    activeNavClassName: 'studio-accent-chip-emerald shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]',
    inactiveNavClassName: 'border-transparent text-[var(--studio-muted)] hover:border-white/8 hover:bg-white/5 hover:text-[var(--studio-text)]',
    completedLineClassName: 'studio-accent-line-emerald',
  },
};

const NAV_ITEMS_BY_PROJECT: Record<SupportedWorkspaceProjectType, NavItem[]> = {
  'creative-video': [
    { view: 'input', label: '创意输入', icon: techIcon('intent') },
    { view: 'brief', label: '创意简报与资产', icon: techIcon('briefDoc') },
    { view: 'shots', label: '分镜列表', icon: techIcon('storyboard') },
    { view: 'timeline', label: '时间线预览', icon: techIcon('fastPlay') },
    { view: 'videos', label: '视频生成', icon: techIcon('videoCam') },
  ],
  'fast-video': [
    { view: 'fastInput', label: '极速输入', icon: techIcon('intent') },
    { view: 'fastStoryboard', label: '分镜确认', icon: techIcon('canvasNodes') },
    { view: 'fastDirector', label: '3D 预演', icon: techIcon('scanCube') },
    { view: 'fastVideo', label: '视频生成', icon: techIcon('videoCam') },
  ],
  'video-edit': [
    { view: 'videoEdit', label: '编辑视频', icon: techIcon('editCut') },
  ],
  'infinite-canvas': [
    { view: 'infiniteCanvas', label: '无限画布', icon: techIcon('canvasNodes') },
  ],
};

const HOME_ENTRY_COPY: Record<SupportedWorkspaceProjectType, { title: string; description: string; cornerBadge?: string }> = {
  'creative-video': {
    title: '故事、资产、分镜与生成',
    description: '从故事、角色和风格出发，进入简报、资产、分镜与视频生成的完整导演流程。支持 Seedance 和 Veo。',
    cornerBadge: 'Legacy',
  },
  'fast-video': {
    title: '一句提示词全能参考视频生成',
    description: '全新 Seedance 2.0 API 和 CLI支持, 真人素材库, 视频参考等功能均已支持。',
    cornerBadge: 'New',
  },
  'video-edit': {
    title: '对现有视频新增、移除或替换',
    description: '上传一段视频，精确描述编辑对象与目标，使用 Seedance 2.5 保持原有镜头、主体与背景的一致性。',
    cornerBadge: '2.5',
  },
  'infinite-canvas': {
    title: '自由编排文字、图片、音频与视频',
    description: '在一张无限画布上搭建创作流程，连接节点并让 AI 逐步生成内容。',
    cornerBadge: 'New',
  },
};

export type WorkspaceSurfaceMeta = {
  eyebrow: string;
  title: string;
  description: string;
  icon: TechIconComponent;
  chipClassName: string;
  badgeLabel: string;
};

export function getWorkspaceSurfaceMeta(view: WorkspaceView, project: Project): WorkspaceSurfaceMeta {
  switch (view) {
    case 'home':
      return {
        eyebrow: 'Workspace',
        title: '视频制作',
        description: '项目、分组与多工作流调度',
        icon: techIcon('clapper'),
        chipClassName: 'studio-accent-chip-sky',
        badgeLabel: 'Workspace',
      };
    case 'assetLibrary':
      return {
        eyebrow: 'Library',
        title: '资产库',
        description: '统一管理图片、视频和可复用素材',
        icon: techIcon('vault'),
        chipClassName: 'studio-accent-chip-cyan',
        badgeLabel: 'Assets',
      };
    case 'imageCreation':
      return {
        eyebrow: 'Image Creation',
        title: '图片制作',
        description: '使用 GPT Image 2 生成可复用图片资产',
        icon: techIcon('pixel'),
        chipClassName: 'studio-accent-chip-emerald',
        badgeLabel: 'Images',
      };
    case 'portraitLibrary':
      return {
        eyebrow: 'Library',
        title: '人像素材库',
        description: '浏览平台公开、真人与虚拟人像资产',
        icon: techIcon('avatarMatrix'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Portraits',
      };
    case 'cliQueue':
      return {
        eyebrow: 'Local Queue',
        title: '任务队列',
        description: '管理本地排队与自动提交',
        icon: techIcon('queue'),
        chipClassName: 'studio-accent-chip-sky',
        badgeLabel: 'Queue',
      };
    case 'groupDetail':
      return {
        eyebrow: 'Collection',
        title: '项目分组',
        description: '按系列查看和整理关联项目',
        icon: techIcon('matrix'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Groups',
      };
    case 'apiConfig':
      return {
        eyebrow: 'System',
        title: 'API 配置',
        description: '同步模型、密钥和调用环境',
        icon: techIcon('gearApi'),
        chipClassName: 'studio-accent-chip-indigo',
        badgeLabel: 'Config',
      };
    case 'directorDesk':
      return {
        eyebrow: 'Director Desk',
        title: '导演台',
        description: '意图 → 选角 → 画面 → 声音 → 成片 → 发布，一条流水线走完',
        icon: techIcon('core'),
        chipClassName: 'studio-accent-chip-sky',
        badgeLabel: 'Pipeline',
      };
    case 'characterLock':
      return {
        eyebrow: 'Character Lock',
        title: '角色锁定',
        description: 'FACE / BODY / HAIR 参考卡，默认 Nano Banana 3',
        icon: techIcon('faceScan'),
        chipClassName: 'studio-accent-chip-cyan',
        badgeLabel: 'Character',
      };
    case 'digitalHuman':
      return {
        eyebrow: 'Digital Human Pipeline',
        title: '数字人流水线',
        description: '拆台词、算积分、生成 Flow 与 Colab 指令包',
        icon: techIcon('hologram'),
        chipClassName: 'studio-accent-chip-cyan',
        badgeLabel: 'Digital Human',
      };
    case 'weddingPhoto':
      return {
        eyebrow: 'AI Wedding Photo',
        title: 'AI 婚纱照',
        description: '双人照换 10 种婚纱风格，组合提示词与发布包',
        icon: techIcon('rings'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Wedding',
      };
    case 'voiceStudio':
      return {
        eyebrow: 'Voice Studio',
        title: '配音工作台',
        description: '拆句、算时长、出字幕和 voice_job 任务包',
        icon: techIcon('spectrum'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Voice',
      };
    case 'soundLab':
      return {
        eyebrow: 'Sound Lab',
        title: '声音拆解',
        description: '把声音拆成正弦小音，再一片一片叠回去',
        icon: techIcon('fourier'),
        chipClassName: 'studio-accent-chip-cyan',
        badgeLabel: 'Sound',
      };
    case 'bgmLibrary':
      return {
        eyebrow: 'BGM Library',
        title: 'BGM 素材库',
        description: '60 首无 Content ID 盾牌曲目，选好去 Pixabay 原页下载',
        icon: techIcon('waveChip'),
        chipClassName: 'studio-accent-chip-emerald',
        badgeLabel: 'BGM',
      };
    case 'finalCut':
      return {
        eyebrow: 'Final Cut',
        title: '成片台',
        description: '浏览器本地拼剪、混音、导出 MP4，不上传服务器',
        icon: techIcon('filmChip'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Final Cut',
      };
    case 'publishDesk':
      return {
        eyebrow: 'Publish Desk',
        title: '发布台',
        description: '四平台标题、标签、AI 声明与制作包 ZIP',
        icon: techIcon('signal'),
        chipClassName: 'studio-accent-chip-sky',
        badgeLabel: 'Publish',
      };
    case 'inspirationBlindbox':
      return {
        eyebrow: 'Inspiration Blindbox',
        title: '灵感盲盒',
        description: '意图阶段入口：一键抽创作包、Keep/Skip 调口味、灵感信与礼物卡',
        icon: techIcon('blindbox'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Blindbox',
      };
    case 'ugcRemake':
      return {
        eyebrow: 'UGC Remake Desk',
        title: '爆款复刻台',
        description: '选已验证场景、锁死分镜、只换钩子测 3 版',
        icon: techIcon('fission'),
        chipClassName: 'studio-accent-chip-amber',
        badgeLabel: 'Remake',
      };
    case 'shotPrevis':
      return {
        eyebrow: 'Shot Previs',
        title: '长镜头预演',
        description: '画面阶段子工具：方块白模排站位运镜，导出镜头意图包',
        icon: techIcon('aperture'),
        chipClassName: 'studio-accent-chip-sky',
        badgeLabel: 'Previs',
      };
    case 'tutorials':
      return {
        eyebrow: 'OneFlow Guide',
        title: '使用教程',
        description: '自有教程与作品展示，从快速上手到画布编排',
        icon: techIcon('terminal'),
        chipClassName: 'studio-accent-chip-emerald',
        badgeLabel: 'Guide',
      };
    default: {
      const workspaceProjectType = getWorkspaceProjectType(project.projectType);
      const projectMeta = PROJECT_META[workspaceProjectType];
      const navItem = NAV_ITEMS_BY_PROJECT[workspaceProjectType].find((item) => item.view === view);

      return {
        eyebrow: projectMeta.eyebrow,
        title: navItem?.label || projectMeta.label,
        description: buildProjectContextLabel(project, projectMeta.subtitle),
        icon: navItem?.icon || projectMeta.icon,
        chipClassName: projectMeta.chipClassName,
        badgeLabel: projectMeta.label,
      };
    }
  }
}

function isNavItemDisabled(project: Project, view: WorkspaceView) {
  if (view === 'brief' || view === 'shots') {
    return !project.brief;
  }
  if (view === 'timeline' || view === 'videos') {
    return project.shots.length === 0;
  }
  if (view === 'fastStoryboard') {
    return project.fastFlow.scenes.length === 0;
  }
  if (view === 'fastDirector') {
    return project.fastFlow.scenes.length === 0;
  }
  if (view === 'fastVideo') {
    return !project.fastFlow.videoPrompt?.prompt?.trim();
  }
  return false;
}

type StudioSidebarProps = {
  view: WorkspaceView;
  projectCount: number;
  mediaCount: number;
  themeMode: WorkspaceThemeMode;
  queueCount: number;
  isMockModeEnabled?: boolean;
  onNavigate: (view: 'directorDesk' | 'home' | 'imageCreation' | 'assetLibrary' | 'portraitLibrary' | 'characterLock' | 'digitalHuman' | 'voiceStudio' | 'bgmLibrary' | 'finalCut' | 'publishDesk' | 'weddingPhoto' | 'soundLab' | 'shotPrevis' | 'inspirationBlindbox' | 'ugcRemake' | 'cliQueue' | 'tutorials') => void;
  onThemeModeChange: (mode: WorkspaceThemeMode) => void;
  onOpenApiConfig: () => void;
};

const FRAMEPRICE_WEBSITE_URL = 'https://model-prices.darkstring.com';
const VIDEO_TOOLS = [
  { name: 'HyperFrames', purpose: 'AI 视频剪辑', url: 'https://hyperframes.studio' },
  { name: 'OpenMontage', purpose: '视频生成工作流', url: 'https://www.openmontage.video/' },
  { name: 'LosslessCut', purpose: '无损快剪', url: 'https://losslesscut.app/' },
];

async function openExternalUrl(url: string) {
  if (typeof window === 'undefined') {
    return;
  }
  if (window.electronAPI?.isElectron) {
    await window.electronAPI.openExternal(url);
    return;
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function StudioSidebar({
  view,
  projectCount,
  mediaCount,
  queueCount,
  isMockModeEnabled = false,
  themeMode,
  onNavigate,
  onThemeModeChange,
  onOpenApiConfig,
}: StudioSidebarProps) {
  const handleOpenFramePrice = async () => {
    await openExternalUrl(FRAMEPRICE_WEBSITE_URL);
  };
  const reduceMotion = useReducedMotion();
  let navStaggerIndex = 0;

  const activePrimaryView: 'directorDesk' | 'home' | 'imageCreation' | 'assetLibrary' | 'portraitLibrary' | 'characterLock' | 'digitalHuman' | 'voiceStudio' | 'bgmLibrary' | 'finalCut' | 'publishDesk' | 'weddingPhoto' | 'soundLab' | 'shotPrevis' | 'inspirationBlindbox' | 'ugcRemake' | 'cliQueue' | 'tutorials' =
    view === 'directorDesk'
      ? 'directorDesk'
      : view === 'inspirationBlindbox'
        ? 'inspirationBlindbox'
        : view === 'ugcRemake'
          ? 'ugcRemake'
          : view === 'shotPrevis'
            ? 'shotPrevis'
        : view === 'imageCreation'
      ? 'imageCreation'
      : view === 'assetLibrary'
      ? 'assetLibrary'
      : view === 'portraitLibrary'
        ? 'portraitLibrary'
        : view === 'characterLock'
          ? 'characterLock'
        : view === 'digitalHuman'
          ? 'digitalHuman'
          : view === 'voiceStudio'
            ? 'voiceStudio'
          : view === 'finalCut'
            ? 'finalCut'
            : view === 'soundLab'
              ? 'soundLab'
            : view === 'weddingPhoto'
              ? 'weddingPhoto'
              : view === 'bgmLibrary'
                ? 'bgmLibrary'
                  : view === 'publishDesk'
                    ? 'publishDesk'
                    : view === 'cliQueue'
                      ? 'cliQueue'
          : view === 'tutorials'
            ? 'tutorials'
            : 'home';
  const primaryNavItems: Array<{
    view: 'directorDesk' | 'home' | 'imageCreation' | 'assetLibrary' | 'portraitLibrary' | 'characterLock' | 'digitalHuman' | 'voiceStudio' | 'bgmLibrary' | 'finalCut' | 'publishDesk' | 'weddingPhoto' | 'soundLab' | 'shotPrevis' | 'inspirationBlindbox' | 'ugcRemake' | 'cliQueue' | 'tutorials';
    group: '导演台' | '灵感创意' | '影像实验室' | '声音实验室' | '电影交付' | '素材星库' | '系统';
    label: string;
    description: string;
    countLabel: string;
    icon: TechIconComponent;
    hue?: [string, string];
  }> = [
      {
        view: 'directorDesk',
        group: '导演台',
        label: '导演台',
        description: '流水线总览 · 下一步 · 预设开工',
        countLabel: '总览',
        icon: techIcon('core'),
        hue: ['#7438FF', '#9D8EF3'],
      },
      {
        view: 'inspirationBlindbox',
        group: '灵感创意',
        label: '灵感盲盒',
        description: '意图入口 · 一键抽创作包 · 调口味',
        countLabel: '开局',
        icon: techIcon('blindbox'),
        hue: ['#B8AEEB', '#E11D63'],
      },
      {
        view: 'ugcRemake',
        group: '灵感创意',
        label: '爆款复刻台',
        description: '选场景 · 锁分镜 · 换钩子测3版',
        countLabel: '带货',
        icon: techIcon('fission'),
        hue: ['#7438FF', '#E11D63'],
      },
      {
        view: 'shotPrevis',
        group: '影像实验室',
        label: '长镜头预演',
        description: '白模排站位 · 镜头意图包',
        countLabel: '画面',
        icon: techIcon('aperture'),
        hue: ['#0EA5E9', '#7C3AED'],
      },
      {
        view: 'home',
        group: '导演台',
        label: '创作项目',
        description: '项目、分组与制作流程',
        countLabel: `${projectCount} 个项目`,
        icon: techIcon(NAV_TECH_ICON_BY_VIEW.home),
        hue: ['#6D28D9', '#9333EA'],
      },
      {
        view: 'finalCut',
        group: '电影交付',
        label: '成片台',
        description: '本地拼剪 · 混音 · 导出 MP4',
        countLabel: '本地',
        icon: techIcon(NAV_TECH_ICON_BY_VIEW.finalCut),
        hue: ['#DC2626', '#C026D3'],
      },
      {
        view: 'publishDesk',
        group: '电影交付',
        label: '发布台',
        description: '四平台发布包 · ZIP',
        countLabel: '分发',
        icon: techIcon('signal'),
        hue: ['#5B21D6', '#7C3AED'],
      },
      {
        view: 'imageCreation',
        group: '影像实验室',
        label: '图片制作',
        description: 'GPT Image 2 生图与参考图',
        countLabel: 'OpenAI',
        icon: techIcon('pixel'),
        hue: ['#C026D3', '#7C3AED'],
      },
      {
        view: 'weddingPhoto',
        group: '影像实验室',
        label: 'AI婚纱照',
        description: '双人照换风格 · 提示词与发布包',
        countLabel: '10 系列',
        icon: techIcon('rings'),
        hue: ['#E11D63', '#9D8EF3'],
      },
      {
        view: 'portraitLibrary',
        group: '素材星库',
        label: '人像素材库',
        description: '平台公开、真人与虚拟人像',
        countLabel: '真人+虚拟',
        icon: techIcon('avatarMatrix'),
        hue: ['#0284C7', '#0891B2'],
      },
      {
        view: 'characterLock',
        group: '影像实验室',
        label: '角色锁定',
        description: 'FACE/BODY/HAIR 锁定卡 · Nano 优先',
        countLabel: '选角',
        icon: techIcon('faceScan'),
        hue: ['#6D28D9', '#2563EB'],
      },
      {
        view: 'digitalHuman',
        group: '影像实验室',
        label: '数字人',
        description: '拆台词 · 算积分 · 指令包',
        countLabel: '流水线',
        icon: techIcon('hologram'),
        hue: ['#E11D8F', '#DB2777'],
      },
      {
        view: 'voiceStudio',
        group: '声音实验室',
        label: '配音',
        description: '拆句 · 字幕 · 任务包',
        countLabel: 'VoiceStudio',
        icon: techIcon('spectrum'),
        hue: ['#5B21D6', '#7C3AED'],
      },
      {
        view: 'soundLab',
        group: '声音实验室',
        label: '声音拆解',
        description: '一个 beep 拼出整段声音',
        countLabel: '傅里叶',
        icon: techIcon('fourier'),
        hue: ['#0891B2', '#6D28D9'],
      },
      {
        view: 'bgmLibrary',
        group: '声音实验室',
        label: 'BGM 素材库',
        description: '无盾牌曲目 · 帮我选 · 授权留证',
        countLabel: '60 首',
        icon: techIcon('waveChip'),
        hue: ['#7C3AED', '#0891B2'],
      },
      {
        view: 'assetLibrary',
        group: '素材星库',
        label: '我的素材',
        description: '所有项目中的图片与视频',
        countLabel: `${mediaCount} 项资产`,
        icon: techIcon('vault'),
        hue: ['#059669', '#0284C7'],
      },
      {
        view: 'cliQueue',
        group: '系统',
        label: '任务队列',
        description: '本地排队与自动提交',
        countLabel: `${queueCount} 个任务`,
        icon: techIcon('queue'),
        hue: ['#2563EB', '#6D28D9'],
      },
      {
        view: 'tutorials',
        group: '系统',
        label: '教程',
        description: '自有教程与作品展示',
        countLabel: '本站',
        icon: techIcon('terminal'),
        hue: ['#0D9488', '#65A30D'],
      },
    ];

  return (
    <aside className="app-sidebar nav-dock flex h-full w-[19rem] shrink-0 flex-col overflow-y-auto">
      <div className="px-4 pt-4">
        <div className="nav-brand-card p-5">
          <FlowlineMark size={92} className="nav-brand-mark" label="OneFlow Flowline" />
          <div
            className="mt-3 text-[1.45rem] font-extrabold uppercase leading-none text-[var(--studio-text)]"
            style={{ letterSpacing: '0.3em' }}
          >
            OneFlow
          </div>
          <div className="mt-2 text-[15px] font-semibold text-[var(--studio-text)]">一句话，一条片。</div>
          <div
            className="mt-1.5 font-mono text-[9px] uppercase text-[var(--studio-muted)]"
            style={{ letterSpacing: '0.24em' }}
          >
            One sentence. One film.
          </div>
          <div className="mt-3.5 flex items-center gap-2 text-xs font-semibold text-[var(--studio-muted)]">
            <span aria-hidden="true" className="nav-live-dot" />
            DIRECTOR STUDIO · 片场就绪
          </div>
        </div>
      </div>

      <div className="px-4 pt-4">
        <StudioPanel className="space-y-2 p-3" tone="soft">
          <div className="flex items-center gap-2 px-1">
            <span className="flowline-eyebrow font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-[var(--studio-dim)]">
              Navigation
            </span>
            <span aria-hidden="true" className="h-px flex-1 bg-[var(--studio-border)]" />
          </div>
          <div className="space-y-4">
            {(['导演台', '灵感创意', '影像实验室', '声音实验室', '电影交付', '素材星库', '系统'] as const).map((group) => (
              <div key={group} className="space-y-1">
                <div className="flex items-center gap-2 px-1 pb-1 pt-2">
                  <span aria-hidden="true" className="nav-group-dot" />
                  <span className="text-xs font-bold tracking-[0.14em] text-[var(--studio-muted)]">
                    {group}
                  </span>
                  <span aria-hidden="true" className="h-px flex-1 bg-[var(--studio-border)]" />
                </div>
                {primaryNavItems.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon;
              const isActive = activePrimaryView === item.view;
              const staggerIndex = navStaggerIndex++;
              return (
                <motion.button
                  key={item.view}
                  type="button"
                  onClick={() => onNavigate(item.view)}
                  aria-current={isActive ? 'page' : undefined}
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={reduceMotion ? { duration: 0 } : { delay: staggerIndex * 0.035, duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  whileTap={reduceMotion ? undefined : { scale: 0.975 }}
                  style={{ '--nav-a': item.hue?.[0] ?? '#9D8EF3', '--nav-b': item.hue?.[1] ?? '#7438FF' } as CSSProperties}
                  className={cx(
                    'nav-item group flex min-h-[52px] w-full items-center gap-3 px-3 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--studio-signal,#9D8EF3)]',
                    isActive ? 'nav-item-active text-[var(--studio-text)]' : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]',
                  )}
                >
                  {isActive && !reduceMotion ? (
                    <motion.span layoutId="nav-dock-glow" aria-hidden="true" className="nav-dock-glow" transition={{ type: 'spring', stiffness: 380, damping: 32 }} />
                  ) : null}
                  <span className="nav-chip" aria-hidden="true">
                    <Icon className="relative z-[1] h-6 w-6" strokeWidth={1.7} frame active={isActive} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[15px] font-bold tracking-wide text-[var(--studio-text)]">{item.label}</span>
                        {isActive ? (
                          <span aria-hidden="true" className="nav-live-dot" />
                        ) : null}
                      </span>
                      <span className="nav-badge">{item.countLabel}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-xs leading-5 text-[var(--studio-muted)]">
                      {item.description}
                    </span>
                  </span>
                </motion.button>
                );
                })}
              </div>
            ))}
          </div>
        </StudioPanel>
      </div>

      <div className="mt-auto px-4 py-4">
        <StudioPanel className="space-y-4 p-4" tone="soft">
          <div className="theme-toggle">
            <button
              onClick={() => onThemeModeChange('light')}
              className={cx('theme-toggle-button', themeMode === 'light' && 'active')}
              type="button"
            >
              <TechIcon name="sunTech" className="h-3.5 w-3.5" />
              Light
            </button>
            <button
              onClick={() => onThemeModeChange('dark')}
              className={cx('theme-toggle-button', themeMode === 'dark' && 'active')}
              type="button"
            >
              <TechIcon name="moonTech" className="h-3.5 w-3.5" />
              Dark
            </button>
          </div>

          <button type="button" onClick={onOpenApiConfig} className="studio-button studio-button-secondary w-full justify-between">
            <span className="flex items-center gap-2">
              API 配置
              {isMockModeEnabled ? (
                <span className="rounded-full border border-[color-mix(in_srgb,var(--studio-mist,#A3BED0)_36%,transparent)] bg-[color-mix(in_srgb,var(--studio-fjord,#3A617E)_22%,transparent)] px-2 py-0.5 text-[10px] font-semibold text-[var(--studio-text)]">
                  MOCK
                </span>
              ) : null}
            </span>
            <TechIcon name="gearApi" className="h-4 w-4 text-[var(--studio-dim)]" />
          </button>

          <button
            type="button"
            onClick={handleOpenFramePrice}
            className="studio-button studio-button-secondary w-full justify-between"
            title="前往帧算 FramePrice 对比主流视频模型价格与实拍效果"
          >
            <span className="flex items-center gap-2">
              <img src="./assets/frameprice_logo.svg" alt="" className="h-4 w-4 rounded-[4px]" />
              帧算 · 模型比价
            </span>
            <TechIcon name="arrowNE" className="h-4 w-4 text-[var(--studio-dim)]" />
          </button>

          <details>
            <summary className="cursor-pointer rounded-xl px-3 py-2 text-sm font-semibold text-[var(--studio-text)]">开源视频工具</summary>
            <div className="space-y-1">
              {VIDEO_TOOLS.map(tool => (
                <button key={tool.name} type="button" onClick={() => void openExternalUrl(tool.url)}
                  className="studio-button studio-button-secondary w-full justify-between" title={`打开 ${tool.name} 官网`}>
                  <span>{tool.purpose} · {tool.name}</span>
                  <TechIcon name="arrowNE" className="h-4 w-4 shrink-0" />
                </button>
              ))}
            </div>
          </details>
          <p className="px-1 text-center text-[10px] leading-4 text-[var(--studio-dim)]">
            OneFlow · 基于开源项目{' '}
            <button
              type="button"
              onClick={() => void openExternalUrl('https://github.com/lazygunner/Tapdance')}
              className="underline decoration-dotted underline-offset-2 hover:text-[var(--studio-muted)]"
            >
              Tapdance
            </button>{' '}
            二次开发
          </p>
        </StudioPanel>
      </div>
    </aside>
  );
}

type AppChromeBarProps = {
  version: string;
};

export function AppChromeBar({ version }: AppChromeBarProps) {
  return (
    <header className="app-chrome shrink-0">
      <div className="app-chrome__title-wrap">
        <span className="app-chrome__title">OneFlow</span>
        <span className="app-chrome__version">{version}</span>
      </div>
    </header>
  );
}

type ProjectDetailHeaderProps = {
  project: Project;
  activeView: WorkspaceView;
  onGoHome: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onProjectNameChange: (value: string) => void;
  onProjectGroupNameChange: (value: string) => void;
  pageEyebrow?: string;
  pageTitle?: string;
  pageDescription?: ReactNode;
  pageActions?: ReactNode;
};

export function ProjectDetailHeader({
  project,
  activeView,
  onGoHome,
  onSelectView,
  onProjectNameChange,
  onProjectGroupNameChange,
  pageEyebrow,
  pageTitle,
  pageDescription,
  pageActions,
}: ProjectDetailHeaderProps) {
  const workspaceProjectType = getWorkspaceProjectType(project.projectType);
  const projectMeta = PROJECT_META[workspaceProjectType];
  const ProjectIcon = projectMeta.icon;
  const navItems = NAV_ITEMS_BY_PROJECT[workspaceProjectType];
  const activeIndex = navItems.findIndex((item) => item.view === activeView);

  if (workspaceProjectType === 'fast-video' || workspaceProjectType === 'video-edit') {
    return (
      <StudioPanel className="p-3" tone="soft">
        <div className="flex flex-wrap items-center gap-2 xl:flex-nowrap">
          <button type="button" onClick={onGoHome} className="studio-button studio-button-secondary shrink-0 px-3 py-1.5 text-xs">
            <TechIcon name="arrowWest" className="h-3.5 w-3.5" />
            返回
          </button>

          <div className={cx('inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium', projectMeta.chipClassName)}>
            <ProjectIcon className="h-3.5 w-3.5" />
            {projectMeta.eyebrow}
          </div>

          <div className="min-w-0 flex-1 overflow-x-auto">
            <div className="flex min-w-max items-center gap-0">
              {navItems.map((item, index) => {
                const Icon = item.icon;
                const isDisabled = isNavItemDisabled(project, item.view);
                const isActive = activeView === item.view;
                const isCompleted = !isDisabled && activeIndex > index;
                const circleClassName = isDisabled
                  ? 'border-[var(--studio-border)] bg-transparent text-[var(--studio-dim)]'
                  : isActive
                    ? projectMeta.chipClassName
                    : isCompleted
                      ? 'border-white/12 bg-white/8 text-[var(--studio-text)]'
                      : 'border-[var(--studio-border)] bg-transparent text-[var(--studio-muted)]';
                const itemClassName = isDisabled
                  ? 'cursor-not-allowed opacity-50'
                  : isActive
                    ? 'text-[var(--studio-text)]'
                    : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]';
                const connectorClassName = isCompleted
                  ? projectMeta.completedLineClassName
                  : 'bg-[var(--studio-border-strong)]';

                return (
                  <div key={item.view} className="flex items-center">
                    <button
                      type="button"
                      onClick={() => onSelectView(item.view)}
                      disabled={isDisabled}
                      className={cx('flex items-center gap-2 rounded-xl px-1.5 py-1 text-left text-xs font-medium transition-colors', itemClassName)}
                    >
                      <span className={cx('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors', circleClassName)}>
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="whitespace-nowrap">{item.label}</span>
                    </button>
                    {index < navItems.length - 1 ? (
                      <span className={cx('mx-1.5 h-[2px] w-6 shrink-0 rounded-full transition-colors', connectorClassName)} />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          {pageActions ? <div className="ml-auto flex shrink-0 flex-wrap items-center justify-end gap-2">{pageActions}</div> : null}
        </div>
      </StudioPanel>
    );
  }

  return (
    <StudioPanel className="space-y-4 p-4" tone="soft">
      <div className="flex flex-wrap items-center gap-3 xl:flex-nowrap">
        <button type="button" onClick={onGoHome} className="studio-button studio-button-secondary shrink-0 px-4 py-3">
          <TechIcon name="arrowWest" className="h-4 w-4" />
          返回首页
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-3 xl:gap-4">
          <div className={cx('inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium', projectMeta.chipClassName)}>
            <ProjectIcon className="h-3.5 w-3.5" />
            {projectMeta.eyebrow}
          </div>
          <div className="min-w-0 flex items-center gap-2">
            <span className="truncate text-sm font-semibold text-[var(--studio-text)]">{projectMeta.label}</span>
            <span className="hidden text-sm text-[var(--studio-dim)] 2xl:inline">{projectMeta.subtitle}</span>
          </div>

          {pageTitle ? (
            <div className="min-w-0 border-l border-[var(--studio-border)] pl-4">
              {pageEyebrow ? (
                <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[var(--studio-dim)]">
                  {pageEyebrow}
                </div>
              ) : null}
              <div className="mt-1 flex min-w-0 items-center gap-2">
                <span className="truncate text-base font-semibold text-[var(--studio-text)]">{pageTitle}</span>
                {pageDescription ? (
                  <span className="hidden truncate text-sm text-[var(--studio-muted)] xl:inline">{pageDescription}</span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-3 xl:w-auto">
          <label className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-field)] px-3 py-2 md:w-[15rem] xl:w-[14rem]">
            <span className="shrink-0 text-[11px] uppercase tracking-[0.22em] text-[var(--studio-dim)]">项目</span>
            <input
              value={project.name}
              onChange={(event) => onProjectNameChange(event.target.value)}
              placeholder="项目名称"
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-[var(--studio-text)] outline-none placeholder:text-[var(--studio-dim)]"
            />
          </label>

          <label className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--studio-border)] bg-[var(--studio-field)] px-3 py-2 md:w-[15rem] xl:w-[14rem]">
            <span className="shrink-0 text-[11px] uppercase tracking-[0.22em] text-[var(--studio-dim)]">分组</span>
            <input
              value={project.groupName || ''}
              onChange={(event) => onProjectGroupNameChange(event.target.value)}
              placeholder="分组名称"
              className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-[var(--studio-text)] outline-none placeholder:text-[var(--studio-dim)]"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div className="min-w-0 flex flex-1 items-center gap-4 overflow-x-auto">
          <div className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.24em] text-[var(--studio-dim)]">
            工作流 / Workflow
          </div>
          <div className="flex min-w-max items-center gap-0 pb-1">
            {navItems.map((item, index) => {
              const Icon = item.icon;
              const isDisabled = isNavItemDisabled(project, item.view);
              const isActive = activeView === item.view;
              const isCompleted = !isDisabled && activeIndex > index;
              const circleClassName = isDisabled
                ? 'border-[var(--studio-border)] bg-transparent text-[var(--studio-dim)]'
                : isActive
                  ? projectMeta.chipClassName
                  : isCompleted
                    ? 'border-white/12 bg-white/8 text-[var(--studio-text)]'
                    : 'border-[var(--studio-border)] bg-transparent text-[var(--studio-muted)]';
              const itemClassName = isDisabled
                ? 'cursor-not-allowed opacity-50'
                : isActive
                  ? 'text-[var(--studio-text)]'
                  : 'text-[var(--studio-muted)] hover:text-[var(--studio-text)]';
              const connectorClassName = isCompleted
                ? projectMeta.completedLineClassName
                : 'bg-[var(--studio-border-strong)]';

              return (
                <div key={item.view} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => onSelectView(item.view)}
                    disabled={isDisabled}
                    className={cx('flex items-center gap-3 rounded-2xl px-2 py-2 text-left text-sm font-medium transition-colors', itemClassName)}
                  >
                    <span className={cx('inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors', circleClassName)}>
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                  {index < navItems.length - 1 ? (
                    <span className={cx('mx-2 h-[2px] w-9 shrink-0 rounded-full transition-colors', connectorClassName)} />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
        {pageActions ? <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">{pageActions}</div> : null}
      </div>
    </StudioPanel>
  );
}

type HomeWorkspaceProps = {
  projects: Project[];
  projectGroups: ProjectGroupSummary[];
  themeMode: WorkspaceThemeMode;
  homeViewMode: WorkspaceHomeViewMode;
  setHomeViewMode: Dispatch<SetStateAction<WorkspaceHomeViewMode>>;
  createProjectDraft: WorkspaceCreateProjectDraft | null;
  setCreateProjectDraft: Dispatch<SetStateAction<WorkspaceCreateProjectDraft | null>>;
  startNewProject: (projectType: ProjectType) => void;
  confirmCreateProject: () => void;
  openGroupDetail: (groupId: string) => void;
  renderProjectCard: (project: Project) => ReactNode;
};

const HOME_ENTRY_TYPES: SupportedWorkspaceProjectType[] = ['infinite-canvas', 'fast-video', 'video-edit', 'creative-video'];

type HomeTelemetryTone = 'sky' | 'violet' | 'emerald' | 'amber';

const HOME_TELEMETRY_TONE_CLASS_NAMES: Record<HomeTelemetryTone, {
  icon: string;
}> = {
  sky: {
    icon: 'border-white/[0.12] bg-white/[0.04] text-[var(--studio-muted)]',
  },
  violet: {
    icon: 'border-violet-400/25 bg-violet-400/10 text-violet-200',
  },
  emerald: {
    icon: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200',
  },
  amber: {
    icon: 'border-white/[0.12] bg-white/[0.04] text-[var(--studio-muted)]',
  },
};

function clampPercent(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

function formatTelemetryTokenCount(tokenCount: number) {
  const safeTokenCount = Math.max(0, tokenCount);
  if (safeTokenCount >= 1_000_000) {
    return `${(safeTokenCount / 1_000_000).toFixed(2).replace(/\.00$/u, '')}M`;
  }
  if (safeTokenCount >= 1_000) {
    return `${(safeTokenCount / 1_000).toFixed(1).replace(/\.0$/u, '')}K`;
  }
  return `${Math.round(safeTokenCount)}`;
}

function formatTelemetryCny(amount: number) {
  const safeAmount = Math.max(0, amount);
  if (safeAmount >= 1) {
    return `¥${safeAmount.toFixed(2).replace(/\.00$/u, '').replace(/(\.\d*?[1-9])0+$/u, '$1')}`;
  }
  return `¥${safeAmount.toFixed(4).replace(/\.?0+$/u, '') || '0'}`;
}

function formatTelemetryDuration(durationMs: number) {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${seconds}s`;
}

function HomeTelemetryMetric({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: TechIconComponent;
  tone: HomeTelemetryTone;
}) {
  const toneClassNames = HOME_TELEMETRY_TONE_CLASS_NAMES[tone];

  return (
    <div className="min-w-0 px-3 py-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--studio-dim)]" title={label}>
          {label}
        </div>
        <span className={cx('inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border', toneClassNames.icon)}>
          <Icon className="h-3.5 w-3.5" />
        </span>
      </div>
      <div className="mt-2 truncate text-xl font-semibold leading-none text-[var(--studio-text)]" title={value}>
        {value}
      </div>
    </div>
  );
}

function HomeTelemetryDashboard({ stats }: { stats: WorkspaceTelemetryStats }) {
  const visibleTokens = stats.usedEstimatedTokens > 0 ? stats.usedEstimatedTokens : stats.totalEstimatedTokens;
  const visibleCost = stats.usedEstimatedCostCny > 0 ? stats.usedEstimatedCostCny : stats.totalEstimatedCostCny;
  const completionPercent = clampPercent(stats.completionRate * 100);

  return (
    <div className="min-w-[min(100%,42rem)] max-w-[42rem] rounded-2xl border border-[var(--studio-border)] bg-[linear-gradient(135deg,rgba(255,255,255,0.085),rgba(255,255,255,0.025))] px-3 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl">
      <div className="grid grid-cols-1 divide-y divide-[var(--studio-border)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
        <HomeTelemetryMetric
          label="项目 / 分组"
          value={`${stats.projectCount} / ${stats.groupCount}`}
          icon={techIcon('database')}
          tone="sky"
        />
        <HomeTelemetryMetric
          label="Token 用量"
          value={formatTelemetryTokenCount(visibleTokens)}
          icon={techIcon('pulse')}
          tone="violet"
        />
        <HomeTelemetryMetric
          label="消耗金额"
          value={formatTelemetryCny(visibleCost)}
          icon={techIcon('coins')}
          tone="emerald"
        />
        <HomeTelemetryMetric
          label="生成时间"
          value={formatTelemetryDuration(stats.totalGenerationMs)}
          icon={techIcon('timer')}
          tone="amber"
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[var(--studio-border)] px-3 pt-3 text-[11px] text-[var(--studio-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <TechIcon name="videoCam" className="h-3.5 w-3.5 text-[var(--studio-muted)]" />
          视频产物 {stats.generatedVideoCount}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TechIcon name="pixel" className="h-3.5 w-3.5 text-emerald-300" />
          图片资产 {stats.generatedImageCount}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TechIcon name="pulse" className="h-3.5 w-3.5 text-[var(--studio-muted)]" />
          进行中 {stats.activeFastTaskCount}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TechIcon name="gauge" className="h-3.5 w-3.5 text-violet-300" />
          完成率 {Math.round(completionPercent)}%
        </span>
      </div>
    </div>
  );
}

export function HomeWorkspace({
  projects,
  projectGroups,
  themeMode,
  homeViewMode,
  setHomeViewMode,
  createProjectDraft,
  setCreateProjectDraft,
  startNewProject,
  confirmCreateProject,
  openGroupDetail,
  renderProjectCard,
}: HomeWorkspaceProps) {
  const hasExistingGroups = projectGroups.length > 0;
  const createProjectMeta = createProjectDraft ? PROJECT_META[getWorkspaceProjectType(createProjectDraft.projectType)] : null;
  const CreateProjectIcon = createProjectMeta?.icon;
  const selectedExistingGroup = createProjectDraft
    ? projectGroups.find((group) => group.id === createProjectDraft.existingGroupId) || projectGroups[0] || null
    : null;
  const optionIconClass = themeMode === 'light'
    ? 'border-[rgba(110,124,145,0.16)] bg-white text-[var(--studio-text)] shadow-[0_10px_24px_rgba(148,163,184,0.14)]'
    : 'border-white/10 bg-white/8 text-[var(--studio-text)]';
  const modalGhostHoverClass = themeMode === 'light'
    ? 'hover:bg-[rgba(255,255,255,0.86)]'
    : 'hover:bg-white/6';
  const telemetryStats = buildWorkspaceTelemetry(projects, projectGroups.length);

  return (
    <StudioPage className="studio-page-wide">
      <StudioPageHeader
        eyebrow="Workspace Overview"
        title="视频制作"
        actions={<HomeTelemetryDashboard stats={telemetryStats} />}
      />

      <div className="mt-8">
        <StudioPanel className="space-y-5 p-6">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="studio-eyebrow">Create Project</div>
              <h2 className="mt-2 text-2xl font-semibold text-[var(--studio-text)]">开始一个视频项目</h2>

            </div>
            <div className="studio-segmented">
              <button
                type="button"
                onClick={() => setHomeViewMode('projects')}
                className={cx('studio-segmented-button', homeViewMode === 'projects' && 'active')}
              >
                <TechIcon name="matrix" className="h-3.5 w-3.5" />
                项目视图
              </button>
              <button
                type="button"
                onClick={() => setHomeViewMode('groups')}
                className={cx('studio-segmented-button', homeViewMode === 'groups' && 'active')}
              >
                <TechIcon name="canvasNodes" className="h-3.5 w-3.5" />
                分组视图
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {HOME_ENTRY_TYPES.map((projectType) => {
              const meta = PROJECT_META[projectType];
              const Icon = meta.icon;
              const copy = HOME_ENTRY_COPY[projectType];
              const hasCornerBadge = Boolean(copy.cornerBadge);

              return (
                <button
                  key={projectType}
                  type="button"
                  onClick={() => startNewProject(projectType)}
                  className="group relative overflow-hidden rounded-[1rem] border border-white/[0.08] bg-white/[0.02] p-6 text-left transition-colors duration-200 ease-out hover:border-white/[0.16] hover:bg-white/[0.04]"
                >
                  {copy.cornerBadge ? (
                    <div className={cx(
                      'absolute right-[-2.35rem] top-4 z-20 w-32 rotate-45 border py-1 text-center text-[11px] font-semibold',
                      projectType === 'fast-video'
                        ? 'border-[var(--studio-accent-indigo-border)] bg-[var(--studio-accent-indigo-bg)] text-[var(--studio-accent-indigo-text)]'
                        : projectType === 'video-edit'
                          ? 'border-[var(--studio-accent-indigo-border)] bg-[var(--studio-accent-indigo-bg)] text-[var(--studio-accent-indigo-text)]'
                        : 'border-white/30 bg-zinc-100 text-zinc-950',
                    )}>
                      {copy.cornerBadge}
                    </div>
                  ) : null}

                  <div className="relative flex items-start justify-between gap-4">
                    <div>
                      <div className={cx('inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium', meta.chipClassName)}>
                        <Icon className="h-3.5 w-3.5" />
                        {meta.label}
                      </div>
                      <h3 className="mt-5 text-2xl font-semibold text-[var(--studio-text)]">{copy.title}</h3>
                      <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--studio-muted)]">
                        {copy.description}
                      </p>
                    </div>
                    <div className={cx(
                      'flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/8 text-white',
                      hasCornerBadge && 'mt-10',
                    )}>
                      <TechIcon name="plusNode" className="h-5 w-5 transition-transform duration-300 group-hover:scale-110" />
                    </div>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => void openExternalUrl(FRAMEPRICE_WEBSITE_URL)}
              className="group relative overflow-hidden rounded-[1rem] border border-white/[0.08] bg-white/[0.02] p-6 text-left transition-colors duration-200 ease-out hover:border-white/[0.16] hover:bg-white/[0.04]"
            >
              <div className="absolute right-[-2.35rem] top-4 z-20 w-32 rotate-45 border border-[color-mix(in_srgb,var(--studio-mist,#A3BED0)_30%,transparent)] bg-[#0F1F2E] py-1 text-center text-[11px] font-semibold text-[var(--studio-foam,#EDF3F7)]">
                比价
              </div>

              <div className="relative flex items-start justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium studio-accent-chip-amber">
                    <img src="./assets/frameprice_logo.svg" alt="" className="h-3.5 w-3.5 rounded-[3px]" />
                    帧算 FramePrice
                  </div>
                  <h3 className="mt-5 text-2xl font-semibold text-[var(--studio-text)]">视频模型价格与实拍对比</h3>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--studio-muted)]">
                    实时对比 Seedance、可灵、万相、MiniMax、Veo 等主流视频与生图模型官方单价、三方折扣与同 Prompt 实拍效果。
                  </p>
                </div>
                <div className="mt-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/8 text-white">
                  <TechIcon name="arrowNE" className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </div>
            </button>
          </div>
        </StudioPanel>
      </div>

      <StudioModal
        open={Boolean(createProjectDraft)}
        onClose={() => setCreateProjectDraft(null)}
        themeMode={themeMode}
        className="max-w-[44rem]"
      >
        {createProjectDraft && createProjectMeta && CreateProjectIcon ? (
          <div className="relative">
            <div className="relative p-6 md:p-8">
              <div className="flex items-start justify-between gap-5">
                <div className="max-w-xl">
                  <div className="studio-eyebrow">Project Setup</div>
                  <div className={cx('mt-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium', createProjectMeta.chipClassName)}>
                    <CreateProjectIcon className="h-3.5 w-3.5" />
                    {createProjectMeta.label}
                  </div>
                  <h3 className="mt-5 text-[2.55rem] leading-[0.96] font-semibold tracking-[-0.05em] text-[var(--studio-text)]">
                    创建 {createProjectMeta.label} 项目
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setCreateProjectDraft(null)}
                  className={cx(
                    'inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[var(--studio-border)] bg-white/6 text-[var(--studio-muted)] transition-colors hover:border-[var(--studio-border-strong)] hover:text-[var(--studio-text)]',
                    modalGhostHoverClass,
                  )}
                  aria-label="关闭"
                >
                  <TechIcon name="closeX" className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-7 max-w-[39rem] space-y-5">
                <div className="space-y-2.5">
                  <span className="text-sm font-medium text-[var(--studio-muted)]">项目名称</span>
                  <input
                    value={createProjectDraft.projectName}
                    onChange={(event) => setCreateProjectDraft((prev) => (prev ? { ...prev, projectName: event.target.value } : prev))}
                    placeholder="未命名项目"
                    className="studio-input"
                    autoFocus
                  />
                </div>

                <div className="space-y-0.5">
                  <div>
                    <span className="text-sm font-medium text-[var(--studio-muted)]">分组方式</span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => hasExistingGroups && setCreateProjectDraft((prev) => (
                        prev
                          ? {
                            ...prev,
                            groupMode: 'existing',
                            existingGroupId: prev.existingGroupId || projectGroups[0]?.id || '',
                          }
                          : prev
                      ))}
                      disabled={!hasExistingGroups}
                      className={cx(
                        'group rounded-[1.4rem] border p-4 text-left transition-all duration-200',
                        createProjectDraft.groupMode === 'existing'
                          ? 'border-white/[0.2] bg-white/[0.06]'
                          : 'border-[var(--studio-border)] bg-[var(--studio-field)] hover:border-[var(--studio-border-strong)]',
                        createProjectDraft.groupMode !== 'existing' && modalGhostHoverClass,
                        !hasExistingGroups && 'cursor-not-allowed opacity-50 hover:border-[var(--studio-border)] hover:bg-[var(--studio-field)]',
                      )}
                    >
                      <div className="flex items-start justify-between gap-3.5">
                        <div className="flex items-center gap-3.5">
                          <div className={cx('flex h-11 w-11 items-center justify-center rounded-2xl border', optionIconClass)}>
                            <TechIcon name="canvasNodes" className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[var(--studio-text)]">加入已有分组</div>
                            {hasExistingGroups ? (
                              <div className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
                                {selectedExistingGroup ? selectedExistingGroup.name : '选择一个已有分组'}
                              </div>
                            ) : (
                              <div className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
                                当前还没有可加入的分组
                              </div>
                            )}
                          </div>
                        </div>
                        {createProjectDraft.groupMode === 'existing' ? (
                          <span className="studio-chip">默认</span>
                        ) : null}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCreateProjectDraft((prev) => (prev ? { ...prev, groupMode: 'new' } : prev))}
                      className={cx(
                        'group rounded-[1.4rem] border p-4 text-left transition-all duration-200',
                        createProjectDraft.groupMode === 'new'
                          ? 'border-white/[0.2] bg-white/[0.06]'
                          : 'border-[var(--studio-border)] bg-[var(--studio-field)] hover:border-[var(--studio-border-strong)]',
                        createProjectDraft.groupMode !== 'new' && modalGhostHoverClass,
                      )}
                    >
                      <div className="flex items-start justify-between gap-3.5">
                        <div className="flex items-center gap-3.5">
                          <div className={cx('flex h-11 w-11 items-center justify-center rounded-2xl border', optionIconClass)}>
                            <TechIcon name="plusNode" className="h-4 w-4" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[var(--studio-text)]">新建分组</div>
                            <div className="mt-1 text-xs leading-5 text-[var(--studio-muted)]">
                              为这个项目创建一个新的分组入口，后续再在分组视图中统一管理。
                            </div>
                          </div>
                        </div>
                        {createProjectDraft.groupMode === 'new' ? (
                          <span className="studio-chip">当前</span>
                        ) : null}
                      </div>
                    </button>
                  </div>
                </div>

                {createProjectDraft.groupMode === 'existing' ? (
                  <label className="space-y-2.5">
                    <span className="text-sm font-medium text-[var(--studio-muted)]">选择已有分组</span>
                    <StudioSelect
                      value={createProjectDraft.existingGroupId || projectGroups[0]?.id || ''}
                      onChange={(event) => setCreateProjectDraft((prev) => (prev ? { ...prev, existingGroupId: event.target.value } : prev))}
                      className="studio-select"
                    >
                      {projectGroups.map((group) => (
                        <option key={group.id} value={group.id}>
                          {group.name}（{group.projects.length} 个项目）
                        </option>
                      ))}
                    </StudioSelect>
                  </label>
                ) : (
                  <label className="space-y-2.5">
                    <span className="text-sm font-medium text-[var(--studio-muted)]">新分组名称</span>
                    <input
                      value={createProjectDraft.newGroupName}
                      onChange={(event) => setCreateProjectDraft((prev) => (prev ? { ...prev, newGroupName: event.target.value } : prev))}
                      placeholder="新分组 1"
                      className="studio-input"
                    />
                    <p className="text-xs leading-5 text-[var(--studio-dim)]">
                      创建后项目会自动放进这个新分组中，便于后续按主题或客户管理。
                    </p>
                  </label>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-3 border-t border-[var(--studio-border)] px-6 py-4 md:px-8">
              <button type="button" onClick={() => setCreateProjectDraft(null)} className="studio-button studio-button-secondary">
                取消
              </button>
              <button type="button" onClick={confirmCreateProject} className="studio-button studio-button-primary">
                创建项目
              </button>
            </div>
          </div>
        ) : null}
      </StudioModal>

      {projects.length === 0 ? (
        <StudioPanel className="mt-6 px-8 py-16 text-center" tone="soft">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/8 text-white">
            <TechIcon name="storyboard" className="h-6 w-6" />
          </div>
          <h3 className="mt-5 text-xl font-semibold text-[var(--studio-text)]">还没有项目</h3>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-[var(--studio-muted)]">
            先从上方创建一个视频制作项目，后续所有图片和视频会自动汇总到资产库。
          </p>
        </StudioPanel>
      ) : homeViewMode === 'projects' ? (
        <div className="mt-8 space-y-8">
          {projectGroups.map((group) => (
            <section key={group.id} className="space-y-4">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex min-w-0 items-center gap-3">
                  <h3 className="min-w-0 truncate text-xl font-semibold text-[var(--studio-text)]" title={group.name}>
                    {group.name}
                  </h3>
                  <span className="inline-flex min-w-[6.75rem] shrink-0 items-center justify-center rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3 py-1 text-sm font-medium text-[var(--studio-muted)] whitespace-nowrap">
                    {group.projects.length} 个项目
                  </span>
                </div>
                <button type="button" onClick={() => openGroupDetail(group.id)} className="studio-button studio-button-secondary">
                  查看分组详情
                </button>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                {group.projects.map((project) => renderProjectCard(project))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projectGroups.map((group) => (
            <button
              key={group.id}
              type="button"
              onClick={() => openGroupDetail(group.id)}
              className="text-left"
            >
              <StudioPanel className="h-full space-y-4 p-5 transition-transform duration-300 hover:-translate-y-0.5">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1 truncate text-lg font-semibold text-[var(--studio-text)]" title={group.name}>
                    {group.name}
                  </div>
                  <div className="inline-flex shrink-0 items-center rounded-full border border-[var(--studio-border)] bg-[var(--studio-surface-soft)] px-3 py-1 text-xs font-medium text-[var(--studio-muted)] whitespace-nowrap">
                    {group.projects.length} 个项目
                  </div>
                </div>

                {group.previewImages.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2">
                    {group.previewImages.map((imageUrl, index) => (
                      <div key={`${group.id}-${index}`} className="overflow-hidden rounded-2xl border border-[var(--studio-border)] bg-[rgba(15,31,46,0.12)] aspect-video">
                        <img src={imageUrl} alt={`${group.name}-${index + 1}`} className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 4 }, (_, index) => (
                      <div key={`${group.id}-placeholder-${index}`} className="flex aspect-video items-center justify-center rounded-2xl border border-dashed border-[var(--studio-border)] bg-[rgba(15,31,46,0.12)] text-[10px] text-[var(--studio-dim)]">
                        暂无截图
                      </div>
                    ))}
                  </div>
                )}

                <div className="inline-flex items-center gap-2 text-sm text-[var(--studio-text)]">
                  <TechIcon name="canvasNodes" className="h-4 w-4 text-[var(--studio-muted)]" />
                  进入分组详情
                </div>
              </StudioPanel>
            </button>
          ))}
        </div>
      )}
    </StudioPage>
  );
}

type GroupDetailWorkspaceProps = {
  selectedGroupId: string | null;
  projectGroups: ProjectGroupSummary[];
  projects: Project[];
  updateGroupName: (groupId: string, value: string) => void;
  onBack: () => void;
  onPreviewImage: (url: string) => void;
  renderProjectCard: (project: Project) => ReactNode;
};

export function GroupDetailWorkspace({
  selectedGroupId,
  projectGroups,
  projects,
  updateGroupName,
  onBack,
  onPreviewImage,
  renderProjectCard,
}: GroupDetailWorkspaceProps) {
  const selectedGroup = projectGroups.find((group) => group.id === selectedGroupId);

  if (!selectedGroup) {
    return (
      <StudioPage>
        <StudioPanel className="px-8 py-12 text-center">
          <h2 className="text-2xl font-semibold text-[var(--studio-text)]">分组不存在</h2>
          <p className="mt-3 text-sm text-[var(--studio-muted)]">该分组可能已被删除，或者当前状态还未同步。</p>
          <button type="button" onClick={onBack} className="studio-button studio-button-secondary mt-6">
            返回分组视图
          </button>
        </StudioPanel>
      </StudioPage>
    );
  }

  const selectedGroupImages = getProjectGroupImageAssets(selectedGroup.id, projects);

  return (
    <StudioPage className="studio-page-wide">
      <StudioPageHeader
        eyebrow="Group Detail"
        title={selectedGroup.name}
        description={(
          <p>
            这个分组页被整理成两个层级：上面只展示分组状态与图片资产，下面列出组内项目，继续进入各自流程。
          </p>
        )}
        actions={(
          <>
            <StudioMetricCard label="组内项目" value={selectedGroup.projects.length} detail="点击项目卡片继续流程" />
            <StudioMetricCard label="已生成图片" value={selectedGroupImages.length} detail="来自资产、分镜与极速图像" />
          </>
        )}
      />

      <div className="mt-6 flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <button type="button" onClick={onBack} className="studio-button studio-button-secondary">
            返回分组视图
          </button>
          <input
            value={selectedGroup.name}
            onChange={(event) => updateGroupName(selectedGroup.id, event.target.value)}
            className="studio-inline-input min-w-[14rem]"
          />
        </div>
        <span className="studio-chip">{selectedGroup.projects.length} 个项目</span>
      </div>

      {selectedGroup.previewImages.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {selectedGroup.previewImages.map((imageUrl, index) => (
            <button
              key={`${selectedGroup.id}-detail-${index}`}
              type="button"
              onClick={() => onPreviewImage(imageUrl)}
              className="overflow-hidden rounded-[1.4rem] border border-[var(--studio-border)] bg-[rgba(15,31,46,0.12)] text-left shadow-[0_18px_40px_rgba(2,6,23,0.14)]"
            >
              <img src={imageUrl} alt={`${selectedGroup.name}-${index + 1}`} className="aspect-video h-full w-full object-cover" />
            </button>
          ))}
        </div>
      ) : null}

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <StudioPanel className="p-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="studio-eyebrow">Generated Assets</div>
              <h3 className="mt-2 text-xl font-semibold text-[var(--studio-text)]">分组图片资产</h3>
            </div>
            <span className="text-xs text-[var(--studio-dim)]">{selectedGroupImages.length} 张可预览图片</span>
          </div>

          {selectedGroupImages.length > 0 ? (
            <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {selectedGroupImages.map((image) => (
                <button
                  key={image.id}
                  type="button"
                  onClick={() => onPreviewImage(image.imageUrl)}
                  className="overflow-hidden rounded-[1.35rem] border border-[var(--studio-border)] bg-[rgba(15,31,46,0.12)] text-left transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <div className="aspect-square overflow-hidden bg-[rgba(15,31,46,0.12)]">
                    <img src={image.imageUrl} alt={image.title} className="h-full w-full object-cover" />
                  </div>
                  <div className="space-y-1 p-3">
                    <div className="text-[11px] text-[var(--studio-dim)]">{image.projectName}</div>
                    <div className="text-sm font-medium text-[var(--studio-text)] line-clamp-2">{image.title}</div>
                    <div className="text-[11px] text-[var(--studio-muted)]">{image.sourceLabel}</div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-[1.4rem] border border-dashed border-[var(--studio-border)] bg-[rgba(15,31,46,0.08)] px-6 py-12 text-center text-sm text-[var(--studio-muted)]">
              当前分组还没有已生成图片。
            </div>
          )}
        </StudioPanel>

        <StudioPanel className="space-y-4 p-6" tone="soft">
          <div className="studio-eyebrow">Reading Order</div>
          <h3 className="text-xl font-semibold text-[var(--studio-text)]">页面信息结构</h3>
          <ul className="space-y-3 text-sm leading-6 text-[var(--studio-muted)]">
            <li>先看分组头部，确认数量和代表性画面。</li>
            <li>再看组内图片资产，横向检查风格连续性。</li>
            <li>最后进入单个项目，继续各自的生成流程。</li>
          </ul>
        </StudioPanel>
      </div>

      <div className="mt-8">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="studio-eyebrow">Projects In Group</div>
            <h3 className="mt-2 text-xl font-semibold text-[var(--studio-text)]">组内项目</h3>
          </div>
          <span className="text-xs text-[var(--studio-dim)]">点击卡片继续对应流程</span>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {selectedGroup.projects.map((project) => renderProjectCard(project))}
        </div>
      </div>
    </StudioPage>
  );
}
