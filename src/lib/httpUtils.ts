import type { HttpMethod, HttpRequestData, HttpResponseData, RewriteRule } from './types';

export const SANDBOX_BASE_URL = 'https://lab.gingersnap.local';

export function formatRawRequest(req: HttpRequestData): string {
  try {
    const parsed = new URL(req.url);
    const lines = [`${req.method} ${parsed.pathname}${parsed.search} HTTP/1.1`, `Host: ${parsed.host}`];
    for (const [key, val] of Object.entries(req.headers)) {
      if (key.toLowerCase() === 'host') continue;
      lines.push(`${key}: ${val}`);
    }
    return req.body ? `${lines.join('\r\n')}\r\n\r\n${req.body}` : lines.join('\r\n');
  } catch {
    const lines = [`${req.method} ${req.url} HTTP/1.1`];
    for (const [key, val] of Object.entries(req.headers)) {
      lines.push(`${key}: ${val}`);
    }
    return req.body ? `${lines.join('\r\n')}\r\n\r\n${req.body}` : lines.join('\r\n');
  }
}

export function parseRawRequest(raw: string, fallbackUrl: string): HttpRequestData | null {
  const normalized = raw.replace(/\r\n/g, '\n');
  const splitIdx = normalized.indexOf('\n\n');
  const headPart = splitIdx === -1 ? normalized : normalized.slice(0, splitIdx);
  const body = splitIdx === -1 ? '' : normalized.slice(splitIdx + 2);
  const lines = headPart.split('\n').map((l) => l.trimEnd());
  if (!lines.length || !lines[0].trim()) return null;

  const firstParts = lines[0].trim().split(/\s+/);
  const methodCandidate = (firstParts[0] || 'GET').toUpperCase() as HttpMethod;
  const pathOrUrl = firstParts[1] || '/';
  const headers: Record<string, string> = {};
  let hostHeader = '';

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    const value = line.slice(colon + 1).trim();
    if (!key) continue;
    if (key.toLowerCase() === 'host') {
      hostHeader = value;
    } else {
      headers[key] = value;
    }
  }

  let url = fallbackUrl;
  if (/^https?:\/\//i.test(pathOrUrl)) {
    url = pathOrUrl;
  } else {
    try {
      const base = new URL(fallbackUrl);
      const protocol = base.protocol;
      const host = hostHeader || base.host;
      url = `${protocol}//${host}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
    } catch {
      url = `https://${hostHeader || 'lab.gingersnap.local'}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
    }
  }

  const validMethods: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
  const method: HttpMethod = validMethods.includes(methodCandidate) ? methodCandidate : 'GET';

  return { method, url, headers, body };
}

export function formatRawResponse(resp: HttpResponseData): string {
  const lines = [`HTTP/1.1 ${resp.status} ${resp.statusText || ''}`.trim()];
  for (const [key, val] of Object.entries(resp.headers)) {
    lines.push(`${key}: ${val}`);
  }
  return resp.body ? `${lines.join('\r\n')}\r\n\r\n${resp.body}` : lines.join('\r\n');
}

export function tryPrettyJson(text: string): string {
  if (!text) return '';
  const trimmed = text.trim();
  if (!(trimmed.startsWith('{') || trimmed.startsWith('['))) return text;
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2);
  } catch {
    return text;
  }
}

