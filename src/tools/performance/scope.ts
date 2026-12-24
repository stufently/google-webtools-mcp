import { requireRankedSearchType } from '../../api/position.js';
import type { DimensionFilter, SearchAnalyticsScope, SearchType } from '../../api/types.js';
import { ValidationError } from '../../errors/gsc-error.js';

/** What the API answers with HTTP 400 for the generative AI scope. */
const UNSUPPORTED_DIMENSIONS = ['query', 'searchAppearance'];
const UNSUPPORTED_SEARCH_TYPES = ['image', 'video', 'news', 'googleNews'];

/** First day Search Console has data for this scope, per the API reference. */
const GENERATIVE_AI_START = '2026-05-18';

export const GENERATIVE_AI_LIMITATION =
  `Scope generativeAi counts generative AI features only: AI Overviews and AI Mode for searchType web, generative features in Discover for discover. Data starts on ${GENERATIVE_AI_START}; earlier days are missing, not zero. Search Console reports no position for it and does not break it down by query.`;

/** Appended to summaries so the numbers are not taken for the whole of Search. */
export const GENERATIVE_AI_NOTE = ' Generative AI results only.';

/** Filter dimensions are free text, and the API also takes SEARCH_APPEARANCE. */
function normalize(dimension: string): string {
  return dimension.replace(/_/g, '').toLowerCase();
}

/**
 * Turn the tool parameter into the request scope, rejecting combinations the
 * API does not support. "overall" becomes undefined: the field is then left out
 * of the request and of the cache key, exactly as before the parameter existed.
 */
export function resolveScope(params: {
  scope: 'overall' | 'generativeAi';
  searchType: SearchType;
  dimensions?: readonly string[] | undefined;
  filters?: readonly DimensionFilter[] | undefined;
}): SearchAnalyticsScope | undefined {
  if (params.scope === 'overall') {
    const usesQuery =
      params.dimensions?.includes('query') || params.filters?.some((f) => normalize(f.dimension) === 'query');
    if (usesQuery) requireRankedSearchType(params.searchType);
    return undefined;
  }

  for (const name of UNSUPPORTED_DIMENSIONS) {
    const matches = (dimension: string) => normalize(dimension) === normalize(name);
    const problem = params.dimensions?.some(matches)
      ? `grouped by ${name}`
      : params.filters?.some((f) => matches(f.dimension))
        ? `filtered by ${name} (remove that filter)`
        : undefined;
    if (problem) {
      throw new ValidationError(`Search Console data for scope generativeAi cannot be ${problem}.`, {
        recoveryHint: 'Use page, country or device with scope generativeAi, or drop the scope to see all of Search.',
      });
    }
  }

  if (UNSUPPORTED_SEARCH_TYPES.includes(params.searchType)) {
    throw new ValidationError(`Scope generativeAi is not available for searchType ${params.searchType}.`, {
      recoveryHint: 'Use searchType "web" or "discover" with scope generativeAi.',
    });
  }

  return params.scope;
}

/** Why a period cannot be compared within this scope, or undefined when it can. */
export function generativeAiGap(name: string, startDate: string, rowCount: number): string | undefined {
  if (startDate < GENERATIVE_AI_START) return `${name} starts before generative AI data does (${GENERATIVE_AI_START})`;
  return rowCount === 0 ? `${name} returned no rows` : undefined;
}
