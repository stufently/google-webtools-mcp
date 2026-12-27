import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { GscApiClient } from '../../src/api/client.js';
import type { Ga4ApiClient } from '../../src/api/ga4-client.js';
import type { VerificationApiClient } from '../../src/api/verification-client.js';
import { createServer } from '../../src/server.js';

type Body = { startDate: string; endDate: string; dimensions?: string[]; searchType?: string; dataState?: string };

// The real client, cache and tools run; only the googleapis call is replaced.
const bodies: Body[] = [];
let metadata: Record<string, string> | undefined;
let empty: boolean;
let down: boolean;
let client: Client;
let close: () => Promise<void>;

/** Answers like the live API: Discover and Google News have no position and no query grouping. */
function answer(body: Body) {
  const positionless = body.searchType === 'discover' || body.searchType === 'googleNews';
  if (positionless && body.dimensions?.includes('query')) {
    throw Object.assign(new Error('cannot be grouped by query'), { code: 400 });
  }
  const isProbe = body.dataState === 'all' && body.dimensions?.includes('date');
  const keys = body.dimensions?.length ? { keys: body.dimensions.map((d) => (d === 'device' ? 'MOBILE' : `${d}-1`)) } : {};
  const row = { ...keys, clicks: 5, impressions: 1000, ctr: 0.005, ...(positionless ? {} : { position: 7.2 }) };
  const days = !isProbe && body.dimensions?.[0] === 'date';
  return {
    ...(empty ? {} : { rows: days ? ['2026-06-12', '2026-06-13'].map((day) => ({ ...row, keys: [day] })) : [row] }),
    ...(isProbe && metadata ? { metadata } : {}),
  };
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-15T12:00:00Z') });
  bodies.length = 0;
  empty = false;
  down = false;
  metadata = { firstIncompleteDate: '2026-06-14' };
  const api = new GscApiClient({} as never);
  (api as unknown as { webmasters: unknown }).webmasters = {
    searchanalytics: {
      async query({ requestBody }: { requestBody: Body }) {
        bodies.push(requestBody);
        if (down && requestBody.dataState !== 'all') throw Object.assign(new Error('backend is down'), { code: 400 });
        return { data: answer(requestBody) };
      },
    },
    sitemaps: { list: async () => ({ data: {} }) },
  };
  const server = createServer(api, {} as Ga4ApiClient, {} as VerificationApiClient);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'positionless-test', version: '1' });
  await server.connect(serverSide);
  await client.connect(clientSide);
  close = async () => {
    await client.close();
    await server.close();
  };
});

afterEach(async () => {
  await close();
  vi.useRealTimers();
});

async function call(name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: { siteUrl: 'sc-domain:example.com', ...args } });
  const text = (result.content as Array<{ text: string }>).map((c) => c.text).join('\n');
  return { text, isError: result.isError === true };
}

describe('reporting windows end at the last complete day the API names', () => {
  it.each([
    ['the live spelling', { firstIncompleteDate: '2026-06-14' }, '2026-05-17 to 2026-06-13'],
    ['the documented spelling', { first_incomplete_date: '2026-06-11' }, '2026-05-14 to 2026-06-10'],
    ['no metadata, the assumed lag', undefined, '2026-05-16 to 2026-06-12'],
  ])('%s', async (_name, meta, window) => {
    metadata = meta as Record<string, string> | undefined;
    const { text } = await call('get_performance_summary', { period: 'last28d' });
    expect(text).toContain(`Current period: ${window}`);
  });

  it('reads both spellings of the hour', async () => {
    const api = new GscApiClient({} as never);
    for (const [i, field] of ['firstIncompleteHour', 'first_incomplete_hour'].entries()) {
      (api as unknown as { webmasters: unknown }).webmasters = {
        searchanalytics: { query: async () => ({ data: { metadata: { [field]: 'T14' } } }) },
      };
      const response = await api.querySearchAnalytics({
        siteUrl: 'sc-domain:example.com', startDate: `2026-06-0${i + 1}`, endDate: '2026-06-10',
      });
      expect(response.metadata).toEqual({ first_incomplete_hour: 'T14' });
    }
  });
});

