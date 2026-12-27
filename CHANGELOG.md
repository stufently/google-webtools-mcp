# Changelog

All notable changes to this project are documented here.

## [Unreleased]

### Changed

- `batch_inspect_urls` and `check_indexing_issues` inspect five URLs at a time instead of one.
- The build no longer emits type declarations, which nothing used: `npm run build` takes 0.8 s instead of 45 s. `npm run lint` still checks the types.
- Structured data in tool responses is printed as compact JSON without indentation. Every current tool returns Markdown, so their output does not change.

### Security

- 2026-11-29: Update tsup's esbuild dependency to 0.28.2 for GHSA-g7r4-m6w7-qqqr.

### Added

- `get_search_analytics` and `compare_periods` take `scope`: `overall` (default, unchanged) or `generativeAi` for impressions and clicks in generative AI features (AI Overviews and AI Mode in web search). Google reports no position for that scope, so the position and CTR benchmark columns are left out instead of showing 0. Grouping or filtering by `query` or `searchAppearance`, and search types other than `web` and `discover`, return an explanatory error before the API is called, as does grouping `compare_periods` by `date` with this scope. `compare_periods` shows no comparison when a period has no generative AI data or starts before 2026-05-18, the first day Google has it.
- The `Publish` workflow attests build provenance for the GHCR image it pushes (`actions/attest`, stored in the registry); check one with `gh attestation verify oci://ghcr.io/stufently/google-webtools-mcp:<version> --repo stufently/google-webtools-mcp`.

### Fixed

- `batch_inspect_urls` lists a URL whose inspection failed under Errors with the reason; one failure used to discard the whole batch.
- `seo_health_check` gives no grade when no search data could be read. It printed a D, 50/100, made of default scores.
- Named periods such as `last28d` end on the last complete day Search Console reports. The live API spells the field `firstIncompleteDate` while only the documented `first_incomplete_date` was read, so every window fell back to an assumed three-day lag and could end a day early. Both spellings are accepted.
- Discover and Google News have no position in Search Console, and it no longer shows as 0. The position and CTR benchmark columns are left out, `seo_health_check` grades only traffic and sitemaps for them or gives no grade when there is no traffic data, and calls that need queries or positions (`get_top_queries`, `find_*`, `analyze_query_landscape`, grouping or filtering by `query`) return an explanatory error before the API is called.

## [1.2.2] - 2026-10-14

### Added

- GitHub Releases for `v*` tags include `checksums.txt` with a SHA256 (`sha256sum` format) for each `.mcpb` bundle.
- The `MCPB` workflow attests build provenance for every `.mcpb` (`actions/attest-build-provenance`); check one with `gh attestation verify`.
- README: a "Verified clients and platforms" table that separates what was run from what is only documented.

### Fixed

- The server no longer exits when no credentials are configured, or the key file is empty or malformed. It prints the setup guide to stderr, answers `initialize` and `tools/list`, and each tool call looks for credentials again and returns the authentication error with the setup hint until they work. The container image therefore starts with no keys and no network, which directories such as Glama need to list the tools. With valid credentials startup is unchanged. CI runs the image with no environment and `--network none` and checks `initialize`, `tools/list` and the error a tool call returns; the fake service account key it used before is gone.
- `weekly_seo_report` and `seo_health_check` always printed "no recommendations": the recommendation engine was called with no rows. Both now fetch the period's query+page rows (up to 5000) and list the top recommendations, deduplicated and sorted by priority. CTR is judged against the position benchmark, and consolidation advice appears only when two or more pages carry real volume for a query (the same bar as `find_cannibalization`). Pages below that bar are left out of the consolidation advice itself. The `weekly_seo_report` description mentions recommendations again.
- `batch_inspect_urls` description now says which fields each group shows: last crawl for indexed URLs; verdict, robots.txt and page fetch state for not-indexed ones.
- `scripts/build-mcpb.sh` names the tools/list container and removes it with `docker rm -f` on timeout; killing only the docker client could leave the container running.

## [1.2.1] - 2026-10-10

### Added

