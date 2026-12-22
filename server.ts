import express, { type Request, type Response } from 'express';
import dns from 'dns';
import http from 'http';
import https from 'https';
import net from 'net';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB cap
const REQUEST_TIMEOUT_MS = 10_000;
const ALLOWED_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);
const BLOCKED_PORTS = new Set([21, 22, 23, 25, 53, 110, 143, 445, 465, 587, 993, 995, 1433, 1521, 2375, 2376, 3306, 3389, 5432, 5900, 6379, 9200, 11211, 27017]);
const FORBIDDEN_REQ_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailers',
  'transfer-encoding',
  'upgrade',
  'content-length',
]);
const SANDBOX_HOST = 'lab.gingersnap.local';

// Simple per-IP in-memory rate limiter for outbound proxy requests
const rateMap = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 90;

function checkRateLimit(clientKey: string): boolean {
  const now = Date.now();
  const entry = rateMap.get(clientKey);
  if (!entry || now > entry.resetAt) {
    rateMap.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

// Periodically prune expired rate-limit entries
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of rateMap.entries()) {
    if (now > entry.resetAt) rateMap.delete(key);
  }
}, RATE_LIMIT_WINDOW_MS).unref();

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || Number(p) > 255)) {
    return true;
  }
  const n = ipv4ToInt(ip);
  const ranges: Array<[number, number]> = [
    [ipv4ToInt('0.0.0.0'), ipv4ToInt('0.255.255.255')],
    [ipv4ToInt('10.0.0.0'), ipv4ToInt('10.255.255.255')],
    [ipv4ToInt('100.64.0.0'), ipv4ToInt('100.127.255.255')],
    [ipv4ToInt('127.0.0.0'), ipv4ToInt('127.255.255.255')],
    [ipv4ToInt('169.254.0.0'), ipv4ToInt('169.254.255.255')],
    [ipv4ToInt('172.16.0.0'), ipv4ToInt('172.31.255.255')],
    [ipv4ToInt('192.0.0.0'), ipv4ToInt('192.0.0.255')],
    [ipv4ToInt('192.0.2.0'), ipv4ToInt('192.0.2.255')],
    [ipv4ToInt('192.168.0.0'), ipv4ToInt('192.168.255.255')],
    [ipv4ToInt('198.18.0.0'), ipv4ToInt('198.19.255.255')],
    [ipv4ToInt('198.51.100.0'), ipv4ToInt('198.51.100.255')],
    [ipv4ToInt('203.0.113.0'), ipv4ToInt('203.0.113.255')],
    [ipv4ToInt('224.0.0.0'), ipv4ToInt('255.255.255.255')],
  ];
  return ranges.some(([start, end]) => n >= start && n <= end);
}

function isPrivateOrReservedIP(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  const family = net.isIP(ip);
  if (family === 4) return isPrivateOrReservedIPv4(ip);
  if (family === 6) {
    if (ip === '::' || ip === '::1') return true;
    // IPv4-mapped IPv6 ::ffff:a.b.c.d
    const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateOrReservedIPv4(mapped[1]);
    // Hex IPv4-mapped IPv6 ::ffff:xxxx:xxxx
    const hexMapped = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1], 16);
      const lo = parseInt(hexMapped[2], 16);
      const dotted = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIPv4(dotted);
    }
    const first = ip.split(':')[0];
    const prefix = parseInt(first || '0', 16);
    if ((prefix & 0xfe00) === 0xfc00) return true; // fc00::/7 unique local
    if ((prefix & 0xffc0) === 0xfe80) return true; // fe80::/10 link-local
    if ((prefix & 0xff00) === 0xff00) return true; // ff00::/8 multicast
    return false;
  }
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h === 'metadata.google.internal' ||
    h === 'metadata'
  ) {
    return true;
  }
  if (net.isIP(h)) return isPrivateOrReservedIP(h);
  return false;
}

interface SandboxProduct {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
}

