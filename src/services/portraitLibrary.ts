import { buildSeedanceBridgeRequestUrl } from './seedanceBridgeUrl.ts';
import { loadPersistedAppState, savePersistedAppState, usesHostedStorage } from '../features/app/services/appStateStore.ts';

export type PortraitLibraryConfig = {
  rootPath: string;
  configured: boolean;
};

export type RealPortraitLibraryAsset = {
  id: string;
  description: string;
  assetId: string;
  imageUrl: string;
  groupId?: string;
  projectName?: string;
  status?: string;
  sourceUrl?: string;
  createdAt: string;
  updatedAt?: string;
};

export type SeedreamGeneratedPortraitAsset = {
  id: string;
  description: string;
  model: string;
  prompt: string;
  expandedPrompt: string;
  imageUrl: string;
  createdAt: string;
};

export type VirtualPortraitLibraryAsset = {
  id: string;
  description: string;
  assetId: string;
  imageUrl: string;
  groupId: string;
  groupName: string;
  projectName: string;
  status: string;
  sourceUrl: string;
  createdAt: string;
  updatedAt: string;
};

const REAL_PORTRAIT_LIBRARY_STATE_KEY = 'portraitLibrary.realAssets';
const VIRTUAL_PORTRAIT_LIBRARY_STATE_KEY = 'portraitLibrary.virtualAssets';
const SEEDREAM_GENERATED_PORTRAIT_LIBRARY_STATE_KEY = 'portraitLibrary.seedreamGeneratedAssets';

export const SEEDREAM_GENERATED_PORTRAIT_MODEL = 'doubao-seedream-5-0-260128';

export function parseRealPortraitValidationCallback(value: string) {
  const normalizedValue = String(value || '').trim();
  if (!normalizedValue) {
    return {
      bytedToken: '',
      resultCode: '',
    };
  }

  try {
    const parsedUrl = new URL(normalizedValue, 'https://tapdance.local');
    return {
      bytedToken: parsedUrl.searchParams.get('bytedToken') || parsedUrl.searchParams.get('BytedToken') || '',
      resultCode: parsedUrl.searchParams.get('resultCode') || parsedUrl.searchParams.get('ResultCode') || '',
    };
  } catch {
    const params = new URLSearchParams(normalizedValue.replace(/^\?/u, ''));
    return {
      bytedToken: params.get('bytedToken') || params.get('BytedToken') || '',
      resultCode: params.get('resultCode') || params.get('ResultCode') || '',
    };
  }
}

export function buildSeedreamGeneratedPortraitPrompt(prompt: string) {
  const normalizedPrompt = String(prompt || '').trim();
  return [
    '用户角色设定：',
    normalizedPrompt,
    '',
    '请将上述角色设定作为唯一角色参考，生成角色设计标准三视图：正视图呈现角色正面全貌，注重身体比例与服饰细节刻画；侧视图展现角色侧面轮廓，强调线条流畅性与立体感塑造；背视图呈现角色背面造型，突出背部装饰与整体协调性。在最左侧添加角色面部正视图的特写，聚焦五官细节与表情刻画，运用细腻光影凸显面部层次感。背景修改成纯白色，整体保持与角色设定一致的美术风格和色彩搭配。比例16:9。',
    '',
    '版式要求：从左到右依次为面部五官放大特写、正视图、侧视图、背视图；四个视图必须是同一个角色，五官、发型、体型、服饰、材质和色彩保持一致；画面中不要出现文字、Logo、水印、标尺或注释。',
  ].join('\n');
}