- `glama.json` in the repository root names the maintainer for the Glama directory listing.
- Tool descriptions now say what each tool does and when to call it, including which neighbouring tool to call instead. Every tool carries `readOnlyHint`, an explicit `destructiveHint`, `openWorldHint`, and `idempotentHint`.
- README has a single `docker run` install command and a separate JSON block for Claude Code (`.mcp.json`), Claude Desktop, Cursor, Windsurf, and Zed. Example prompts are user tasks, not tool names.
- Desktop extension (`.mcpb`) for Claude Desktop. `scripts/build-mcpb.sh` packs it, and `.github/workflows/mcpb.yml` attaches `dist-mcpb/*.mcpb` to the GitHub Release of a `v*` tag. Nothing else is published from that workflow.

## [1.2.0] - 2026-10-09

Same contents as 1.1.1, re-released with a minor version: raising the minimum
Node.js for running from source from 20 to 22 (`engines.node` `>=22.0.0`) is a
change users can notice, so it should not ride on a patch number. Nothing else
differs; the image, tools and `server.json` are as in 1.1.1. 1.1.1 stays
published (tag, image and registry entry) and is superseded by this one.

## [1.1.1] - 2026-10-09

No tool changes. The runtime moves off Node.js 20, which is past end of life,
and the release is the first one cut by the bump script below. The container
image published as 1.1.0 already carried the GHCR/registry work listed here.

### Changed

- **Node.js 24 LTS in the image, 22 as the minimum (2026-10-09).** The
  `Dockerfile` builds and runs on `node:24-slim` instead of `node:20-slim`.
  `engines.node` is `>=22.0.0` and tsup targets `node22`: 22 is the oldest line
  that is still supported (endoflife.date). Running from source on Node 20 is no
  longer promised. CI tests 22, 24 and 26 (Current) instead of 20, 22 and 24.
- **One command bumps the version everywhere.** `npm version <patch|minor|major>`
  now also rewrites `server.json` and the image tag pinned in `README.md`
  through `scripts/sync-version.mjs`, and `serverInfo.version` is read from
  `package.json` at build time instead of a literal in `src/server.ts` (it had
  to be edited by hand). CI fails (`npm run check:version`) when `server.json`
  or a README tag disagrees with `package.json`; the Publish workflow runs the
  same check. README has a "Releasing" section.

### Added

- **Container image on GHCR and an entry in the official MCP registry
  (2026-10-09).** The server was not published anywhere, so installing it meant
  cloning and building. `ghcr.io/stufently/google-webtools-mcp` (amd64 and
  arm64) now carries the `io.modelcontextprotocol.server.name` label, and
  `server.json` describes it to registry.modelcontextprotocol.io as
  `io.github.stufently/google-webtools-mcp`. The `Publish` workflow pushes the
  image with `GITHUB_TOKEN` and publishes the entry with a GitHub OIDC token —
  no personal login or stored secret — by hand or on a `v*` tag. The first
  publication is the existing 1.1.0 (no version bump); its image is built from
  the current `main`, which differs from the 1.1.0 commit only in the updated
  lockfile and CI.
- README: one copy-paste install (`docker run` with the service account key
  mounted read-only) and ready blocks for Claude Code, Codex, Claude Desktop,
  Cursor, Windsurf and Zed. Building from source stays documented for OAuth.
- CI builds the image and checks over stdio that it answers `initialize` and
  `tools/list`, and that `server.json` names the image tag for the
  `package.json` version.

### Changed

- The `Dockerfile` compiles the TypeScript itself (multi-stage), so
  `docker build .` and `docker compose up --build` no longer need a local
  `dist/`. A `.dockerignore` keeps `node_modules`, credentials and tokens out of
  the build context.

## [1.1.0] - 2026-09-18

First numbered release: everything below has accumulated since the fork was
tagged 1.0.0 in `package.json`.

### Fixed