const SANDBOX_PRODUCTS: SandboxProduct[] = [
  { id: 101, sku: 'GS-HW-01', name: 'USB-C Packet Tap', category: 'Hardware', price: 89, stock: 14, description: 'Passive inline analyzer for lab diagnostics.' },
  { id: 102, sku: 'GS-BK-04', name: 'HTTP/2 Field Guide', category: 'Books', price: 34, stock: 42, description: 'Compact reference covering framing, HPACK, and flow control.' },
  { id: 103, sku: 'GS-SW-09', name: 'TLS Cert Kit', category: 'Utilities', price: 24, stock: 99, description: 'Test certificates and helper scripts for local staging setups.' },
  { id: 104, sku: 'GS-HW-07', name: 'Serial Debug Bridge', category: 'Hardware', price: 52, stock: 8, description: 'Dual-channel UART bridge with isolated voltage rails.' },
  { id: 105, sku: 'GS-AC-02', name: 'RF Shielded Pouch', category: 'Accessories', price: 29, stock: 26, description: 'Faraday storage sleeve for test handsets.' },
  { id: 106, sku: 'GS-BK-11', name: 'API Security Patterns', category: 'Books', price: 41, stock: 19, description: 'Practical checklist for authentication, limits, and validation.' },
];

const SANDBOX_ORDERS: Record<string, { id: string; customer: string; status: string; total: number; items: string[]; createdAt: string }> = {
  'ORD-1001': { id: 'ORD-1001', customer: 'demo_user', status: 'shipped', total: 123, items: ['USB-C Packet Tap', 'HTTP/2 Field Guide'], createdAt: '2026-12-10T09:15:00Z' },
  'ORD-1002': { id: 'ORD-1002', customer: 'demo_user', status: 'processing', total: 29, items: ['RF Shielded Pouch'], createdAt: '2026-12-18T14:42:00Z' },
  'ORD-1003': { id: 'ORD-1003', customer: 'team_lead', status: 'delivered', total: 93, items: ['Serial Debug Bridge', 'API Security Patterns'], createdAt: '2026-12-03T11:05:00Z' },
  'ORD-1004': { id: 'ORD-1004', customer: 'qa_tester', status: 'cancelled', total: 24, items: ['TLS Cert Kit'], createdAt: '2026-11-29T18:20:00Z' },
  'ORD-1005': { id: 'ORD-1005', customer: 'demo_user', status: 'pending', total: 178, items: ['USB-C Packet Tap x2'], createdAt: '2026-12-21T07:50:00Z' },
};

const VALID_COUPONS: Record<string, { discountPercent: number; label: string }> = {
  SNAP10: { discountPercent: 10, label: '10% Welcome Discount' },
  GINGER20: { discountPercent: 20, label: '20% Lab Promo' },
  DEV25: { discountPercent: 25, label: '25% Developer Bundle' },
};

function sanitizeHeaders(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  if (Array.isArray(input)) {
    for (const item of input) {
      if (item && typeof item.key === 'string' && typeof item.value === 'string' && item.enabled !== false) {
        const key = item.key.trim();
        if (key && /^[a-zA-Z0-9-]+$/.test(key) && !FORBIDDEN_REQ_HEADERS.has(key.toLowerCase())) {
          out[key] = item.value.replace(/[\r\n]/g, '');
        }
      }
    }
    return out;
  }
  for (const [rawKey, rawVal] of Object.entries(input as Record<string, unknown>)) {
    const key = rawKey.trim();
    if (key && typeof rawVal === 'string' && /^[a-zA-Z0-9-]+$/.test(key) && !FORBIDDEN_REQ_HEADERS.has(key.toLowerCase())) {
      out[key] = rawVal.replace(/[\r\n]/g, '');
    }
  }
  return out;
}

