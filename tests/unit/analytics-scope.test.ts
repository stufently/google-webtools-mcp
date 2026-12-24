import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { GscApiClient } from '../../src/api/client.js';
import type { Ga4ApiClient } from '../../src/api/ga4-client.js';
import type { VerificationApiClient } from '../../src/api/verification-client.js';
import { createServer } from '../../src/server.js';

type Body = Record<string, unknown> & { startDate: string; dimensions?: string[]; scope?: string };
type Row = { keys?: string[]; clicks: number; impressions: number; ctr: number; position?: number };

// The real client, cache and tools run; only the googleapis call is replaced.
const bodies: Body[] = [];
let answer: (body: Body) => Row[] | undefined;
let client: Client;
let close: () => Promise<void>;

/** Like the live API: rows of the GENERATIVE_AI scope carry no position. */
function row(body: Body, clicks: number, impressions: number, position: number, keys?: string[]): Row {
  return {
    ...(keys ? { keys } : {}),
    clicks,
    impressions,
    ctr: clicks / impressions,
    ...(body.scope === undefined ? { position } : {}),
  };
}

beforeEach(async () => {
  bodies.length = 0;
  answer = (body) => [row(body, 5, 1000, 7.2, body.dimensions?.map((d) => `${d}-1`))];
  const api = new GscApiClient({} as never);
  (api as unknown as { webmasters: unknown }).webmasters = {
    searchanalytics: {
      async query({ requestBody }: { requestBody: Body }) {
        bodies.push(requestBody);
        return { data: { rows: answer(requestBody) } };
      },
    },
  };
  const server = createServer(api, {} as Ga4ApiClient, {} as VerificationApiClient);
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  client = new Client({ name: 'scope-test', version: '1' });
  await server.connect(serverSide);
  await client.connect(clientSide);
  close = async () => {
    await client.close();
    await server.close();
  };
});

afterEach(() => close());

const DATES = { startDate: '2026-06-01', endDate: '2026-06-28' };
const PERIODS = {
  period1StartDate: '2026-06-01',
  period1EndDate: '2026-06-28',
  period2StartDate: '2026-06-29',
  period2EndDate: '2026-07-26',
};
const TOOLS = [
  ['get_search_analytics', DATES],
  ['compare_periods', PERIODS],
] as const;

async function call(name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: { siteUrl: 'sc-domain:example.com', ...args } });
  const text = (result.content as Array<{ text: string }>).map((c) => c.text).join('\n');
  return { text, isError: result.isError === true };
}

describe.each(TOOLS)('%s: scope in the request', (tool, dates) => {
  it('sends no scope field by default or for "overall"', async () => {
    await call(tool, dates);
    const byDefault = bodies.splice(0);
    expect(byDefault.length).toBeGreaterThan(0);
    expect(byDefault.every((b) => !('scope' in b))).toBe(true);

    // Same request, so the cache answers it too.
    await call(tool, { ...dates, scope: 'overall' });
    expect(bodies).toEqual([]);
  });

  it('sends GENERATIVE_AI and never shares a cache entry with overall', async () => {
    await call(tool, dates);
    const plain = bodies.splice(0);
    const ai = await call(tool, { ...dates, scope: 'generativeAi' });
    expect(ai.isError).toBe(false);
    expect(bodies).toEqual(plain.map((b) => ({ ...b, scope: 'GENERATIVE_AI' })));
    bodies.length = 0;

    const again = await call(tool, dates);
    expect(bodies).toEqual([]);
    expect(again.text).toContain('Position');
  });

  it.each(['query', 'searchAppearance'])('rejects grouping by %s before calling the API', async (dimension) => {
    const { text, isError } = await call(tool, { ...dates, scope: 'generativeAi', dimensions: ['page', dimension] });
    expect(isError).toBe(true);
    expect(text).toContain(dimension);
    expect(text).toContain('generativeAi');
    expect(bodies).toEqual([]);
  });

  it.each(['image', 'video', 'news', 'googleNews'])('rejects searchType %s before calling the API', async (searchType) => {
    const { text, isError } = await call(tool, { ...dates, scope: 'generativeAi', searchType });
    expect(isError).toBe(true);
    expect(text).toContain(searchType);
    expect(bodies).toEqual([]);
  });

  it('still groups by query without the scope', async () => {
    const { isError } = await call(tool, { ...dates, dimensions: ['query'] });
    expect(isError).toBe(false);
  });

  it.each([undefined, ['page']])('names the scope in the summary (dimensions %s)', async (dimensions) => {
    const args = { ...dates, ...(dimensions ? { dimensions } : {}) };
    expect((await call(tool, { ...args, scope: 'generativeAi' })).text).toContain('Generative AI results only');
    expect((await call(tool, args)).text).not.toContain('Generative AI');
  });
});

