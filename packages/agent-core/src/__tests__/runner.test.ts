import { describe, expect, it, vi } from 'vitest';

import { runAgentTurn } from '../runner';

describe('runAgentTurn', () => {
  it('executes planned tools and returns parsed final output', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    needs_web_search: true,
                    web_search_query: 'OpenAI latest',
                    needs_datetime: true,
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          `<?xml version="1.0"?><rss><channel>
            <item><title>OpenAI headline</title><link>https://example.com/h</link><description>Snippet</description></item>
          </channel></rss>`,
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    reply: 'Here is the latest update plus current UTC date.',
                    memory_update: null,
                    schedule: null,
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    vi.stubGlobal('fetch', fetchMock);

    const result = await runAgentTurn({
      ownerEmail: 'owner@example.com',
      userPrompt: 'What is the latest OpenAI news and current UTC date?',
      memory: null,
      threadMessages: [],
      apiKey: 'test-key',
      nowIso: '2026-04-15T00:00:00.000Z',
    });

    expect(result.replyText).toContain('latest');
    expect(result.executedTools.map((tool) => tool.name)).toEqual(['web-search', 'datetime']);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('falls back when final model output is not parseable JSON', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    needs_web_search: false,
                    web_search_query: null,
                    needs_datetime: false,
                  }),
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: 'plain text fallback response',
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    vi.stubGlobal('fetch', fetchMock);

    const result = await runAgentTurn({
      ownerEmail: 'owner@example.com',
      userPrompt: 'Hello',
      memory: null,
      threadMessages: [],
      apiKey: 'test-key',
    });

    expect(result.replyText).toContain('plain text fallback response');
    expect(result.executedTools.length).toBe(0);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