function handleSandboxRequest(
  method: string,
  parsedUrl: URL,
  headers: Record<string, string>,
  body: string
): {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  contentType: string;
} {
  const pathname = parsedUrl.pathname;
  const reqId = `gs-${crypto.randomBytes(4).toString('hex')}`;
  const baseHeaders: Record<string, string> = {
    'X-Request-Id': reqId,
    'X-Sandbox-Env': 'gingersnap-lab',
    'Cache-Control': 'no-store',
    'Server': 'Gingersnap-Lab',
    'Date': new Date().toUTCString(),
  };

  const jsonResp = (status: number, statusText: string, payload: unknown, extraHeaders: Record<string, string> = {}) => {
    const serialized = JSON.stringify(payload, null, 2);
    return {
      status,
      statusText,
      contentType: 'application/json; charset=utf-8',
      headers: {
        ...baseHeaders,
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': String(Buffer.byteLength(serialized, 'utf8')),
        ...extraHeaders,
      },
      body: serialized,
    };
  };

  const lowerHeaders: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) lowerHeaders[k.toLowerCase()] = v;

  const parseJsonBody = (): Record<string, unknown> => {
    if (!body) return {};
    try {
      const parsed = JSON.parse(body);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };

  // GET /api/products or /api/search
  if (method === 'GET' && (pathname === '/api/products' || pathname === '/api/search')) {
    const q = (parsedUrl.searchParams.get('q') || '').trim().toLowerCase();
    const category = (parsedUrl.searchParams.get('category') || '').trim().toLowerCase();
    const items = SANDBOX_PRODUCTS.filter((p) => {
      const matchQ = !q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
      const matchCat = !category || category === 'all' || p.category.toLowerCase() === category;
      return matchQ && matchCat;
    });
    return jsonResp(200, 'OK', { query: q || null, category: category || 'all', count: items.length, products: items });
  }

  // GET /api/products/:id
  const prodMatch = pathname.match(/^\/api\/products\/(\d+)$/);
  if (method === 'GET' && prodMatch) {
    const found = SANDBOX_PRODUCTS.find((p) => p.id === Number(prodMatch[1]));
    if (!found) return jsonResp(404, 'Not Found', { error: 'Product not found', id: prodMatch[1] });
    return jsonResp(200, 'OK', { product: found });
  }

  // POST /api/auth/login
  if (method === 'POST' && pathname === '/api/auth/login') {
    const data = parseJsonBody();
    const email = String(data.email || '');
    const password = String(data.password || '');
    if (!email || !password) {
      return jsonResp(400, 'Bad Request', { error: 'Missing email or password' });
    }
    const tokenPayload = Buffer.from(
      JSON.stringify({ sub: email, role: 'tester', scope: 'lab:read lab:write', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 })
    ).toString('base64url');
    const tokenHeader = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const fakeSig = crypto.createHmac('sha256', 'sandbox-lab-only').update(`${tokenHeader}.${tokenPayload}`).digest('base64url');
    const demoJwt = `${tokenHeader}.${tokenPayload}.${fakeSig}`;
    return jsonResp(
      200,
      'OK',
      {
        authenticated: true,
        user: { email, displayName: email.split('@')[0] || 'demo_user', role: 'tester' },
        token: demoJwt,
        note: 'Simulated lab session token for request inspection.',
      },
      {
        'Set-Cookie': `gs_lab_session=${reqId}; Path=/; HttpOnly; SameSite=Lax`,
        'X-RateLimit-Remaining': '49',
      }
    );
  }

  // GET /api/profile
  if (method === 'GET' && pathname === '/api/profile') {
    const hasAuth = Boolean(lowerHeaders['authorization'] || (lowerHeaders['cookie'] && lowerHeaders['cookie'].includes('gs_lab_session')));
    if (!hasAuth) {
      return jsonResp(401, 'Unauthorized', {
        error: 'Authentication required',
        hint: 'Add an Authorization header or sign in via /api/auth/login',
      });
    }
    return jsonResp(200, 'OK', {
      user: { id: 'usr_9042', username: 'demo_user', role: 'tester', tier: 'standard', notifications: true },
      preferences: { locale: 'en', compactTables: false },
    });
  }

  // PUT / PATCH /api/profile
  if ((method === 'PUT' || method === 'PATCH') && pathname === '/api/profile') {
    const data = parseJsonBody();
    return jsonResp(200, 'OK', {
      updated: true,
      receivedFields: Object.keys(data),
      profile: { id: 'usr_9042', username: String(data.username || 'demo_user'), role: 'tester', tier: String(data.tier || 'standard') },
    });
  }

  // GET /api/orders or /api/orders/:id
  if (method === 'GET' && pathname === '/api/orders') {
    return jsonResp(200, 'OK', { orders: Object.values(SANDBOX_ORDERS) });
  }
  const orderMatch = pathname.match(/^\/api\/orders\/([^/]+)$/);
  if (method === 'GET' && orderMatch) {
    const order = SANDBOX_ORDERS[orderMatch[1].toUpperCase()];
    if (!order) return jsonResp(404, 'Not Found', { error: 'Order not found', requestedId: orderMatch[1] });
    return jsonResp(200, 'OK', { order });
  }

  // POST /api/cart
  if (method === 'POST' && pathname === '/api/cart') {
    const data = parseJsonBody();
    const productId = Number(data.productId || 101);
    const quantity = Math.max(1, Math.min(20, Number(data.quantity || 1)));
    const product = SANDBOX_PRODUCTS.find((p) => p.id === productId);
    if (!product) return jsonResp(404, 'Not Found', { error: 'Product not found', productId });
    return jsonResp(201, 'Created', {
      cartItem: { productId: product.id, name: product.name, unitPrice: product.price, quantity, lineTotal: product.price * quantity },
    });
  }

  // POST /api/coupon
  if (method === 'POST' && pathname === '/api/coupon') {
    const data = parseJsonBody();
    const code = String(data.code || '').trim().toUpperCase();
    const match = VALID_COUPONS[code];
    if (!match) return jsonResp(422, 'Unprocessable Entity', { valid: false, code, error: 'Coupon code not recognized' });
    return jsonResp(200, 'OK', { valid: true, code, ...match });
  }

  // POST /api/feedback or DELETE /api/cart/:id
  if (method === 'DELETE' && pathname.startsWith('/api/cart/')) {
    return jsonResp(200, 'OK', { removed: true, itemId: pathname.split('/').pop() });
  }

  // OPTIONS preflight
  if (method === 'OPTIONS') {
    return {
      status: 204,
      statusText: 'No Content',
      contentType: 'text/plain',
      headers: {
        ...baseHeaders,
        'Allow': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      },
      body: '',
    };
  }

  // Echo endpoint for arbitrary testing
  if (pathname === '/api/echo') {
    return jsonResp(200, 'OK', {
      method,
      path: pathname,
      query: Object.fromEntries(parsedUrl.searchParams.entries()),
      headers,
      body: body || null,
    });
  }

  // Health/home
  if (method === 'GET' && (pathname === '/' || pathname === '/health')) {
    return jsonResp(200, 'OK', {
      service: 'Gingersnap Sandbox Lab',
      status: 'ready',
      endpoints: [
        'GET /api/products',
        'GET /api/products/:id',
        'GET /api/search?q=packet',
        'POST /api/auth/login',
        'GET /api/profile',
        'PATCH /api/profile',
        'GET /api/orders/:id',
        'POST /api/cart',
        'POST /api/coupon',
        'ANY /api/echo',
      ],
    });
  }

  return jsonResp(404, 'Not Found', { error: 'Route not found in sandbox lab', method, path: pathname });
}

