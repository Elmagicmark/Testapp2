import type { HistoryEntry, NoteItem, RepeaterTab, RewriteRule } from './types';
import { SANDBOX_BASE_URL } from './httpUtils';

export const INITIAL_RULES: RewriteRule[] = [
  {
    id: 'rule-1',
    enabled: false,
    name: 'Inject Debug Header',
    type: 'match_replace',
    target: 'request_header',
    match: 'X-Debug-Mode: *',
    replace: 'X-Debug-Mode: enabled',
  },
  {
    id: 'rule-2',
    enabled: false,
    name: 'Upgrade Coupon Header',
    type: 'match_replace',
    target: 'request_body',
    match: '"SNAP10"',
    replace: '"GINGER20"',
  },
  {
    id: 'rule-3',
    enabled: true,
    name: 'Scope: Sandbox Lab',
    type: 'scope_include',
    target: 'url',
    match: 'lab.gingersnap.local',
    replace: '',
  },
];

export const INITIAL_REPEATER_TABS: RepeaterTab[] = [
  {
    id: 'rep-1',
    name: 'Tab 1 · Products',
    draft: {
      method: 'GET',
      url: `${SANDBOX_BASE_URL}/api/products?q=packet`,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Gingersnap-Mobile/1.0',
      },
      body: '',
    },
    revisions: [],
    activeRevisionIndex: -1,
  },
  {
    id: 'rep-2',
    name: 'Tab 2 · Coupon Test',
    draft: {
      method: 'POST',
      url: `${SANDBOX_BASE_URL}/api/coupon`,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ code: 'SNAP10' }, null, 2),
    },
    revisions: [],
    activeRevisionIndex: -1,
  },
];

export const INITIAL_HISTORY: HistoryEntry[] = [
  {
    id: 'seed-1',
    timestamp: new Date(Date.now() - 1000 * 60 * 7).toISOString(),
    source: 'browser',
    modified: false,
    isSandbox: true,
    request: {
      method: 'GET',
      url: `${SANDBOX_BASE_URL}/api/products`,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Gingersnap-Browser/1.0',
      },
      body: '',
    },
    response: {
      status: 200,
      statusText: 'OK',
      contentType: 'application/json; charset=utf-8',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Sandbox-Env': 'gingersnap-lab',
        'Cache-Control': 'no-store',
      },
      body: JSON.stringify(
        {
          count: 3,
          products: [
            { id: 101, sku: 'GS-HW-01', name: 'USB-C Packet Tap', price: 89 },
            { id: 102, sku: 'GS-BK-04', name: 'HTTP/2 Field Guide', price: 34 },
            { id: 103, sku: 'GS-SW-09', name: 'TLS Cert Kit', price: 24 },
          ],
        },
        null,
        2
      ),
      sizeBytes: 248,
      durationMs: 24,
    },
  },
  {
    id: 'seed-2',
    timestamp: new Date(Date.now() - 1000 * 60 * 4).toISOString(),
    source: 'browser',
    modified: false,
    isSandbox: true,
    request: {
      method: 'GET',
      url: `${SANDBOX_BASE_URL}/api/profile`,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Gingersnap-Browser/1.0',
      },
      body: '',
    },
    response: {
      status: 401,
      statusText: 'Unauthorized',
      contentType: 'application/json; charset=utf-8',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'X-Sandbox-Env': 'gingersnap-lab',
      },
      body: JSON.stringify(
        {
          error: 'Authentication required',
          hint: 'Add an Authorization header or sign in via /api/auth/login',
        },
        null,
        2
      ),
      sizeBytes: 112,
      durationMs: 18,
    },
  },
];

export const INITIAL_NOTES: NoteItem[] = [
  {
    id: 'note-1',
    title: 'Sandbox Lab Checklist',
    updatedAt: new Date().toISOString(),
    content: `# Lab Testing Notes

Use the built-in **Browser** tab against \`lab.gingersnap.local\` to generate real traffic without leaving the workbench.

## Quick Experiments
- Turn on **Intercept**, submit a coupon in the store, and swap \`SNAP10\` with \`GINGER20\` before forwarding.
- Send \`GET /api/orders/ORD-1001\` to **Intruder** and fuzz \`ORD-1001\` → \`ORD-1005\`.
- Sign in via the store panel to inspect the generated **JWT** inside the **Decoder** tab.
`,
  },
];
