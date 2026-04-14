import { describe, expect, it, vi } from 'vitest';

import { webSearch } from '../web-search';

describe('webSearch', () => {
  it('returns Google News RSS results when available', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          `<?xml version="1.0"?><rss><channel>
            <item>
              <title>OpenAI ships feature</title>
              <link>https://example.com/openai-feature</link>
              <description>Latest OpenAI update</description>
            </item>
          </channel></rss>`,
          { status: 200 },
        ),
      ),
    );

    const results = await webSearch('openai latest', 3);
    expect(results.length).toBe(1);
    expect(results[0]?.title).toContain('OpenAI');
    expect(results[0]?.url).toContain('example.com/openai-feature');
  });

  it('falls back to DuckDuckGo HTML when RSS has no items', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('<?xml version="1.0"?><rss><channel></channel></rss>', { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          `<html><body>
            <div class="result__body">
              <a class="result__a" href="https://example.com/ddg">DDG title</a>
              <div class="result__snippet">DDG snippet</div>
            </div>
          </body></html>`,
          { status: 200 },
        ),
      );

    vi.stubGlobal('fetch', fetchMock);

    const results = await webSearch('openai', 2);
    expect(results.length).toBe(1);
    expect(results[0]?.title).toBe('DDG title');
    expect(results[0]?.url).toBe('https://example.com/ddg');
  });
});