async function resolveSafePublicIp(hostname: string): Promise<string> {
  const cleanHost = hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(cleanHost)) {
    throw new Error('Blocked destination: local or private hosts are not permitted.');
  }
  if (net.isIP(cleanHost)) {
    if (isPrivateOrReservedIP(cleanHost)) {
      throw new Error('Blocked destination: private or reserved IP address.');
    }
    return cleanHost;
  }
  const records = await dns.promises.lookup(cleanHost, { all: true });
  if (!records || records.length === 0) {
    throw new Error('Could not resolve hostname.');
  }
  for (const record of records) {
    if (isPrivateOrReservedIP(record.address)) {
      throw new Error('Blocked destination: hostname resolved to a private or reserved address.');
    }
  }
  return records[0].address;
}

interface OutboundResult {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  truncated: boolean;
}

function sendPinnedHttpRequest(
  targetUrl: URL,
  resolvedIp: string,
  method: string,
  headers: Record<string, string>,
  body: string
): Promise<OutboundResult> {
  return new Promise((resolve, reject) => {
    const isHttps = targetUrl.protocol === 'https:';
    const port = targetUrl.port ? Number(targetUrl.port) : isHttps ? 443 : 80;
    const reqHeaders: Record<string, string> = {
      'User-Agent': 'Gingersnap-Workbench/1.0',
      Accept: '*/*',
      ...headers,
      Host: targetUrl.host,
    };
    const bodyBuf = method !== 'GET' && method !== 'HEAD' && body ? Buffer.from(body, 'utf8') : null;
    if (bodyBuf) {
      reqHeaders['Content-Length'] = String(bodyBuf.byteLength);
    }

    const requestOptions: https.RequestOptions = {
      hostname: resolvedIp,
      port,
      path: `${targetUrl.pathname}${targetUrl.search}`,
      method,
      headers: reqHeaders,
      timeout: REQUEST_TIMEOUT_MS,
      servername: net.isIP(targetUrl.hostname) ? undefined : targetUrl.hostname,
      family: net.isIP(resolvedIp) === 6 ? 6 : 4,
    };

    const transport = isHttps ? https : http;
    const req = transport.request(requestOptions, (res) => {
      const chunks: Buffer[] = [];
      let total = 0;
      let truncated = false;

      res.on('data', (chunk: Buffer) => {
        if (total >= MAX_BODY_BYTES) {
          truncated = true;
          res.destroy();
          return;
        }
        const remaining = MAX_BODY_BYTES - total;
        if (chunk.byteLength > remaining) {
          chunks.push(chunk.subarray(0, remaining));
          total += remaining;
          truncated = true;
          res.destroy();
        } else {
          chunks.push(chunk);
          total += chunk.byteLength;
        }
      });

      const finalize = () => {
        const respHeaders: Record<string, string> = {};
        for (const [key, val] of Object.entries(res.headers)) {
          if (val === undefined) continue;
          respHeaders[key] = Array.isArray(val) ? val.join('\n') : String(val);
        }
        const rawText = Buffer.concat(chunks).toString('utf8');
        resolve({
          status: res.statusCode || 0,
          statusText: res.statusMessage || '',
          headers: respHeaders,
          body: rawText,
          contentType: respHeaders['content-type'] || 'text/plain',
          truncated,
        });
      };

      res.on('end', finalize);
      res.on('close', finalize);
    });

    req.on('timeout', () => {
      req.destroy(new Error('Request timed out after 10 seconds.'));
    });
    req.on('error', (err) => reject(err));

    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'gingersnap' });
  });

  app.post('/api/proxy/request', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment before sending more requests.' });
      return;
    }

    const { url: rawUrl, method: rawMethod, headers: rawHeaders, body: rawBody } = req.body || {};
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
      res.status(400).json({ error: 'A valid HTTP or HTTPS URL is required.' });
      return;
    }

    const method = typeof rawMethod === 'string' ? rawMethod.trim().toUpperCase() : 'GET';
    if (!ALLOWED_METHODS.has(method)) {
      res.status(400).json({ error: `Unsupported HTTP method: ${method}` });
      return;
    }

    let targetUrl: URL;
    try {
      targetUrl = new URL(rawUrl.trim());
    } catch {
      res.status(400).json({ error: 'Invalid URL format. Include http:// or https://.' });
      return;
    }

    if (targetUrl.protocol !== 'http:' && targetUrl.protocol !== 'https:') {
      res.status(400).json({ error: 'Only http:// and https:// URLs are allowed.' });
      return;
    }

    if (targetUrl.username || targetUrl.password) {
      res.status(400).json({ error: 'Embedded credentials in URLs are not permitted.' });
      return;
    }

    const cleanHeaders = sanitizeHeaders(rawHeaders);
    const bodyStr = typeof rawBody === 'string' ? rawBody : '';
    const startTime = Date.now();

    // Route built-in Sandbox Lab internally without any outbound network call
    if (targetUrl.hostname.toLowerCase() === SANDBOX_HOST) {
      const result = handleSandboxRequest(method, targetUrl, cleanHeaders, bodyStr);
      const durationMs = Math.max(4, Date.now() - startTime + 12 + Math.floor(Math.random() * 18));
      res.json({
        ok: true,
        isSandbox: true,
        requestUrl: targetUrl.toString(),
        method,
        status: result.status,
        statusText: result.statusText,
        headers: result.headers,
        body: result.body,
        contentType: result.contentType,
        sizeBytes: Buffer.byteLength(result.body, 'utf8'),
        durationMs,
        truncated: false,
      });
      return;
    }

    const port = targetUrl.port ? Number(targetUrl.port) : targetUrl.protocol === 'https:' ? 443 : 80;
    if (!Number.isInteger(port) || port < 1 || port > 65535 || BLOCKED_PORTS.has(port)) {
      res.status(400).json({ error: `Destination port ${port} is blocked for safety.` });
      return;
    }

    try {
      const resolvedIp = await resolveSafePublicIp(targetUrl.hostname);
      const result = await sendPinnedHttpRequest(targetUrl, resolvedIp, method, cleanHeaders, bodyStr);
      const durationMs = Date.now() - startTime;
      res.json({
        ok: true,
        isSandbox: false,
        requestUrl: targetUrl.toString(),
        method,
        status: result.status,
        statusText: result.statusText,
        headers: result.headers,
        body: result.body,
        contentType: result.contentType,
        sizeBytes: Buffer.byteLength(result.body, 'utf8'),
        durationMs,
        truncated: result.truncated,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Network request failed.';
      res.status(502).json({
        ok: false,
        error: message,
        durationMs: Date.now() - startTime,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Gingersnap server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
