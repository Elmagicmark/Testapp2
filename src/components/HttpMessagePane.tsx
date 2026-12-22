import { useEffect, useRef, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import type { HttpRequestData, HttpResponseData } from '../lib/types';
import type { Strings } from '../lib/i18n';
import {
  computeLineDiff,
  formatRawRequest,
  formatRawResponse,
  tryPrettyJson,
} from '../lib/httpUtils';

interface RequestViewProps {
  request: HttpRequestData;
  originalRequest?: HttpRequestData;
  strings: Strings;
  editable?: boolean;
  onChange?: (next: HttpRequestData) => void;
}

export function RequestPane({
  request,
  originalRequest,
  strings,
  editable = false,
  onChange,
}: RequestViewProps) {
  const [tab, setTab] = useState<'raw' | 'headers' | 'body' | 'diff'>('raw');
  const [copied, setCopied] = useState(false);

  const rawText = formatRawRequest(request);
  const originalRaw = originalRequest ? formatRawRequest(originalRequest) : '';

  const copyContent = () => {
    const val = tab === 'body' ? request.body : rawText;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const diffRows = tab === 'diff' && originalRequest ? computeLineDiff(originalRaw, rawText) : [];

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#14171D]">
        <div className="flex items-center gap-1">
          {(['raw', 'headers', 'body', ...(originalRequest ? ['diff'] : [])] as Array<'raw' | 'headers' | 'body' | 'diff'>).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t
                  ? 'bg-white dark:bg-[#222731] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/[0.1]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
              }`}
            >
              {strings.common[t]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={copyContent}
          className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-200/60 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? strings.common.copied : strings.common.copy}</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white dark:bg-[#0F1116]" dir="ltr">
        {tab === 'raw' &&
          (editable && onChange ? (
            <RawEditor request={request} onChange={onChange} />
          ) : (
            <pre className="p-3.5 text-[12.5px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-all select-text text-left">
              {rawText}
            </pre>
          ))}

        {tab === 'headers' && (
          <div className="divide-y divide-slate-100 dark:divide-white/[0.05] text-left">
            {Object.entries(request.headers).length === 0 ? (
              <div className="p-4 text-xs text-slate-500 font-mono">No custom headers</div>
            ) : (
              Object.entries(request.headers).map(([key, val]) => (
                <div key={key} className="grid grid-cols-[minmax(120px,36%)_1fr] gap-3 px-3.5 py-2 text-[12.5px] font-mono">
                  <span className="text-orange-700 dark:text-orange-400 break-all">{key}</span>
                  <span className="text-slate-700 dark:text-slate-300 break-all">{val}</span>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'body' &&
          (editable && onChange ? (
            <textarea
              value={request.body}
              onChange={(e) => onChange({ ...request, body: e.target.value })}
              spellCheck={false}
              className="w-full h-full min-h-[180px] p-3.5 text-[12.5px] leading-relaxed font-mono bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none resize-none text-left"
              placeholder='{"key": "value"}'
            />
          ) : (
            <pre className="p-3.5 text-[12.5px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-all select-text text-left">
              {request.body ? tryPrettyJson(request.body) : '(empty body)'}
            </pre>
          ))}

        {tab === 'diff' && originalRequest && (
          <div className="font-mono text-[12.5px] leading-relaxed text-left">
            {diffRows.map((row, idx) => (
              <div
                key={idx}
                className={`px-3.5 py-0.5 whitespace-pre-wrap break-all ${
                  row.type === 'added'
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : row.type === 'removed'
                    ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <span className="inline-block w-4 select-none opacity-60">
                  {row.type === 'added' ? '+' : row.type === 'removed' ? '-' : ' '}
                </span>
                {row.text}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function RawEditor({
  request,
  onChange,
}: {
  request: HttpRequestData;
  onChange: (next: HttpRequestData) => void;
}) {
  const [draft, setDraft] = useState(() => formatRawRequest(request));
  const lastSyncedRef = useRef(draft);
  const focusedRef = useRef(false);

  const externalRaw = formatRawRequest(request);
  useEffect(() => {
    if (!focusedRef.current && externalRaw !== lastSyncedRef.current) {
      setDraft(externalRaw);
      lastSyncedRef.current = externalRaw;
    }
  }, [externalRaw]);

  return (
    <textarea
      value={draft}
      onFocus={() => {
        focusedRef.current = true;
      }}
      onBlur={() => {
        focusedRef.current = false;
      }}
      onChange={(e) => {
        const nextText = e.target.value;
        setDraft(nextText);
        // Live parse into structured request
        const normalized = nextText.replace(/\r\n/g, '\n');
        const splitIdx = normalized.indexOf('\n\n');
        const headPart = splitIdx === -1 ? normalized : normalized.slice(0, splitIdx);
        const body = splitIdx === -1 ? '' : normalized.slice(splitIdx + 2);
        const lines = headPart.split('\n');
        const firstParts = (lines[0] || '').trim().split(/\s+/);
        const method = (firstParts[0] || request.method).toUpperCase() as HttpRequestData['method'];
        const pathOrUrl = firstParts[1] || '/';
        const headers: Record<string, string> = {};
        let host = '';
        for (let i = 1; i < lines.length; i++) {
          const idx = lines[i].indexOf(':');
          if (idx === -1) continue;
          const k = lines[i].slice(0, idx).trim();
          const v = lines[i].slice(idx + 1).trim();
          if (!k) continue;
          if (k.toLowerCase() === 'host') host = v;
          else headers[k] = v;
        }
        let nextUrl = request.url;
        if (/^https?:\/\//i.test(pathOrUrl)) {
          nextUrl = pathOrUrl;
        } else {
          try {
            const base = new URL(request.url);
            nextUrl = `${base.protocol}//${host || base.host}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
          } catch {
            nextUrl = request.url;
          }
        }
        const parsed: HttpRequestData = { method, url: nextUrl, headers, body };
        lastSyncedRef.current = formatRawRequest(parsed);
        onChange(parsed);
      }}
      spellCheck={false}
      className="w-full h-full min-h-[240px] p-3.5 text-[12.5px] leading-relaxed font-mono bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none resize-none text-left"
    />
  );
}

interface ResponseViewProps {
  response: HttpResponseData | null;
  strings: Strings;
  loading?: boolean;
}

export function ResponsePane({ response, strings, loading = false }: ResponseViewProps) {
  const [tab, setTab] = useState<'pretty' | 'raw' | 'headers'>('pretty');
  const [copied, setCopied] = useState(false);

  const copyContent = () => {
    if (!response) return;
    const val = tab === 'raw' ? formatRawResponse(response) : response.body;
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#14171D]">
        <div className="flex items-center gap-1">
          {(['pretty', 'raw', 'headers'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                tab === t
                  ? 'bg-white dark:bg-[#222731] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/[0.1]'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
              }`}
            >
              {t === 'pretty' ? strings.common.body : strings.common[t]}
            </button>
          ))}
        </div>
        {response && (
          <button
            type="button"
            onClick={copyContent}
            className="inline-flex items-center gap-1.5 px-2 py-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-md hover:bg-slate-200/60 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? strings.common.copied : strings.common.copy}</span>
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white dark:bg-[#0F1116]" dir="ltr">
        {loading ? (
          <div className="p-4 space-y-2.5 animate-pulse">
            <div className="h-3 w-3/5 rounded bg-slate-200 dark:bg-white/[0.07]" />
            <div className="h-3 w-4/5 rounded bg-slate-200 dark:bg-white/[0.07]" />
            <div className="h-3 w-2/3 rounded bg-slate-200 dark:bg-white/[0.07]" />
            <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-white/[0.07]" />
          </div>
        ) : !response ? (
          <div className="h-full flex items-center justify-center p-6 text-xs text-slate-500 dark:text-slate-500">
            {strings.common.noData}
          </div>
        ) : (
          <>
            {tab === 'pretty' && (
              <pre className="p-3.5 text-[12.5px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-all select-text text-left">
                {response.body ? tryPrettyJson(response.body) : '(empty body)'}
              </pre>
            )}
            {tab === 'raw' && (
              <pre className="p-3.5 text-[12.5px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-all select-text text-left">
                {formatRawResponse(response)}
              </pre>
            )}
            {tab === 'headers' && (
              <div className="divide-y divide-slate-100 dark:divide-white/[0.05] text-left">
                {Object.entries(response.headers).length === 0 ? (
                  <div className="p-4 text-xs text-slate-500 font-mono">No response headers</div>
                ) : (
                  Object.entries(response.headers).map(([key, val]) => (
                    <div key={key} className="grid grid-cols-[minmax(120px,36%)_1fr] gap-3 px-3.5 py-2 text-[12.5px] font-mono">
                      <span className="text-sky-700 dark:text-sky-400 break-all">{key}</span>
                      <span className="text-slate-700 dark:text-slate-300 break-all">{val}</span>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
