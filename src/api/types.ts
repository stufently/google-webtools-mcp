/** Search types whose rows carry an average position and can be grouped by query. */
export type RankedSearchType = 'web' | 'image' | 'video' | 'news';

/** Every search type. Discover and Google News have neither a position nor queries. */
export type SearchType = RankedSearchType | 'discover' | 'googleNews';

// SearchAnalyticsRequest - matches Google's searchanalytics.query API
export interface SearchAnalyticsRequest {
  siteUrl: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  dimensions?: ('date' | 'query' | 'page' | 'country' | 'device' | 'searchAppearance')[];
  /** The other search types go through {@link ScopedSearchAnalyticsRequest}: their rows lack a position. */
  searchType?: RankedSearchType;
  dimensionFilterGroups?: DimensionFilterGroup[];
  rowLimit?: number; // max 25000
  startRow?: number;
  dataState?: 'all' | 'final';
  aggregationType?: 'auto' | 'byPage' | 'byProperty';
  /** Set through {@link ScopedSearchAnalyticsRequest}, whose rows may lack a position. */
  scope?: undefined;
}

/**
 * Which part of Search a query covers. `generativeAi` is AI Overviews and AI
 * Mode; without a scope the API reports all of Search.
 */
export type SearchAnalyticsScope = 'generativeAi';

/**
 * A request for any search type and scope, some of which have no position.
 * `scope: undefined` means all of Search.
 */
export type ScopedSearchAnalyticsRequest = Omit<SearchAnalyticsRequest, 'scope' | 'searchType'> & {
  searchType?: SearchType;
  scope?: SearchAnalyticsScope | undefined;
};

export interface DimensionFilterGroup {
  groupType?: 'and';
  filters: DimensionFilter[];
}

export interface DimensionFilter {
  dimension: string;
  operator: 'contains' | 'equals' | 'notContains' | 'notEquals' | 'includingRegex' | 'excludingRegex';
  expression: string;
}

export interface SearchAnalyticsRow {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
}

/**
 * Freshness metadata the API attaches to a response.
 *
 * The live API spells the fields `firstIncompleteDate` and `firstIncompleteHour`,
 * its reference `first_incomplete_date` and `first_incomplete_hour`; both are
 * read, and kept here under the documented names.
 *
 * `first_incomplete_date` is populated only when the request asked for
 * `dataState: "all"` and grouped by date; it names the first day that is still
 * being collected, so the day before it is the last complete one.
 */
export interface SearchAnalyticsMetadata {
  first_incomplete_date?: string;
  first_incomplete_hour?: string;
}

export interface SearchAnalyticsResponse {
  rows: SearchAnalyticsRow[];
  responseAggregationType: string;
  /** Present only when the API returned it — see {@link SearchAnalyticsMetadata}. */
  metadata?: SearchAnalyticsMetadata;
}

/** A row that may lack `position`: the API reports none for generative AI results, Discover and Google News. */
export type ScopedSearchAnalyticsRow = Omit<SearchAnalyticsRow, 'position'> & { position?: number };

export type ScopedSearchAnalyticsResponse = Omit<SearchAnalyticsResponse, 'rows'> & {
  rows: ScopedSearchAnalyticsRow[];
};

// SiteInfo, SitemapInfo, InspectionResult types too
export interface SiteInfo {
  siteUrl: string;
  permissionLevel: string;
}

export interface SitemapInfo {
  path: string;
  lastSubmitted?: string;
  isPending: boolean;
  isSitemapsIndex: boolean;
  type: string;
  lastDownloaded?: string;
  warnings?: number;
  errors?: number;
  contents?: SitemapContent[];
}

export interface SitemapContent {
  type: string;
  submitted?: string;
  indexed?: string;
}

export interface InspectionResult {
  inspectionResultLink: string;
  indexStatusResult?: {
    verdict: string;
    coverageState: string;
    robotsTxtState: string;
    indexingState: string;
    lastCrawlTime?: string;
    pageFetchState: string;
    googleCanonical?: string;
    userCanonical?: string;
    sitemap?: string[];
    referringUrls?: string[];
    crawledAs?: string;
  };
  mobileUsabilityResult?: {
    verdict: string;
    issues?: { issueType: string; severity: string; message: string }[];
  };
  richResultsResult?: {
    verdict: string;
    detectedItems?: {
      richResultType: string;
      items: RichResultItem[];
    }[];
  };
}

/** A single structured-data entity found on the page, with its validation issues. */
export interface RichResultItem {
  name?: string;
  issues?: RichResultIssue[];
}

/** One validation complaint against a structured-data entity. */
export interface RichResultIssue {
  issueMessage: string;
  /** "ERROR" (blocks the rich result) or "WARNING" (does not). */
  severity: string;
}