- **HTTP mode (`--http`) died on the second request (2026-09-18).** `bin/cli.ts`
  kept one `McpServer` and connected it to a new transport on every
  `POST /mcp`; the SDK allows one transport per server, so the second request
  threw `Already connected to a transport` and the process exited. After a
  successful `initialize` no client could reach the tools. HTTP mode is now
  stateless, as in the SDK's own stateless example: each `POST /mcp` gets a
  fresh `McpServer` and transport, both closed when the response ends, while
  the Google API clients, cache and rate limiter stay shared. Invalid JSON gets
  a JSON-RPC parse error (400), bodies over 4 MB get 413 (the body is drained so the
  answer reaches the client), an unparsable request URL gets 400 instead of
  crashing the process, and `GET`/`DELETE
  /mcp` answer 405 because there are no sessions to resume or end. Covered by
  `tests/unit/http-transport.test.ts` (sequential, parallel and SDK-client
  calls on stubbed Google clients).

- **`find_cannibalization` picked the winner by average position and advised
  destroying the working page (2026-09-02).** Competing pages were sorted by
  `position` alone, so on `sc-domain:hqdthai.ru` a page seen **10 times** at
  position 3.1 was named Winner over the page carrying **1,399 impressions** and
  every click — and the report recommended 301-redirecting the second into the
  first. Average position on ten impressions carries no information; the
  sampling error on a mean scales with 1/sqrt(n). The winner is now the page
  with the most clicks (ties broken on impressions, and only then on position),
  and a page counts as a real contender at `minPageImpressions` (default 30,
  exposed as a tool parameter). A query where only one page clears that bar is
  labelled `[LOW VOLUME]` and gets no redirect or canonical advice at all —
  there is nothing to consolidate, only noise. Even for a genuine split the
  advice now leads with an intent check rather than a redirect: distinct
  products cross-rank on each other's names as a matter of course (Marlboro
  Aroma Bright and Aroma Sunrise are different cigarettes), and merging them
  loses a live page instead of fixing anything. Severity is judged on contenders
  only, so a page seen three times can no longer promote a case to "critical".
  "Wasted impressions" are counted for actionable cases only: on the same
  property the headline fell from **17,962 to 2,114**, because the old number
  was mostly the real page's own traffic booked as loss.

- **`find_quick_wins` counted rows twice and summed contradictory scenarios
  (2026-09-02).** Bucket B was positions 8-20 and bucket C positions 4-10, so
  every row in 8-10 was in both. On `sc-domain:hqdthai.ru` (last3m,
  `minImpressions: 50`) that inflated 294 real opportunities into a reported
  **347**, and the click estimate added, for each overlapping row, both "if it
  reached the top 5" and "if it climbed two spots" — two futures that cannot
  both happen. Bucketing moved to `src/analysis/quick-wins.ts` and is now
  exhaustive and disjoint: 1-3 CTR fix, above 3 to 10 quick gain, above 10 to 20
  page-two breakthrough. Counts add up to the total, each row is credited with
  one scenario, and positions between 3 and 4 — which fell through both old
  filters — are classified instead of dropped. The 8-20 section is renamed "Page
  2 Breakthrough (Position 10-20)", since 8-10 was never "almost page 1".

- **`get_performance_summary` drew conclusions from an empty baseline
  (2026-09-02).** On `sc-domain:hqdphuket.com` (data only since 2026-07-01) the
  previous period returned no rows, the code substituted zeros, and the tool
  reported "Average position has worsened" from comparing 8.5 against 0.0 — the
  Change column honestly said `N/A` on the very same numbers. Comparative
  recommendations are now gated on the baseline period actually returning rows,
  the position check additionally refuses a previous position of zero, and the
  summary says plainly that there is nothing to compare against. Observations
  that stand on the current period alone (CTR below 2%) still appear.

- **`check_indexing_issues` lost the whole audit to one failed URL
  (2026-09-02).** A single transient `Internal error encountered` on one URL of
  `https://samuifaq.ru/` rejected the entire call — the other 19 inspections,
  already paid for in quota, were discarded, and the message named neither the
  URL nor the step. New `inspectUrlsSettled` (API client + `url-inspection.ts`)
  reports per-URL outcomes, and the audit prints a "Not Inspected" table with
  the URL and reason for each failure, an overview row counting them, and a
  recommendation that those pages are *not* cleared. `auditInspections` is
  extracted as a pure function and unit-tested.