const COMPARE = {
  period1StartDate: '2026-05-01', period1EndDate: '2026-05-10', period2StartDate: '2026-05-11', period2EndDate: '2026-05-20',
};
const RAW = { startDate: '2026-05-01', endDate: '2026-05-10' };

describe.each(['discover', 'googleNews'])('searchType %s has no position', (searchType) => {
  describe.each([false, true])('empty answer: %s', (isEmpty) => it.each([
    ['get_search_analytics', { ...RAW, dimensions: ['page'] }],
    ['get_search_analytics', RAW],
    ['compare_periods', COMPARE],
    ['get_performance_summary', {}],
    ['get_top_pages', {}],
    ['get_traffic_by_device', {}],
    ['weekly_seo_report', {}],
  ])('%s %o shows no position and no CTR benchmark', async (tool, args) => {
    empty = isEmpty;
    const { text, isError } = await call(tool, { ...args, searchType });
    expect(isError).toBe(false);
    expect(text).not.toMatch(/\| \**(Avg )?Position|average position|Expected CTR|NaN|undefined|\b0\.0 \|/i);
  }));

  it.each<[string, Record<string, unknown>]>([
    ...[
      'get_top_queries', 'find_quick_wins', 'find_ctr_opportunities', 'find_declining_content', 'find_content_gaps',
      'find_what_to_build_next', 'analyze_query_landscape', 'find_new_queries', 'find_cannibalization',
    ].map((tool): [string, Record<string, unknown>] => [tool, {}]),
    ['get_search_analytics', { ...RAW, dimensions: ['page', 'query'] }],
    ['get_search_analytics', { ...RAW, filters: [{ dimension: 'QUERY', operator: 'contains', expression: 'x' }] }],
    ['compare_periods', { ...COMPARE, dimensions: ['query'] }],
    ['get_top_pages', { query: 'x' }],
  ])('%s %o explains why it cannot run, without calling the API', async (tool, args) => {
    const { text, isError } = await call(tool, { ...args, searchType });
    expect(isError).toBe(true);
    expect(text).toContain(`searchType ${searchType}`);
    expect(bodies).toEqual([]);
  });

  it('seo_health_check grades only what it could measure', async () => {
    const { text, isError } = await call('seo_health_check', { searchType });
    expect(isError).toBe(false);
    expect(text).toContain(`no queries and no position for searchType ${searchType}`);
    // Traffic 80 (steady) at 60%, sitemaps 0 (none) at 40%.
    expect(text).toContain('**Score: 48/100**');
    expect(text).toContain('#### CTR Efficiency (not scored)');
    expect(text).toContain('#### Position Distribution (not scored)');
    expect(text).not.toMatch(/Positions 1-3|50 ✗|Could not analyze/);
  });
});

it.each(['discover', 'googleNews', 'web'])('seo_health_check gives no grade when %s has no data', async (searchType) => {
  empty = true;
  const { text } = await call('seo_health_check', { searchType });
  expect(text).toContain('No grade for **sc-domain:example.com**');
  expect(text).not.toContain('Overall Grade');
});

it('seo_health_check gives no grade when the search data cannot be read', async () => {
  down = true;
  const { text } = await call('seo_health_check', { searchType: 'web' });
  expect(text).toContain('No grade for **sc-domain:example.com**');
  expect(text).toContain('backend is down');
  expect(text).not.toContain('Overall Grade');
});

describe.each(['web', 'image', 'video', 'news'])('searchType %s keeps its position', (searchType) => {
  it.each([
    ['get_search_analytics', { ...RAW, dimensions: ['page'] }, '| 7.2 |'],
    ['compare_periods', COMPARE, '| **Avg Position** | 7.2 | 7.2 | +0.00% |'],
    ['get_performance_summary', {}, 'average position is 7.2.'],
    ['get_top_pages', {}, '| 0.50% | 7.2 |'],
    ['get_traffic_by_device', {}, '| 0.50% | 7.2 |'],
    ['weekly_seo_report', {}, 'Average position held steady at 7.2.'],
    // 80 * 0.30 + 0 (CTR) + 70 * 0.25 + 0 (no sitemaps)
    ['seo_health_check', {}, '**Score: 42/100**'],
  ])('%s', async (tool, args, expected) => {
    expect((await call(tool, { ...args, searchType })).text).toContain(expected);
  });
});
