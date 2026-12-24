import type { DimensionFilter, SearchAnalyticsScope } from '../../api/types.js';
import { ValidationError } from '../../errors/gsc-error.js';

/** What the API answers with HTTP 400 for the generative AI scope. */
const UNSUPPORTED_DIMENSIONS = ['query', 'searchAppearance'];
const UNSUPPORTED_SEARCH_TYPES = ['image', 'video', 'news', 'googleNews'];

export const GENERATIVE_AI_LIMITATION =
  'Scope generativeAi counts generative AI results only: AI Overviews and AI Mode in web search. Search Console reports no position for it and does not break it down by query.';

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
  searchType: string;
  dimensions?: readonly string[] | undefined;
  filters?: readonly DimensionFilter[] | undefined;
}): SearchAnalyticsScope | undefined {
  if (params.scope === 'overall') return undefined;

  for (const name of UNSUPPORTED_DIMENSIONS) {
    const matches = (dimension: string) => normalize(dimension) === normalize(name);
    const problem = params.dimensions?.some(matches)
      ? `grouped by ${name}`
      : params.filters?.some((f) => matches(f.dimension))
        ? `filtered by ${name} (remove that filter)`
        : undefined;
    if (problem) {
      throw new ValidationError(`Search Console data for scope generativeAi cannot be ${problem}.`, {
        recoveryHint: 'Use page, country, device or date with scope generativeAi, or drop the scope to see all of Search.',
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
