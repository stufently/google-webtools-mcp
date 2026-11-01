import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
// Bundled at build time, so serverInfo.version always matches the release.
import { version } from '../package.json';
import { GscApiClient } from './api/client.js';
import { Ga4ApiClient } from './api/ga4-client.js';
import { VerificationApiClient } from './api/verification-client.js';
import { registerSiteTools } from './tools/sites/index.js';
import { registerSitemapTools } from './tools/sitemaps/index.js';
import { registerPerformanceTools } from './tools/performance/index.js';
import { registerOpportunityTools } from './tools/opportunities/index.js';
import { registerIndexingTools } from './tools/indexing/index.js';
import { registerQueryTools } from './tools/queries/index.js';
import { registerReportTools } from './tools/reports/index.js';
import { registerGa4AdminTools } from './tools/ga4-admin/index.js';
import { registerGa4ReportingTools } from './tools/ga4-reporting/index.js';
import { registerVerificationTools } from './tools/verification/index.js';

export function createServer(api: GscApiClient, ga4: Ga4ApiClient, verification: VerificationApiClient): McpServer {
  // The SDK caps tools/call argument size only when asked to (CVE-2026-111768).
  // The largest legitimate input is the 50-URL batch inspection; 1000 elements
  // leaves room for filters and metric lists while refusing a flood over --http.
  const server = new McpServer(
    {
      name: 'google-webtools-mcp',
      version,
    },
    { maxToolInputElements: 1000 },
  );

  // GSC tools
  registerSiteTools(server, api);
  registerSitemapTools(server, api);
  registerPerformanceTools(server, api);
  registerOpportunityTools(server, api);
  registerIndexingTools(server, api);
  registerQueryTools(server, api);
  registerReportTools(server, api);

  // GA4 tools
  registerGa4AdminTools(server, ga4);
  registerGa4ReportingTools(server, ga4);

  // Verification tools
  registerVerificationTools(server, verification);

  return server;
}