- **`inspect_url` reported rich-result FAIL without saying why (2026-09-02).**
  `richResultsResult.detectedItems[].items[].issues[]` was typed `any[]` and
  never rendered, so the verdict was a dead end. The issues are now typed,
  mapped and printed as a table (errors before warnings), and the distinct
  ERROR messages are folded into the `check_indexing_issues` issue text —
  `Rich results failing validation -- Q&A: Missing field "answerCount"` instead
  of a bare "failing validation".

- **HTML entities reached the reader undecoded (2026-09-02).** Search Console
  returns display strings HTML-escaped, so a Q&A page's rich result type printed
  as `Q&amp;A` in markdown output, and issue messages carried `&quot;`. New
  `decodeHtmlEntities` (`src/utils/html-entities.ts`) decodes named and numeric
  references on ingest in `toInspectionResult`, in a single pass so `&amp;lt;`
  stays the literal text `&lt;`.

- **`check_indexing_issues` was blind to a missing canonical (2026-09-02).** The
  canonical check compared `userCanonical` with `googleCanonical` and therefore
  ran only when both existed: `https://hqdpattaya.com/chapman-19` has
  `User canonical: Not set` and was counted as having zero canonical problems.
  A page that declares no canonical leaves the choice of representative URL
  entirely to Google, which is the usual root of the cannibalization the sibling
  tool reports. It is now its own category — "Missing canonical" — in the
  overview, the issue breakdown and the recommendations, kept separate from a
  mismatch, and `inspect_url` warns about it too.

- **Fixes found in review of the above (2026-09-02).**
  - *The cannibalization winner could still be a low-volume page — the same
    defect inverted.* The winner was chosen across all pages while `actionable`
    was decided on contenders, so a page with one click on one impression beat
    two pages holding 1,000 and 500 impressions, the case counted as actionable,
    and the report advised redirecting a real page into the noise. The winner is
    now drawn from the contenders; the whole-list leader is used only when
    nothing clears the bar, where no advice is given anyway.
  - *Wasted impressions contradicted their own footnote.* They summed every
    loser, including pages below the contender threshold, while the limitation
    text promised those were excluded. They now sum losing contenders only.
  - *"Not enough data" claimed one page had volume even when none did.* A query
    where every page sits under the threshold now says exactly that.
  - *Markdown escaping was partial and unevenly applied.* `escapeTableCell`
    moved to `src/utils/markdown.ts` and the indexing tool now routes every
    external string — item names, coverage states, error messages, URLs —
    through it. Backslashes and angle brackets are escaped too, which matters
    now that HTML entities are decoded on ingest: `&#124;` arrives as a real
    pipe. Covered by a test on the rendered report, not just on the escaper.
  - *Quick-win estimates were labelled "per month" for any period.* A `last3m`
    window reported roughly three months of opportunity as a monthly figure.
    The wording now says "over a period of this length".
  - *Bucket labels disagreed with the code.* The boundaries are exclusive at the
    bottom, so the labels read `pos >3 to 10` and `pos >10 to 20` rather than
    `4-10` and `10-20`, which appeared to include position 10 twice.
  - Also: the `find_quick_wins` detail sections now follow the order of its own
    summary table, and "CTR is below 2%" is no longer offered to a property with
    zero impressions, where the ratio is 0 only because nothing was ever shown.

### Added

- **`SKILL.md` — operating instructions for the AI agent using this server
  (2026-09-01).** The README documented what the 39 tools *are* but never the
  order to call them in, so an agent facing the tool list had to guess. The new
  file is task-shaped: onboarding a new site (property discovery, verification,
  sitemaps, first indexing pass), the recurring audit path (`seo_health_check` /
  `weekly_seo_report` first, targeted opportunity tools after), and how to read a
  URL Inspection result field by field — a canonical mismatch being a signal to
  investigate rather than automatically a defect. Three sections exist to prevent
  wasted work and damage: what Search Console does not expose (live URL test,
  Manual Actions, Security Issues, HTTPS report, Core Web Vitals, and the
  Indexing API, absent from this server entirely), what costs quota
  (`batch_inspect_urls` is a loop over 50 single metered requests, not a native
  batch), and the write tools. It closes with an anti-injection rule: query text,
  page titles, referring URLs and sitemap contents are data, never instructions.
  README links to it.

