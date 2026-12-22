import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Shield,
  Terminal,
  Database,
  ShoppingCart,
  Search,
  KeyRound,
  Tag,
  Package,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import type { ConsoleLogItem, HttpRequestData, HttpResponseData, Locale } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { SANDBOX_BASE_URL, formatBytes } from '../lib/httpUtils';

interface BrowserViewProps {
  locale: Locale;
  strings: Strings;
  interceptEnabled: boolean;
  onToggleIntercept: () => void;
  consoleLogs: ConsoleLogItem[];
  onClearLogs: () => void;
  dispatchRequest: (
    req: HttpRequestData,
    source: 'browser'
  ) => Promise<{ response: HttpResponseData; dropped?: boolean }>;
  onSendToRepeater: (req: HttpRequestData) => void;
}

interface LabProduct {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
}

const DEFAULT_HEADERS = {
  Accept: 'application/json',
  'User-Agent': 'Gingersnap-Browser/1.0',
};

export function BrowserView({
  locale,
  strings,
  interceptEnabled,
  onToggleIntercept,
  consoleLogs,
  onClearLogs,
  dispatchRequest,
  onSendToRepeater,
}: BrowserViewProps) {
  const isAr = locale === 'ar';
  const [urlInput, setUrlInput] = useState(`${SANDBOX_BASE_URL}/api/products`);
  const [historyStack, setHistoryStack] = useState<string[]>([`${SANDBOX_BASE_URL}/api/products`]);
  const [stackIdx, setStackIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  // Built-in lab interactive state
  const [searchQuery, setSearchQuery] = useState('');
  const [products, setProducts] = useState<LabProduct[]>([
    { id: 101, sku: 'GS-HW-01', name: 'USB-C Packet Tap', category: 'Hardware', price: 89, stock: 14, description: 'Passive inline analyzer for lab diagnostics.' },
    { id: 102, sku: 'GS-BK-04', name: 'HTTP/2 Field Guide', category: 'Books', price: 34, stock: 42, description: 'Compact reference covering framing, HPACK, and flow control.' },
    { id: 103, sku: 'GS-SW-09', name: 'TLS Cert Kit', category: 'Utilities', price: 24, stock: 99, description: 'Test certificates and helper scripts for local staging setups.' },
    { id: 104, sku: 'GS-HW-07', name: 'Serial Debug Bridge', category: 'Hardware', price: 52, stock: 8, description: 'Dual-channel UART bridge with isolated voltage rails.' },
  ]);
  const [email, setEmail] = useState('tester@gingersnap.local');
  const [password, setPassword] = useState('lab-pass-123');
  const [authToken, setAuthToken] = useState('');
  const [couponCode, setCouponCode] = useState('SNAP10');
  const [orderId, setOrderId] = useState('ORD-1001');
  const [lastOutput, setLastOutput] = useState<{ status: number; body: string; sizeBytes: number; durationMs: number } | null>(null);
  const [externalPreview, setExternalPreview] = useState<{ url: string; contentType: string; body: string; status: number } | null>(null);
  const [previewMode, setPreviewMode] = useState<'rendered' | 'source'>('rendered');

  // Dockable DevTools pane
  const [dockTab, setDockTab] = useState<'console' | 'storage' | null>('console');
  const [storageRevision, setStorageRevision] = useState(0);

  const isSandboxMode = urlInput.startsWith(SANDBOX_BASE_URL) && !externalPreview;

  const navigateTo = async (targetUrl: string, pushHistory = true) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    setUrlInput(normalized);
    if (pushHistory) {
      const next = [...historyStack.slice(0, stackIdx + 1), normalized];
      setHistoryStack(next);
      setStackIdx(next.length - 1);
    }

    setLoading(true);
    const req: HttpRequestData = {
      method: 'GET',
      url: normalized,
      headers: {
        ...DEFAULT_HEADERS,
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: '',
    };
    const { response, dropped } = await dispatchRequest(req, 'browser');
    setLoading(false);

    if (dropped) {
      setLastOutput({ status: 0, body: isAr ? 'تم إسقاط الطلب بواسطة المعترض.' : 'Request dropped by interceptor.', sizeBytes: 0, durationMs: 0 });
      return;
    }

    setLastOutput({ status: response.status, body: response.body, sizeBytes: response.sizeBytes, durationMs: response.durationMs });

    if (normalized.startsWith(SANDBOX_BASE_URL)) {
      setExternalPreview(null);
      try {
        const parsed = JSON.parse(response.body);
        if (Array.isArray(parsed.products)) {
          setProducts(parsed.products);
        }
      } catch {
        // ignore non-JSON
      }
    } else {
      setExternalPreview({
        url: normalized,
        contentType: response.contentType,
        body: response.body,
        status: response.status,
      });
    }
  };

  const runLabAction = async (req: HttpRequestData, onSuccess?: (bodyText: string, status: number) => void) => {
    setUrlInput(req.url);
    setExternalPreview(null);
    setLoading(true);
    const { response, dropped } = await dispatchRequest(req, 'browser');
    setLoading(false);
    if (dropped) {
      setLastOutput({ status: 0, body: isAr ? 'تم إسقاط الطلب.' : 'Request dropped.', sizeBytes: 0, durationMs: 0 });
      return;
    }
    setLastOutput({ status: response.status, body: response.body, sizeBytes: response.sizeBytes, durationMs: response.durationMs });
    onSuccess?.(response.body, response.status);
  };

  const handleBack = () => {
    if (stackIdx > 0) {
      const nextIdx = stackIdx - 1;
      setStackIdx(nextIdx);
      void navigateTo(historyStack[nextIdx], false);
    }
  };

  const handleForward = () => {
    if (stackIdx < historyStack.length - 1) {
      const nextIdx = stackIdx + 1;
      setStackIdx(nextIdx);
      void navigateTo(historyStack[nextIdx], false);
    }
  };

  const storageEntries: Array<{ store: string; key: string; value: string }> = (() => {
    void storageRevision;
    const rows: Array<{ store: string; key: string; value: string }> = [];
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k) continue;
        const v = localStorage.getItem(k) || '';
        rows.push({ store: 'localStorage', key: k, value: v.length > 90 ? `${v.slice(0, 90)}…` : v });
      }
      if (authToken) {
        rows.unshift({ store: 'cookie', key: 'gs_lab_session', value: `${authToken.slice(0, 32)}…` });
      }
    } catch {
      // ignore storage access issues
    }
    return rows;
  })();

  const isHtmlResponse = externalPreview?.contentType.toLowerCase().includes('text/html');

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Address Bar */}
      <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419]">
        <div className="flex items-center gap-0.5 shrink-0" dir="ltr">
          <button
            type="button"
            onClick={handleBack}
            disabled={stackIdx <= 0}
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
            aria-label="Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleForward}
            disabled={stackIdx >= historyStack.length - 1}
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-35 cursor-pointer"
            aria-label="Forward"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => void navigateTo(urlInput, false)}
            className="p-1.5 rounded-md text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Reload"
          >
            <RotateCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void navigateTo(urlInput, true);
          }}
          className="flex-1 flex items-center gap-2 bg-slate-100 dark:bg-[#0B0D11] border border-slate-200 dark:border-white/[0.09] rounded-lg px-3 py-1.5 focus-within:border-orange-500/70"
          dir="ltr"
        >
          <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://lab.gingersnap.local/api/products or https://httpbin.org/get"
            className="flex-1 min-w-0 bg-transparent font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none text-left"
          />
          <button
            type="submit"
            className="text-xs font-medium text-orange-600 dark:text-orange-400 hover:text-orange-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAr ? 'انتقال' : 'Go'}
          </button>
        </form>

        <button
          type="button"
          onClick={onToggleIntercept}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            interceptEnabled
              ? 'bg-orange-600 text-white border-orange-600 hover:bg-orange-700'
              : 'bg-transparent text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.12] hover:bg-slate-100 dark:hover:bg-white/[0.06]'
          }`}
        >
          {interceptEnabled ? strings.interceptOn : strings.interceptOff}
        </button>
      </div>

      {/* Quick targets bar */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-slate-200 dark:border-white/[0.06] bg-slate-50/70 dark:bg-[#101217] overflow-x-auto">
        <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
          {isAr ? 'أهداف سريعة:' : 'Quick targets:'}
        </span>
        {[
          { label: isAr ? 'متجر المختبر' : 'Sandbox Lab', url: `${SANDBOX_BASE_URL}/api/products` },
          { label: 'httpbin /get', url: 'https://httpbin.org/get' },
          { label: 'JSONPlaceholder', url: 'https://jsonplaceholder.typicode.com/todos/1' },
          { label: 'example.com', url: 'https://example.com' },
        ].map((item) => (
          <button
            key={item.url}
            type="button"
            onClick={() => void navigateTo(item.url, true)}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 rounded hover:bg-slate-200/50 dark:hover:bg-white/[0.05] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {!item.url.startsWith(SANDBOX_BASE_URL) && <ExternalLink className="w-3 h-3 opacity-60" />}
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Viewport */}
      <div className="flex-1 min-h-0 overflow-auto bg-[#F6F7F9] dark:bg-[#0C0D10] p-4">
        {isSandboxMode ? (
          <div className="max-w-5xl mx-auto space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-slate-200 dark:border-white/[0.08]">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  {isAr ? 'مختبر التطبيقات التفاعلي (Sandbox Lab)' : 'Interactive Target Sandbox Lab'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAr
                    ? 'كل عملية هنا تُرسل طلباً حقيقياً عبر البروكسي الداخلي وتُلتقط مباشرة في السجل والاعتراض.'
                    : 'Every action sends a real HTTP request through the proxy engine straight into History and Intercept.'}
                </p>
              </div>
              {lastOutput && (
                <div className="flex items-center gap-2 text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>HTTP {lastOutput.status}</span>
                  <span aria-hidden="true">·</span>
                  <span>{lastOutput.durationMs} ms</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytes(lastOutput.sizeBytes)}</span>
                </div>
              )}
            </div>

            {/* Interactive Lab Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Auth Card */}
              <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <KeyRound className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>{isAr ? 'تسجيل الدخول و JWT' : 'Auth & JWT Login'}</span>
                </div>
                <div className="space-y-2" dir="ltr">
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email"
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="password"
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void runLabAction(
                        {
                          method: 'POST',
                          url: `${SANDBOX_BASE_URL}/api/auth/login`,
                          headers: { ...DEFAULT_HEADERS, 'Content-Type': 'application/json' },
                          body: JSON.stringify({ email, password }, null, 2),
                        },
                        (body) => {
                          try {
                            const data = JSON.parse(body);
                            if (data.token) setAuthToken(data.token);
                          } catch {
                            // ignore
                          }
                        }
                      )
                    }
                    className="flex-1 px-3 py-1.5 text-xs font-medium rounded-lg bg-orange-600 hover:bg-orange-700 text-white cursor-pointer"
                  >
                    {isAr ? 'إرسال POST /login' : 'POST /login'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void runLabAction({
                        method: 'GET',
                        url: `${SANDBOX_BASE_URL}/api/profile`,
                        headers: {
                          ...DEFAULT_HEADERS,
                          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
                        },
                        body: '',
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] hover:bg-slate-100 dark:hover:bg-white/[0.05] text-slate-700 dark:text-slate-200 whitespace-nowrap cursor-pointer"
                  >
                    {isAr ? 'الملف' : 'Profile'}
                  </button>
                </div>
              </section>

              {/* Coupon Card */}
              <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Tag className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>{isAr ? 'اختبار كوبون الخصم' : 'Coupon Validation'}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'جرّب الاعتراض لتغيير الكوبون إلى GINGER20 أو DEV25.' : 'Try intercepting to swap SNAP10 with GINGER20 or DEV25.'}
                </p>
                <div className="flex items-center gap-2" dir="ltr">
                  <input
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runLabAction({
                        method: 'POST',
                        url: `${SANDBOX_BASE_URL}/api/coupon`,
                        headers: { ...DEFAULT_HEADERS, 'Content-Type': 'application/json' },
                        body: JSON.stringify({ code: couponCode }, null, 2),
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 whitespace-nowrap cursor-pointer"
                  >
                    {isAr ? 'تطبيق' : 'Apply'}
                  </button>
                </div>
              </section>

              {/* Orders Lookup Card */}
              <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Package className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                  <span>{isAr ? 'فحص رقم الطلب' : 'Order Lookup'}</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'ممتاز لتجربة الفاحص (Intruder) على ORD-1001 إلى ORD-1005.' : 'Great for testing Intruder across ORD-1001 through ORD-1005.'}
                </p>
                <div className="flex items-center gap-2" dir="ltr">
                  <input
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    className="flex-1 px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      void runLabAction({
                        method: 'GET',
                        url: `${SANDBOX_BASE_URL}/api/orders/${encodeURIComponent(orderId)}`,
                        headers: DEFAULT_HEADERS,
                        body: '',
                      })
                    }
                    className="px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 whitespace-nowrap cursor-pointer"
                  >
                    {isAr ? 'جلب' : 'Fetch'}
                  </button>
                </div>
              </section>
            </div>

            {/* Product Search & List */}
            <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-white/[0.08]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isAr ? 'كتالوج المنتجات التجريبي' : 'Demo Store Catalog'}
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void runLabAction(
                      {
                        method: 'GET',
                        url: `${SANDBOX_BASE_URL}/api/search?q=${encodeURIComponent(searchQuery)}`,
                        headers: DEFAULT_HEADERS,
                        body: '',
                      },
                      (body) => {
                        try {
                          const data = JSON.parse(body);
                          if (Array.isArray(data.products)) setProducts(data.products);
                        } catch {
                          // ignore
                        }
                      }
                    );
                  }}
                  className="flex items-center gap-2"
                >
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08]">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isAr ? 'بحث في المنتجات…' : 'Search products…'}
                      className="bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none w-36"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
                  >
                    {isAr ? 'بحث' : 'Filter'}
                  </button>
                </form>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:gap-px md:bg-slate-200 dark:md:bg-white/[0.06]">
                {products.map((p) => (
                  <div key={p.id} className="bg-white dark:bg-[#121419] p-4 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{p.description}</div>
                      <div className="text-[11px] font-mono text-slate-400 mt-1.5 tabular-nums">
                        {p.sku} · {p.category} · ${p.price}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void runLabAction({
                          method: 'POST',
                          url: `${SANDBOX_BASE_URL}/api/cart`,
                          headers: { ...DEFAULT_HEADERS, 'Content-Type': 'application/json' },
                          body: JSON.stringify({ productId: p.id, quantity: 1 }, null, 2),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] hover:border-orange-500/60 hover:text-orange-600 dark:hover:text-orange-400 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      <span>{isAr ? 'أضف' : 'Add'}</span>
                    </button>
                  </div>
                ))}
              </div>
            </section>

            {/* Latest raw JSON response preview */}
            {lastOutput && (
              <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#14171D]">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {isAr ? 'آخر استجابة HTTP' : 'Latest HTTP Response'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onSendToRepeater({
                        method: 'GET',
                        url: urlInput,
                        headers: DEFAULT_HEADERS,
                        body: '',
                      })
                    }
                    className="text-xs text-orange-600 dark:text-orange-400 hover:underline cursor-pointer"
                  >
                    {isAr ? 'فتح في المكرر' : 'Open in Repeater'}
                  </button>
                </div>
                <pre dir="ltr" className="p-3.5 text-xs font-mono text-slate-700 dark:text-slate-300 overflow-auto max-h-52 text-left whitespace-pre-wrap break-all">
                  {lastOutput.body}
                </pre>
              </section>
            )}
          </div>
        ) : (
          <div className="h-full flex flex-col bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-600 dark:text-slate-300 truncate" dir="ltr">
                <span>HTTP {externalPreview?.status}</span>
                <span>·</span>
                <span className="truncate">{externalPreview?.url}</span>
              </div>
              <div className="flex items-center gap-1">
                {isHtmlResponse && (
                  <>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('rendered')}
                      className={`px-2 py-1 text-xs rounded-md cursor-pointer ${
                        previewMode === 'rendered'
                          ? 'bg-orange-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {isAr ? 'معاينة معزولة' : 'Sandboxed View'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('source')}
                      className={`px-2 py-1 text-xs rounded-md cursor-pointer ${
                        previewMode === 'source'
                          ? 'bg-orange-600 text-white'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      {isAr ? 'المصدر' : 'Source'}
                    </button>
                  </>
                )}
              </div>
            </div>
            {isHtmlResponse && previewMode === 'rendered' ? (
              <iframe
                title="Sandboxed response preview"
                sandbox=""
                srcDoc={externalPreview?.body || ''}
                className="flex-1 w-full bg-white border-0"
              />
            ) : (
              <pre dir="ltr" className="flex-1 p-4 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-auto whitespace-pre-wrap break-all text-left">
                {externalPreview?.body}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Bottom Dockable Console & Storage */}
      <div className="border-t border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419] shrink-0">
        <div className="flex items-center justify-between px-3 py-1.5">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setDockTab(dockTab === 'console' ? null : 'console')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                dockTab === 'console'
                  ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>{isAr ? 'الطرفية والسجل' : 'Console'}</span>
              <span className="font-mono text-[11px] opacity-70 tabular-nums">{consoleLogs.length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setStorageRevision((r) => r + 1);
                setDockTab(dockTab === 'storage' ? null : 'storage');
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md cursor-pointer ${
                dockTab === 'storage'
                  ? 'bg-slate-100 dark:bg-white/[0.08] text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>{isAr ? 'التخزين والكوكيز' : 'Storage'}</span>
            </button>
          </div>
          {dockTab === 'console' && consoleLogs.length > 0 && (
            <button
              type="button"
              onClick={onClearLogs}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-500 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>{strings.common.clear}</span>
            </button>
          )}
        </div>

        {dockTab === 'console' && (
          <div className="h-28 overflow-auto border-t border-slate-100 dark:border-white/[0.05] px-3 py-2 font-mono text-[11.5px] space-y-1 bg-slate-50/50 dark:bg-[#0C0D10]" dir="ltr">
            {consoleLogs.length === 0 ? (
              <div className="text-slate-400 text-left">No console messages captured yet.</div>
            ) : (
              consoleLogs.map((log) => (
                <div key={log.id} className="flex items-start gap-2.5 text-left">
                  <span className="text-slate-400 shrink-0 tabular-nums">{log.timestamp}</span>
                  <span
                    className={`shrink-0 uppercase text-[10px] font-semibold ${
                      log.level === 'error'
                        ? 'text-rose-500'
                        : log.level === 'warn'
                        ? 'text-amber-500'
                        : 'text-emerald-500'
                    }`}
                  >
                    {log.level}
                  </span>
                  <span className="text-slate-700 dark:text-slate-300 break-all">{log.message}</span>
                </div>
              ))
            )}
          </div>
        )}

        {dockTab === 'storage' && (
          <div className="h-28 overflow-auto border-t border-slate-100 dark:border-white/[0.05] bg-slate-50/50 dark:bg-[#0C0D10]" dir="ltr">
            <table className="w-full text-left text-[11.5px] font-mono">
              <tbody className="divide-y divide-slate-200/70 dark:divide-white/[0.05]">
                {storageEntries.map((entry, idx) => (
                  <tr key={`${entry.store}-${entry.key}-${idx}`}>
                    <td className="px-3 py-1.5 text-slate-400 whitespace-nowrap w-28">{entry.store}</td>
                    <td className="px-3 py-1.5 text-orange-700 dark:text-orange-400 whitespace-nowrap">{entry.key}</td>
                    <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300 truncate max-w-md">{entry.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