export function toCurlCommand(req: HttpRequestData): string {
  const safeUrl = req.url.replace(/'/g, "'\\''");
  const parts = [`curl -i -X ${req.method} '${safeUrl}'`];
  for (const [key, val] of Object.entries(req.headers)) {
    parts.push(`-H '${key}: ${val.replace(/'/g, "'\\''")}'`);
  }
  if (req.body && req.method !== 'GET' && req.method !== 'HEAD') {
    parts.push(`--data-raw '${req.body.replace(/'/g, "'\\''")}'`);
  }
  return parts.join(' \\\n  ');
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function safeUrlParts(rawUrl: string): { host: string; path: string; protocol: string; params: string[] } {
  try {
    const u = new URL(rawUrl);
    return {
      host: u.host,
      path: `${u.pathname}${u.search}`,
      protocol: u.protocol.replace(':', ''),
      params: Array.from(u.searchParams.keys()),
    };
  } catch {
    return { host: 'unknown', path: rawUrl, protocol: 'http', params: [] };
  }
}

export function getMethodColorClasses(method: string): string {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'POST':
      return 'text-amber-600 dark:text-amber-400';
    case 'PUT':
    case 'PATCH':
      return 'text-sky-600 dark:text-sky-400';
    case 'DELETE':
      return 'text-rose-600 dark:text-rose-400';
    default:
      return 'text-slate-600 dark:text-slate-400';
  }
}

export function getStatusColorClasses(status: number): string {
  if (status >= 200 && status < 300) return 'text-emerald-600 dark:text-emerald-400';
  if (status >= 300 && status < 400) return 'text-amber-600 dark:text-amber-400';
  if (status >= 400) return 'text-rose-600 dark:text-rose-400';
  return 'text-slate-500 dark:text-slate-400';
}

export function applyRequestRules(req: HttpRequestData, rules: RewriteRule[]): { request: HttpRequestData; modified: boolean } {
  let modified = false;
  let url = req.url;
  let body = req.body;
  const headers: Record<string, string> = { ...req.headers };

  for (const rule of rules) {
    if (!rule.enabled || rule.type !== 'match_replace' || !rule.match) continue;
    if (rule.target === 'url' && url.includes(rule.match)) {
      url = url.split(rule.match).join(rule.replace);
      modified = true;
    } else if (rule.target === 'request_body' && body.includes(rule.match)) {
      body = body.split(rule.match).join(rule.replace);
      modified = true;
    } else if (rule.target === 'request_header') {
      // If match looks like "Key: Value", replace value or append header
      const colonIdx = rule.match.indexOf(':');
      if (colonIdx !== -1) {
        const key = rule.match.slice(0, colonIdx).trim();
        const val = rule.match.slice(colonIdx + 1).trim();
        const repColon = rule.replace.indexOf(':');
        if (repColon !== -1 && (val === '*' || headers[key] === val)) {
          const newKey = rule.replace.slice(0, repColon).trim();
          const newVal = rule.replace.slice(repColon + 1).trim();
          if (newKey) {
            headers[newKey] = newVal;
            modified = true;
          }
        }
      } else {
        for (const [k, v] of Object.entries(headers)) {
          if (v.includes(rule.match)) {
            headers[k] = v.split(rule.match).join(rule.replace);
            modified = true;
          }
        }
      }
    }
  }

  return { request: { ...req, url, headers, body }, modified };
}

export function applyResponseRules(resp: HttpResponseData, rules: RewriteRule[]): HttpResponseData {
  let body = resp.body;
  for (const rule of rules) {
    if (!rule.enabled || rule.type !== 'match_replace' || rule.target !== 'response_body' || !rule.match) continue;
    if (body.includes(rule.match)) {
      body = body.split(rule.match).join(rule.replace);
    }
  }
  return body === resp.body ? resp : { ...resp, body, sizeBytes: new Blob([body]).size };
}

export function isUrlInScope(url: string, rules: RewriteRule[]): boolean {
  const includes = rules.filter((r) => r.enabled && r.type === 'scope_include' && r.match.trim());
  const excludes = rules.filter((r) => r.enabled && r.type === 'scope_exclude' && r.match.trim());
  if (excludes.some((r) => url.toLowerCase().includes(r.match.trim().toLowerCase()))) return false;
  if (includes.length === 0) return true;
  return includes.some((r) => url.toLowerCase().includes(r.match.trim().toLowerCase()));
}

export async function sendThroughProxy(req: HttpRequestData): Promise<{ response: HttpResponseData; isSandbox?: boolean }> {
  try {
    const res = await fetch('/api/proxy/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: req.url,
        method: req.method,
        headers: req.headers,
        body: req.body,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return {
        response: {
          status: res.status || 502,
          statusText: data.error ? 'Proxy Error' : res.statusText,
          headers: {},
          body: data.error || 'Request failed.',
          contentType: 'text/plain',
          sizeBytes: (data.error || '').length,
          durationMs: data.durationMs || 0,
          error: data.error || 'Request failed.',
        },
      };
    }
    return {
      isSandbox: Boolean(data.isSandbox),
      response: {
        status: data.status,
        statusText: data.statusText || '',
        headers: data.headers || {},
        body: data.body || '',
        contentType: data.contentType || 'text/plain',
        sizeBytes: data.sizeBytes || 0,
        durationMs: data.durationMs || 0,
        truncated: Boolean(data.truncated),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Network error';
    return {
      response: {
        status: 0,
        statusText: 'Connection Failed',
        headers: {},
        body: message,
        contentType: 'text/plain',
        sizeBytes: message.length,
        durationMs: 0,
        error: message,
      },
    };
  }
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function computeLineDiff(before: string, after: string): Array<{ type: 'same' | 'removed' | 'added'; text: string }> {
  const a = before.replace(/\r\n/g, '\n').split('\n');
  const b = after.replace(/\r\n/g, '\n').split('\n');
  const maxLen = Math.max(a.length, b.length);
  const rows: Array<{ type: 'same' | 'removed' | 'added'; text: string }> = [];
  for (let i = 0; i < maxLen; i++) {
    const la = a[i];
    const lb = b[i];
    if (la === lb) {
      if (la !== undefined) rows.push({ type: 'same', text: la });
    } else {
      if (la !== undefined) rows.push({ type: 'removed', text: la });
      if (lb !== undefined) rows.push({ type: 'added', text: lb });
    }
  }
  return rows;
}