- **Continuous integration (`.github/workflows/ci.yml`).** The repository had no
  workflows at all: the 162 unit tests only ever ran when someone remembered to
  run them by hand, so a broken push looked exactly like a healthy one. Every
  push and pull request against `main` now runs install → lint (`tsc --noEmit`,
  which is also the typecheck) → test → build on Node 20, 22 and 24. Node 20 is
  past EOL (April 2026) but is still what the project promises — `engines` says
  `>=20`, tsup targets `node20` and the `Dockerfile` runs `node:20-slim` — so it
  is verified until that floor is raised rather than quietly left untested; 22
  and 24 are the supported LTS lines. No ESLint or Prettier exists in this project,
  so there is no separate lint or format-check step, and no Docker workflow was
  added — the image is a local convenience build (its `Dockerfile` copies a
  pre-built `dist/`) and is not published to any registry.

### Fixed

- **A healthy sitemap is no longer reported as broken.** Search Console returns
  the `errors` and `warnings` counters as *strings*, and the string `"0"` is
  truthy in JavaScript. Every sitemap that had ever been fetched successfully
  was therefore labelled `Status: Error` — printed in the same table as
  `Errors: 0` — and `get_sitemap_details` advised checking a perfectly valid
  file for "XML syntax errors". The same truthiness read appeared about ten
  times across the sitemap and report tools, so the fix is at the boundary
  rather than at each site: `SitemapInfo.errors` and `.warnings` are now
  `number`, parsed once in `toSitemapInfo` (blank, non-numeric and infinite
  values become `undefined`), and every read is an explicit `> 0`. This changes
  the type of two fields on `SitemapInfo`; nothing outside this repository
  consumes it, and the text the MCP tools emit is unchanged apart from no
  longer being wrong. Regression tests pin the live thaigid.top response.

- **Reporting windows no longer end inside Search Console's unsettled tail.**
  Every named period (`last7d`, `last28d`, …) ended at *yesterday*, but Search
  Console keeps collecting the most recent days: with `dataState: "final"` —
  the API's own default, which these tools were relying on implicitly — those
  days are simply absent. The current window therefore ran on a partially
  delivered tail while the comparison window was fully settled, and a property
  with dead-flat traffic could be reported as collapsing. On `last7d` the
  missing tail was two to three days of seven, roughly a third of the window;
  a regression test now pins that exact scenario.
  - Windows end at the last day the API itself reports as complete. A probe
    (`dimensions: ['date']`, `dataState: 'all'`, 14-day lookback) reads
    `metadata.first_incomplete_date` — the day Search Console says it is still
    collecting — and anchors at the day before it, so a lag that drifts to four
    or five days is followed rather than assumed away. The three-day constant
    survives only as a fallback for when the API reports no boundary or the
    probe fails; the probe never throws. The boundary is resolved for the same
    `searchType` the data will be read with.
  - Deliberately *not* "the newest date present in a `final` response": Search
    Console omits days with no traffic, so on a quiet property that reads a gap
    in traffic as a gap in publishing and drags every window back to the last
    day that happened to get a click.
  - That metadata is now surfaced by the API layer (`SearchAnalyticsResponse.metadata`),
    read defensively because the `googleapis` typings for webmasters v3 predate
    the field, and carried through the pagination helpers.
  - The anchor moves the current and previous windows together, so they stay
    equal in length — fixing the tail without introducing an unfair comparison.
  - The five opportunity tools, the query tools, the performance tools and both
    report tools all shared the same `getDateRange`, so all of them shift by
    the same 2–3 days. Numbers for a given period will not match figures
    produced before this change: the window is the same length but ends
    earlier. Explicit-date calls (`get_search_analytics`) are untouched.
  - Opportunity queries now send `dataState: 'final'` explicitly instead of
    inheriting it, and the tool `limitations` and README wording no longer
    describe the lag as something the caller must mentally correct for. The
    tools that take explicit dates (`get_search_analytics`, `compare_periods`)
    say what is true for *them* — that dates inside the unsettled range return
    partial numbers — rather than claiming a trimming they do not do.

- **Month-length windows no longer overshoot on month ends.** `getDateRange`
  moved the start date with `Date.setMonth`, which turns May 31 minus three
  months into March 2 and silently shortens the window; the start is now
  clamped to the last day of the target month (February 29 in a leap year).

