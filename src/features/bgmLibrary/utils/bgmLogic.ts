import type { BgmCategory, BgmTrack } from '../data/bgmCatalog.ts';

export type DurationFilter = 'all' | 'under60' | '60to120' | 'over120';

export type BgmFilter = {
  category: BgmCategory | '全部';
  query: string;
  duration: DurationFilter;
};

export function formatDuration(durationSec: number): string {
  const minutes = Math.floor(durationSec / 60);
  const seconds = durationSec % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function filterTracks(tracks: BgmTrack[], filter: BgmFilter): BgmTrack[] {
  const query = filter.query.trim().toLowerCase();
  return tracks.filter((track) => {
    if (filter.category !== '全部' && track.category !== filter.category) return false;
    if (query && !`${track.title} ${track.author}`.toLowerCase().includes(query)) return false;
    if (filter.duration === 'under60' && track.durationSec >= 60) return false;
    if (filter.duration === '60to120' && (track.durationSec < 60 || track.durationSec > 120)) return false;
    if (filter.duration === 'over120' && track.durationSec <= 120) return false;
    return true;
  });
}

export type RecommendRequest = {
  purpose: BgmCategory;
  hasVoiceover: boolean;
  isAdOrClient: boolean;
};

export type Recommendation = {
  slot: '首选' | '备选' | '安全牌';
  track: BgmTrack;
  reasons: string[];
};

// 授权闸门：有 Content ID 盾牌或缺核查日期的曲目不进推荐。
function passesLicenseGate(track: BgmTrack): boolean {
  return track.contentIdShield === false && Boolean(track.verifiedAt) && Boolean(track.license);
}

export function recommendTracks(tracks: BgmTrack[], request: RecommendRequest): Recommendation[] {
  const scored = tracks
    .filter(passesLicenseGate)
    .map((track) => {
      let score = 0;
      const reasons: string[] = [];
      const energy = Number(track.energy) || 3;
      if (track.category === request.purpose) {
        score += 50;
        reasons.push('用途匹配');
      }
      if (request.hasVoiceover) {
        // 有口播时优先口播垫底类、低能量，不抢话。
        if (track.category === '口播垫底') {
          score += 40;
          reasons.push('口播垫底，不抢话');
        }
        score += Math.max(0, 20 - energy * 4);
        if (energy <= 2) reasons.push('低能量垫底');
      } else if (energy >= 4) {
        score += 10;
        reasons.push('能量足，抓停留');
      }
      if (track.durationSec >= 60 && track.durationSec <= 180) score += 5;
      return { track, score, reasons };
    })
    .sort((a, b) => b.score - a.score || a.track.id.localeCompare(b.track.id));

  const slots: Recommendation['slot'][] = ['首选', '备选', '安全牌'];
  return scored.slice(0, 3).map((item, index) => ({
    slot: slots[index],
    track: item.track,
    reasons: item.reasons.length ? item.reasons : ['无盾牌已核查'],
  }));
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

// 使用记录导出：留授权证据用。只导出元数据，不含音频。
export function buildUsageCsv(tracks: BgmTrack[], marks: Record<string, { favorite?: boolean; downloaded?: boolean }>): string {
  const header = '曲目编号,曲名,作者,类别,链接,授权,ContentID盾牌,核查日期,收藏,已下载';
  const rows = tracks
    .filter((track) => marks[track.id]?.favorite || marks[track.id]?.downloaded)
    .map((track) =>
      [
        track.id,
        track.title,
        track.author,
        track.category,
        track.url,
        track.license,
        track.contentIdShield ? '有' : '无',
        track.verifiedAt,
        marks[track.id]?.favorite ? '是' : '否',
        marks[track.id]?.downloaded ? '是' : '否',
      ]
        .map(csvCell)
        .join(','),
    );
  return [header, ...rows].join('\n');
}
