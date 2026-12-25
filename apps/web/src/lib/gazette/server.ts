import { getLatestGazetteNotices, isDbConfigured, type GazetteNoticeDTO } from '@salamanda/database';
import {
  GAZETTE_CURATED_UPDATED_AT,
  GAZETTE_CURRENT_ISSUE,
  gazetteNotices as curatedNotices,
  normalizeNoticeType,
  type GazetteNotice,
} from './notices';

export type GazetteSource = 'live' | 'curated';

export interface GazetteFeedResult {
  source: GazetteSource;
  lastUpdated: string;
  issue: string;
  data: GazetteNotice[];
}

export function mapDtoToGazetteNotice(dto: GazetteNoticeDTO): GazetteNotice {
  const publishedDate = dto.publishedAt.slice(0, 10);
  return {
    id: dto.id,
    gazetteNo: dto.noticeNumber,
    issue: dto.issueRef,
    type: normalizeNoticeType(dto.category),
    debtor: dto.title,
    creditor: 'Republic of Kenya — Official Gazette',
    summary: dto.summary,
    sourceUrl: dto.sourceUrl,
    county: dto.county || 'Kenya',
    reservePrice: dto.amountKes ?? undefined,
    eventDate: publishedDate,
    daysLeft: 0,
  };
}

export async function loadGazetteFeed(limit = 100): Promise<GazetteFeedResult> {
  if (isDbConfigured) {
    try {
      const liveRows = await getLatestGazetteNotices(limit);
      if (liveRows.length > 0) {
        return {
          source: 'live',
          lastUpdated: liveRows[0].scrapedAt || liveRows[0].publishedAt,
          issue: liveRows[0].issueRef || GAZETTE_CURRENT_ISSUE,
          data: liveRows.map(mapDtoToGazetteNotice),
        };
      }
    } catch (error) {
      console.warn('Gazette DB query unavailable, falling back to curated edition:', error);
    }
  }

  return {
    source: 'curated',
    lastUpdated: GAZETTE_CURATED_UPDATED_AT,
    issue: GAZETTE_CURRENT_ISSUE,
    data: curatedNotices,
  };
}