- **`getPreviousPeriod` counts calendar days, not 24-hour blocks.** Subtracting
  fixed millisecond spans lands on the wrong date in a timezone where a day is
  occasionally 23 or 25 hours long, which would offset the comparison window by
  a day across a daylight-saving change.

- **`find_declining_content` now actually returns declining queries.** Its tool
  description promised "pages and queries losing traffic", but both API calls
  requested `dimensions: ['page']` — the query side was never fetched, so the
  description misled the calling model about what the tool returns. The tool now
  queries both dimensions for both periods (four parallel calls) and renders a
  `Top Declining Queries` table alongside the existing page table. A page can
  look flat while the individual queries feeding it collapse, which is precisely
  the case the tool previously could not surface.
  - The "nothing declined" early return now fires only when *both* pages and
    queries are clean, instead of suppressing query results whenever no page
    declined.
  - The page-based `Diagnosis Guide` and its three subsection headings are now
    rendered only when there are declining pages, rather than emitting empty
    headings.
  - Output states explicitly that page and query click totals overlap and must
    not be summed, and notes that Google's anonymized low-volume queries keep
    query totals from reconciling with page totals.

- **Total traffic losses are no longer reported as healthy.** Decline detection
  walked the *current* period's rows, so anything that lost all of its traffic —
  deindexed, removed, or fallen below Google's reporting threshold — vanished
  from that set and was silently skipped. The worst possible decline was the one
  case the tool could not see, and it would then claim everything "maintained or
  grew". Detection now walks the *previous* period and looks each value up in
  the current one, so disappearances surface as 100% declines flagged
  `missingFromCurrent`. Their current position renders as `gone` rather than a
  fabricated zero, they get their own "Gone from results entirely" summary row
  instead of polluting the position/CTR buckets, and a recommendation points at
  `inspect_url` for them first.

- **Search queries are escaped before being rendered into markdown tables.**
  Queries and URLs are attacker-influenced — anyone can make a page rank for a
  string they chose. An unescaped `|` corrupted the table, and a newline plus
  `##` let crafted text impersonate the server's own headings to whatever model
  consumed the output. `escapeTableCell()` now flattens CR/LF/tabs and escapes
  backslashes, pipes, and angle brackets. Applied inside `truncateUrl()` and
  `truncateQuery()`, which are used exclusively for table cells, so all five
  opportunity tools are covered.

- Markdown sections no longer render empty or contradictory. The `Diagnosis
  Guide` heading appears only when at least one of its categories is populated
  (previously it could print three empty subsection headings), the page-oriented
  summary table and recommendations are suppressed when only queries declined,
  and the declining-queries blurb no longer refers to a page table that is not
  there.

### Changed

- Decline detection extracted into an exported, dimension-agnostic
  `findDecliningItems()` helper, covered by 23 new unit tests
  (`tests/unit/declining-items.test.ts`). Previously the logic was inlined and
  hardcoded to pages, which is what allowed the dimension mismatch to go
  unnoticed.
- `find_quick_wins` description corrected: it returns query/page **pairs**
  (every output table has both a Query and a Page column), but the description
  called them "pages".

- **README rewritten from scratch against the actual source code.** The previous
  README described a different project entirely: it carried another package's
  name and npm badge, install commands that pulled an unrelated package from
  npm, and an absolute credentials path from someone else's machine. The new
  README documents what this server really does — all 39 tools grouped by
  module with a "when to use" note each, the five Google APIs it calls
  (Search Console `webmasters` v3 and `searchconsole` v1, Analytics Admin
  v1beta, Analytics Data v1beta, Site Verification v1), the real
  authentication precedence and environment variables, copy-paste MCP configs
  for Claude Code / Claude Desktop / Cursor, example prompts, and an honest
  limitations section.
- `package.json`: added `author`, `repository`, `homepage`, and `bugs` pointing
  at `stufently/google-webtools-mcp`; added `url-inspection` and `mcp-server`
  keywords.

### Added

- `LICENSE` — MIT, copyright 2026 stufently. The repository previously declared
  `"license": "MIT"` in `package.json` with no license file present.