async function requestJson<T>(path: string, init?: RequestInit, explicitBaseUrl?: string): Promise<T> {
  const response = await fetch(buildSeedanceBridgeRequestUrl(path, explicitBaseUrl), {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const text = await response.text();
  let payload: any = {};

  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { error: text || `HTTP ${response.status}` };
  }

  if (!response.ok) {
    throw new Error(payload?.error || payload?.message || `HTTP ${response.status}`);
  }

  return payload as T;
}

export function getPortraitLibraryRelativePath(sourceUrl?: string) {
  const normalizedSourceUrl = String(sourceUrl || '').trim();
  if (!normalizedSourceUrl) {
    return '';
  }

  try {
    const parsed = new URL(
      normalizedSourceUrl,
      typeof window !== 'undefined' ? window.location.origin : 'http://127.0.0.1',
    );
    const marker = '/portraits/';
    const markerIndex = parsed.pathname.lastIndexOf(marker);
    if (markerIndex === -1) {
      return '';
    }
    return decodeURIComponent(parsed.pathname.slice(markerIndex + marker.length));
  } catch {
    const marker = '/portraits/';
    const markerIndex = normalizedSourceUrl.lastIndexOf(marker);
    if (markerIndex === -1) {
      return '';
    }
    return decodeURIComponent(normalizedSourceUrl.slice(markerIndex + marker.length));
  }
}

export function buildPortraitLibraryFileUrl(relativePath: string, baseUrl?: string) {
  const safeRelativePath = String(relativePath || '').trim();
  if (!safeRelativePath) {
    return '';
  }
  return buildSeedanceBridgeRequestUrl(`/portraits/file?path=${encodeURIComponent(safeRelativePath)}`, baseUrl);
}

export function fetchPortraitLibraryConfig(baseUrl?: string) {
  return requestJson<PortraitLibraryConfig>('/portraits/config', { method: 'GET' }, baseUrl);
}

export function updatePortraitLibraryConfig(params: { rootPath?: string; baseUrl?: string }) {
  return requestJson<PortraitLibraryConfig>('/portraits/config', {
    method: 'POST',
    body: JSON.stringify({
      rootPath: params.rootPath || '',
    }),
  }, params.baseUrl);
}

function normalizeRealPortraitLibraryAsset(value: unknown): RealPortraitLibraryAsset | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Partial<RealPortraitLibraryAsset>;
  const id = String(candidate.id || '').trim();
  const description = String(candidate.description || '').trim();
  const assetId = String(candidate.assetId || '').trim();
  const imageUrl = String(candidate.imageUrl || '').trim();
  const createdAt = String(candidate.createdAt || '').trim() || new Date().toISOString();

  if (!id || !description || !assetId || !imageUrl) {
    return null;
  }

  return {
    id,
    description,
    assetId,
    imageUrl,
    groupId: String(candidate.groupId || '').trim(),
    projectName: String(candidate.projectName || '').trim(),
    status: String(candidate.status || '').trim(),
    sourceUrl: String(candidate.sourceUrl || '').trim(),
    createdAt,
    updatedAt: String(candidate.updatedAt || '').trim() || createdAt,
  };
}

function normalizeSeedreamGeneratedPortraitAsset(value: unknown): SeedreamGeneratedPortraitAsset | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Partial<SeedreamGeneratedPortraitAsset>;
  const id = String(candidate.id || '').trim();
  const prompt = String(candidate.prompt || '').trim();
  const imageUrl = String(candidate.imageUrl || '').trim();
  const expandedPrompt = String(candidate.expandedPrompt || '').trim();
  const description = String(candidate.description || '').trim() || prompt.slice(0, 48) || 'Seedream 生成虚拟人像';
  const model = String(candidate.model || '').trim() || SEEDREAM_GENERATED_PORTRAIT_MODEL;
  const createdAt = String(candidate.createdAt || '').trim() || new Date().toISOString();

  if (!id || !prompt || !expandedPrompt || !imageUrl) {
    return null;
  }

  return {
    id,
    description,
    model,
    prompt,
    expandedPrompt,
    imageUrl,
    createdAt,
  };
}

