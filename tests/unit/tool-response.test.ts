import { describe, expect, it } from 'vitest';
import { createToolResponse, formatToolResponse } from '../../src/tools/schemas.js';

describe('formatToolResponse', () => {
  it('prints object data as compact JSON', () => {
    const data = { rows: [{ page: '/a b', clicks: 1 }], note: 'line\n  indented' };
    expect(formatToolResponse(createToolResponse(data, 'ok'))).toBe(
      '## Summary\nok\n\n## Data\n```json\n' + JSON.stringify(data) + '\n```',
    );
  });

  it('leaves Markdown data as it is', () => {
    expect(formatToolResponse(createToolResponse('| a |\n|  b |', 'ok'))).toBe(
      '## Summary\nok\n\n## Data\n| a |\n|  b |',
    );
  });
});