describe('get_search_analytics with scope generativeAi', () => {
  const ai = { ...DATES, scope: 'generativeAi' };

  it.each(['query', 'searchAppearance', 'QUERY', 'SEARCH_APPEARANCE'])('rejects a filter on %s before calling the API', async (dimension) => {
    const { text, isError } = await call('get_search_analytics', {
      ...ai, filters: [{ dimension, operator: 'contains', expression: 'x' }],
    });
    expect(isError).toBe(true);
    expect(text).toContain('filter');
    expect(bodies).toEqual([]);
  });

  it('passes page and country filters through', async () => {
    const filters = [{ dimension: 'page', operator: 'contains', expression: '/blog/' }];
    expect((await call('get_search_analytics', { ...ai, filters })).isError).toBe(false);
    expect(bodies[0]!.dimensionFilterGroups).toEqual([{ groupType: 'and', filters }]);
  });

  it('shows neither a position nor the benchmark that depends on it', async () => {
    const { text } = await call('get_search_analytics', { ...ai, dimensions: ['page'] });
    expect(text).toContain('| Page | Clicks | Impressions | CTR |\n');
    expect(text).toContain('| page-1 | 5 | 1,000 | 0.50% |');
    expect(text).not.toContain('Expected CTR');
    expect(text).not.toContain('0.0');
    expect(text).toContain('no position');
  });

  it('keeps position and benchmark columns without the scope', async () => {
    const { text } = await call('get_search_analytics', { ...DATES, dimensions: ['page'] });
    expect(text).toContain('| Page | Clicks | Impressions | CTR | Position | Expected CTR | CTR Performance |');
    expect(text).toContain('| page-1 | 5 | 1,000 | 0.50% | 7.2 |');
    expect(text).not.toContain('generative');
  });
});

describe('compare_periods with scope generativeAi', () => {
  const ai = { ...PERIODS, scope: 'generativeAi' };

  it('has no position row in the totals table', async () => {
    const { text } = await call('compare_periods', ai);
    expect(text).toContain('| **Impressions** | 1,000 | 1,000 | +0.00% |');
    expect(text).not.toContain('Avg Position');
    expect(text).toContain('no position');
  });

  it('keeps the position row without the scope', async () => {
    const { text } = await call('compare_periods', PERIODS);
    expect(text).toContain('| **Avg Position** | 7.2 | 7.2 | +0.00% |');
    expect(text).not.toContain('generative');
  });

  it.each([
    ['Period 1', '2026-06-01', undefined],
    ['Period 2', '2026-06-29', undefined],
    ['Period 1', '2026-06-01', ['page']],
    ['Period 2', '2026-06-29', ['page']],
  ])('does not compare when %s (%s) has no rows, dimensions %s', async (name, start, dimensions) => {
    answer = (body) => (body.startDate === start ? undefined : [row(body, 50, 1000, 7.2, body.dimensions)]);
    const args = dimensions ? { dimensions } : {};
    const { text, isError } = await call('compare_periods', { ...ai, ...args });
    expect(isError).toBe(false);
    expect(text).toContain(`${name} returned no rows`);
    expect(text).not.toMatch(/%|\| 0 \|/);

    // Without the scope the comparison against an empty period stays as it was.
    expect((await call('compare_periods', { ...PERIODS, ...args })).text).toMatch(/Clicks/);
  });

  it('rejects grouping by date, whose keys never match between periods', async () => {
    const { text, isError } = await call('compare_periods', { ...ai, dimensions: ['date'] });
    expect(isError).toBe(true);
    expect(text).toContain('get_search_analytics');
    expect(bodies).toEqual([]);
    expect((await call('get_search_analytics', { ...DATES, scope: 'generativeAi', dimensions: ['date'] })).isError).toBe(false);
  });

  it('does not compare a period that starts before the data does', async () => {
    const { text } = await call('compare_periods', { ...ai, period1StartDate: '2026-05-17' });
    expect(text).toContain('Period 1 starts before generative AI data does (2026-05-18)');
    expect(text).not.toContain('%');
    expect((await call('compare_periods', { ...ai, period1StartDate: '2026-05-18' })).text).toContain('+0.00%');
    expect((await call('compare_periods', { ...PERIODS, period1StartDate: '2026-05-17' })).text).toContain('+0.00%');
  });

  it('sorts pages by absolute click change', async () => {
    answer = (body) => body.startDate === '2026-06-01'
      ? [row(body, 10, 100, 1, ['small']), row(body, 50, 100, 1, ['big'])]
      : [row(body, 11, 100, 1, ['small']), row(body, 10, 100, 1, ['big'])];
    const { text } = await call('compare_periods', { ...ai, dimensions: ['page'] });
    expect(text.indexOf('| big | 50 | 10 | -40 (-80.0%)')).toBeGreaterThan(-1);
    expect(text.indexOf('| big |')).toBeLessThan(text.indexOf('| small |'));
  });
});