function normalizeVirtualPortraitLibraryAsset(value: unknown): VirtualPortraitLibraryAsset | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const candidate = value as Partial<VirtualPortraitLibraryAsset>;
  const id = String(candidate.id || '').trim();
  const description = String(candidate.description || '').trim();
  const assetId = String(candidate.assetId || '').trim();
  const imageUrl = String(candidate.imageUrl || '').trim();
  const createdAt = String(candidate.createdAt || '').trim() || new Date().toISOString();
  const updatedAt = String(candidate.updatedAt || '').trim() || createdAt;

  if (!id || !description || !assetId || !imageUrl) {
    return null;
  }

  return {
    id,
    description,
    assetId,
    imageUrl,
    groupId: String(candidate.groupId || '').trim(),
    groupName: String(candidate.groupName || '').trim(),
    projectName: String(candidate.projectName || '').trim() || 'default',
    status: String(candidate.status || '').trim() || 'Processing',
    sourceUrl: String(candidate.sourceUrl || '').trim(),
    createdAt,
    updatedAt,
  };
}

export async function fetchRealPortraitLibraryAssets(baseUrl?: string) {
  const persisted = await loadPersistedAppState<RealPortraitLibraryAsset[]>(REAL_PORTRAIT_LIBRARY_STATE_KEY, baseUrl);
  const items = Array.isArray(persisted.value)
    ? persisted.value
      .map((item) => normalizeRealPortraitLibraryAsset(item))
      .filter((item): item is RealPortraitLibraryAsset => Boolean(item))
    : [];

  return items.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function saveRealPortraitLibraryAssets(items: RealPortraitLibraryAsset[], baseUrl?: string) {
  const normalizedItems = items
    .map((item) => normalizeRealPortraitLibraryAsset(item))
    .filter((item): item is RealPortraitLibraryAsset => Boolean(item))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  await savePersistedAppState(REAL_PORTRAIT_LIBRARY_STATE_KEY, normalizedItems, baseUrl);
  return normalizedItems;
}

export async function fetchVirtualPortraitLibraryAssets(baseUrl?: string) {
  const persisted = await loadPersistedAppState<VirtualPortraitLibraryAsset[]>(VIRTUAL_PORTRAIT_LIBRARY_STATE_KEY, baseUrl);
  const items = Array.isArray(persisted.value)
    ? persisted.value
      .map((item) => normalizeVirtualPortraitLibraryAsset(item))
      .filter((item): item is VirtualPortraitLibraryAsset => Boolean(item))
    : [];

  return items.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function saveVirtualPortraitLibraryAssets(items: VirtualPortraitLibraryAsset[], baseUrl?: string) {
  const normalizedItems = items
    .map((item) => normalizeVirtualPortraitLibraryAsset(item))
    .filter((item): item is VirtualPortraitLibraryAsset => Boolean(item))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  await savePersistedAppState(VIRTUAL_PORTRAIT_LIBRARY_STATE_KEY, normalizedItems, baseUrl);
  return normalizedItems;
}

export async function fetchSeedreamGeneratedPortraitAssets(baseUrl?: string) {
  const persisted = await loadPersistedAppState<SeedreamGeneratedPortraitAsset[]>(SEEDREAM_GENERATED_PORTRAIT_LIBRARY_STATE_KEY, baseUrl);
  const items = Array.isArray(persisted.value)
    ? persisted.value
      .map((item) => normalizeSeedreamGeneratedPortraitAsset(item))
      .filter((item): item is SeedreamGeneratedPortraitAsset => Boolean(item))
    : [];

  return items.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function saveSeedreamGeneratedPortraitAssets(items: SeedreamGeneratedPortraitAsset[], baseUrl?: string) {
  const normalizedItems = items
    .map((item) => normalizeSeedreamGeneratedPortraitAsset(item))
    .filter((item): item is SeedreamGeneratedPortraitAsset => Boolean(item))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  await savePersistedAppState(SEEDREAM_GENERATED_PORTRAIT_LIBRARY_STATE_KEY, normalizedItems, baseUrl);
  return normalizedItems;
}

// ---- 平台公开人像目录（portrait_lib_raw.json）----
// 人像素材库页与画布「素材选择」共用同一份加载/筛选逻辑，避免重复处理 18MB 索引。

export type PublicPortraitItem = {
  AssetGroup: {
    SID: string;
    Title: string;
    Description: string;
    Metadata: {
      Gender?: string;
      Age?: number;
      Country?: string;
      Occupation?: string;
    };
    Content: {
      Image: Array<{
        AssetID?: string;
        URL: string;
      }>;
    };
    Score?: number;
  };
};

export type PublicPortraitFilters = {
  gender: string;
  age: string;
  country: string;
  occupation: string;
};

export const EMPTY_PUBLIC_PORTRAIT_FILTERS: PublicPortraitFilters = {
  gender: 'all',
  age: 'all',
  country: 'all',
  occupation: 'all',
};

let publicPortraitCatalogPromise: Promise<PublicPortraitItem[]> | null = null;

export function loadPublicPortraitCatalog(): Promise<PublicPortraitItem[]> {
  if (!publicPortraitCatalogPromise) {
    publicPortraitCatalogPromise = (async () => {
      const res = await fetch('./portrait_lib_raw.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = await res.json();
      const items = parsed.items || [];
      const uniqueItems: PublicPortraitItem[] = [];
      const seen = new Set<string>();
      for (const item of items) {
        const sid = item.AssetGroup?.SID;
        if (sid && !seen.has(sid)) {
          seen.add(sid);
          uniqueItems.push(item);
        }
      }
      return uniqueItems;
    })().catch((error) => {
      // 失败后清掉缓存，允许重试时重新拉取。
      publicPortraitCatalogPromise = null;
      throw error;
    });
  }
  return publicPortraitCatalogPromise;
}

export function resolvePublicPortraitImageUrl(sourceUrl?: string) {
  const relativePath = getPortraitLibraryRelativePath(sourceUrl);
  if (!relativePath) {
    return sourceUrl || '';
  }
  return usesHostedStorage() && /^asset-[\w-]+\.png$/.test(relativePath)
    ? `/portrait-previews/${relativePath.replace(/\.png$/, '.webp')}`
    : sourceUrl || '';
}

export function publicPortraitFilterOptions(items: PublicPortraitItem[]) {
  const genders = new Set<string>();
  const countries = new Set<string>();
  const occupations = new Set<string>();

  items.forEach((item) => {
    const meta = item.AssetGroup?.Metadata;
    if (!meta) return;
    if (meta.Gender) genders.add(meta.Gender);
    if (meta.Country) countries.add(meta.Country);
    if (meta.Occupation) occupations.add(meta.Occupation);
  });

  return {
    genders: Array.from(genders).sort(),
    countries: Array.from(countries).sort(),
    occupations: Array.from(occupations).sort(),
  };
}

export function filterPublicPortraits(
  items: PublicPortraitItem[],
  filters: PublicPortraitFilters,
  query = '',
) {
  const normalizedQuery = query.trim().toLocaleLowerCase('zh-Hans-CN');
  return items.filter((item) => {
    const meta = item.AssetGroup?.Metadata || {};

    let passGender = true;
    if (filters.gender !== 'all') {
      const itemGender = meta.Gender || '';
      passGender = itemGender.includes(filters.gender.replace('性', '')) || (filters.gender.includes('性') && itemGender === filters.gender.replace('性', ''));
    }

    let passAge = true;
    if (filters.age !== 'all') {
      const age = meta.Age;
      if (age == null) {
        passAge = false;
      } else if (filters.age === '18-') {
        passAge = age <= 18;
      } else if (filters.age === '19-25') {
        passAge = age >= 19 && age <= 25;
      } else if (filters.age === '26-35') {
        passAge = age >= 26 && age <= 35;
      } else if (filters.age === '36-50') {
        passAge = age >= 36 && age <= 50;
      } else if (filters.age === '51+') {
        passAge = age >= 51;
      }
    }

    const passCountry = filters.country === 'all' || meta.Country === filters.country;
    const passOccupation = filters.occupation === 'all' || meta.Occupation === filters.occupation;

    if (!passGender || !passAge || !passCountry || !passOccupation) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }
    const haystack = [
      item.AssetGroup?.Title,
      item.AssetGroup?.Description,
      meta.Country,
      meta.Occupation,
      meta.Gender,
      meta.Age != null ? `${meta.Age}岁` : '',
    ].filter(Boolean).join(' ').toLocaleLowerCase('zh-Hans-CN');
    return haystack.includes(normalizedQuery);
  });
}
