import type { Job, SourceLink } from './types'

/**
 * Free web search fallback (DuckDuckGo lite HTML) used to attach real,
 * clickable "Verify Sources" links to every Winner Blueprint.
 * We only attach URLs actually returned by the search — never invent them.
 */
function decodeDdgLink(href: string): string | null {
  try {
    const normalized = href.startsWith('//') ? `https:${href}` : href
    const url = new URL(normalized)
    const target = url.searchParams.get('uddg')
    if (target) return decodeURIComponent(target)
    if (/^https?:\/\//.test(normalized) && !/duckduckgo\.com/.test(normalized)) return normalized
    return null
  } catch {
    return null
  }
}

function decodeBingLink(href: string): string | null {
  try {
    const url = new URL(href.startsWith('//') ? `https:${href}` : href)
    const u = url.searchParams.get('u')
    if (!u) return null
    let raw = u.startsWith('a1') ? u.slice(2) : u
    raw = raw.replace(/-/g, '+').replace(/_/g, '/')
    while (raw.length % 4) raw += '='
    const decoded = Buffer.from(raw, 'base64').toString('utf8')
    return /^https?:\/\//.test(decoded) ? decoded : null
  } catch {
    return null
  }
}

/** Bing HTML fallback used when DuckDuckGo rate-limits the host. */
export async function bingSearch(query: string, limit = 5): Promise<SourceLink[]> {
  try {
    const res = await fetch(`https://www.bing.com/search?q=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) return []
    const html = await res.text()
    const blocks = html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) || []
    const out: SourceLink[] = []
    for (const block of blocks) {
      if (out.length >= limit) break
      const m = block.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i)
      if (!m) continue
      const url = decodeBingLink(m[1].replace(/&amp;/g, '&'))
      if (!url || /bing\.com|microsoft\.com/.test(url)) continue
      const title = m[2]
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim()
      if (!title || out.some((x) => x.url === url)) continue
      out.push({ title: title.slice(0, 120), url })
    }
    return out
  } catch (err) {
    console.warn('[search] Bing failed:', err)
    return []
  }
}

export async function duckDuckGoSearch(query: string, limit = 5): Promise<SourceLink[]> {
  try {
    const res = await fetch(`https://lite.duckduckgo.com/lite/?q=${encodeURIComponent(query)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(20_000),
    })
    if (!res.ok) return []
    const html = await res.text()
    const out: SourceLink[] = []
    const re = /<a[^>]+href="([^"]+)"[^>]*class=['"]result-link['"][^>]*>([\s\S]*?)<\/a>/gi
    let m: RegExpExecArray | null
    while ((m = re.exec(html)) && out.length < limit) {
      const url = decodeDdgLink(m[1])
      if (!url) continue
      const title = m[2]
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, ' ')
        .trim()
      if (!title || out.some((x) => x.url === url)) continue
      out.push({ title: title.slice(0, 120), url })
    }
    return out
  } catch (err) {
    console.warn('[search] DuckDuckGo failed:', err)
    return []
  }
}

function sanitizeUrl(u: string): string | null {
  try {
    const url = new URL(u)
    if (!/^https?:$/.test(url.protocol)) return null
    if (/(\.pdf)(\?|$)/i.test(url.pathname)) return null
    return url.toString()
  } catch {
    return null
  }
}

/** Collect verified reference links for a role/company via a few targeted searches. */
export async function researchBlueprintSources(job: Job): Promise<SourceLink[]> {
  const queries = [
    `"${job.company}" "${job.title}" linkedin`,
    `"${job.company}" hiring manager "${job.title}"`,
    `"${job.company}" "${job.title}" portfolio OR github`,
    `"${job.company}" engineering blog OR team "${job.title}"`,
  ]
  const seen = new Set<string>()
  const links: SourceLink[] = []
  for (const q of queries) {
    let hits = await duckDuckGoSearch(q, 4)
    if (hits.length === 0) hits = await bingSearch(q, 4)
    if (hits.length === 0) hits = await duckDuckGoSearch(q, 4)
    for (const hit of hits) {
      const safe = sanitizeUrl(hit.url)
      if (!safe || seen.has(safe)) continue
      seen.add(safe)
      links.push({ title: hit.title, url: safe })
      if (links.length >= 6) return links
    }
    await new Promise((r) => setTimeout(r, 300))
  }
  return links
}
