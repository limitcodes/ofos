export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
}

function stripTags(input: string): string {
  return input.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<!\[CDATA\[|\]\]>/g, '');
}

function parseGoogleNewsRss(xml: string, maxResults: number): WebSearchResult[] {
  const results: WebSearchResult[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;

  for (const itemMatch of xml.matchAll(itemRegex)) {
    const item = itemMatch[1] ?? '';
    const title = decodeEntities(stripTags(item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '')).trim();
    const link = decodeEntities(stripTags(item.match(/<link>([\s\S]*?)<\/link>/)?.[1] ?? '')).trim();
    const snippet = decodeEntities(stripTags(item.match(/<description>([\s\S]*?)<\/description>/)?.[1] ?? '')).trim();

    if (!title || !link) {
      continue;
    }

    results.push({ title, url: link, snippet });
    if (results.length >= maxResults) {
      break;
    }
  }

  return results;
}

async function fetchGoogleNews(query: string, maxResults: number): Promise<WebSearchResult[]> {
  const endpoint = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'ofos-bot/1.0',
    },
  });

  if (!response.ok) {
    return [];
  }

  const xml = await response.text();
  return parseGoogleNewsRss(xml, maxResults);
}

async function fetchDuckDuckGoHtml(query: string, maxResults: number): Promise<WebSearchResult[]> {
  const endpoint = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
  const response = await fetch(endpoint, {
    headers: {
      'user-agent': 'ofos-bot/1.0',
    },
  });

  if (!response.ok) {
    return [];
  }

  const html = await response.text();
  const results: WebSearchResult[] = [];

  const blockRegex = /<div class="result(?:__body)?"[\s\S]*?<\/div>\s*<\/div>/g;
  const blocks = html.match(blockRegex) ?? [];

  for (const block of blocks) {
    const linkMatch = block.match(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!linkMatch) {
      continue;
    }

    const snippetMatch = block.match(/<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>/);

    const url = decodeEntities(linkMatch[1] ?? '').trim();
    const title = decodeEntities(stripTags(linkMatch[2] ?? '')).trim();
    const snippet = decodeEntities(stripTags(snippetMatch?.[1] ?? snippetMatch?.[2] ?? '')).trim();

    if (!url || !title) {
      continue;
    }

    results.push({ title, url, snippet });
    if (results.length >= maxResults) {
      break;
    }
  }

  return results;
}

export async function webSearch(query: string, maxResults = 5): Promise<WebSearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }

  const newsResults = await fetchGoogleNews(trimmed, maxResults);
  if (newsResults.length > 0) {
    return newsResults;
  }

  return fetchDuckDuckGoHtml(trimmed, maxResults);
}
