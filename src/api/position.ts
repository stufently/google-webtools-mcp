import { ValidationError } from '../errors/gsc-error.js';
import type { RankedSearchType, SearchAnalyticsScope, SearchType } from './types.js';

function isRanked(searchType: SearchType): searchType is RankedSearchType {
  return searchType !== 'discover' && searchType !== 'googleNews';
}

/** Whether Search Console reports an average position for this kind of request. */
export function reportsPosition(request: {
  searchType?: SearchType | undefined;
  scope?: SearchAnalyticsScope | undefined;
}): boolean {
  return request.scope === undefined && isRanked(request.searchType ?? 'web');
}

export function noPositionNote(searchType: SearchType): string {
  return `Search Console reports no position for searchType ${searchType}, so neither it nor a CTR benchmark is shown.`;
}

/**
 * For analysis built on queries or positions: the API refuses to group Discover
 * and Google News by query and gives them no position, so there is nothing to
 * analyze. Says so before any request is made.
 */
export function requireRankedSearchType(searchType: SearchType = 'web'): RankedSearchType {
  if (isRanked(searchType)) return searchType;
  throw new ValidationError(`Search Console has no queries and no position for searchType ${searchType}, and this analysis needs them.`, {
    recoveryHint: 'Use searchType web, image, video or news, or read this one with get_performance_summary, get_top_pages or get_search_analytics.',
  });
}
