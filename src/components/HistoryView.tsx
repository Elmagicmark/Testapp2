import { useMemo, useState } from 'react';
import {
  Search,
  Trash2,
  Repeat,
  Crosshair,
  Terminal,
  Download,
  Check,
} from 'lucide-react';
import type { HistoryEntry, HttpRequestData, Locale } from '../lib/types';
import type { Strings } from '../lib/i18n';
import {
  formatBytes,
  getMethodColorClasses,
  getStatusColorClasses,
  safeUrlParts,
  toCurlCommand,
} from '../lib/httpUtils';
import { RequestPane, ResponsePane } from './HttpMessagePane';

interface HistoryViewProps {
  locale: Locale;
  strings: Strings;
  entries: HistoryEntry[];
  onClear: () => void;
  onSendToRepeater: (req: HttpRequestData) => void;
  onSendToIntruder: (req: HttpRequestData) => void;
}

export function HistoryView({
  locale,
  strings,
  entries,
  onClear,
  onSendToRepeater,
  onSendToIntruder,
}: HistoryViewProps) {
  const isAr = locale === 'ar';
  const [query, setQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id || null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((entry) => {
      if (methodFilter !== 'ALL' && entry.request.method !== methodFilter) return false;
      if (statusFilter === '2xx' && (entry.response.status < 200 || entry.response.status >= 300)) return false;
      if (statusFilter === '3xx' && (entry.response.status < 300 || entry.response.status >= 400)) return false;
      if (statusFilter === '4xx+' && entry.response.status < 400) return false;
      if (!q) return true;
      return (
        entry.request.url.toLowerCase().includes(q) ||
        entry.request.method.toLowerCase().includes(q) ||
        String(entry.response.status).includes(q) ||
        entry.request.body.toLowerCase().includes(q) ||
        entry.response.body.toLowerCase().includes(q)
      );
    });
  }, [entries, query, methodFilter, statusFilter]);

  const selected = filtered.find((e) => e.id === selectedId) || filtered[0] || null;

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gingersnap-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyCurl = (req: HttpRequestData) => {
    navigator.clipboard?.writeText(toCurlCommand(req)).catch(() => {});
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 1400);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419]">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-[#0B0D11] border border-slate-200 dark:border-white/[0.08] w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={strings.common.search}
              className="w-full bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#0B0D11] rounded-lg border border-slate-200 dark:border-white/[0.06]">
            {['ALL', 'GET', 'POST', 'PUT', 'DELETE'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethodFilter(m)}
                className={`px-2 py-1 text-[11px] font-mono rounded-md whitespace-nowrap cursor-pointer ${
                  methodFilter === m
                    ? 'bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#0B0D11] rounded-lg border border-slate-200 dark:border-white/[0.06]">
            {['ALL', '2xx', '3xx', '4xx+'].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={`px-2 py-1 text-[11px] font-mono rounded-md whitespace-nowrap cursor-pointer ${
                  statusFilter === s
                    ? 'bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {filtered.length}/{entries.length}
          </span>
          <button
            type="button"
            onClick={handleExport}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{strings.common.exportJson}</span>
          </button>
          <button
            type="button"
            onClick={onClear}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{strings.common.clear}</span>
          </button>
        </div>
      </div>

      {/* Table Pane */}
      <div className="h-[42%] min-h-[190px] overflow-auto border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#0F1116]" dir="ltr">
        {filtered.length === 0 ? (
          <div className="h-full flex items-center justify-center p-6 text-xs text-slate-500">
            {strings.common.noData}
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-slate-50 dark:bg-[#14171D] border-b border-slate-200 dark:border-white/[0.08] text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2 w-12">#</th>
                <th className="px-3 py-2 w-20">{strings.common.method}</th>
                <th className="px-3 py-2 w-20">{strings.common.status}</th>
                <th className="px-3 py-2">{strings.common.host}</th>
                <th className="px-3 py-2">{strings.common.path}</th>
                <th className="px-3 py-2 text-right w-24">{strings.common.size}</th>
                <th className="px-3 py-2 text-right w-20">{strings.common.time}</th>
                <th className="px-3 py-2 w-24">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05] text-xs font-mono">
              {filtered.map((entry, idx) => {
                const parts = safeUrlParts(entry.request.url);
                const isActive = selected?.id === entry.id;
                return (
                  <tr
                    key={entry.id}
                    onClick={() => setSelectedId(entry.id)}
                    className={`cursor-pointer transition-colors ${
                      isActive
                        ? 'bg-orange-500/10 dark:bg-orange-500/12'
                        : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="px-3 py-2 text-slate-400 tabular-nums">{filtered.length - idx}</td>
                    <td className={`px-3 py-2 font-semibold ${getMethodColorClasses(entry.request.method)}`}>
                      {entry.request.method}
                    </td>
                    <td className={`px-3 py-2 font-semibold tabular-nums ${getStatusColorClasses(entry.response.status)}`}>
                      {entry.dropped ? 'DROP' : entry.response.status || 'ERR'}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                      {parts.host}
                    </td>
                    <td className="px-3 py-2 text-slate-900 dark:text-slate-100 truncate max-w-[320px]">
                      {parts.path}
                      {entry.modified && (
                        <span className="ml-2 text-[10px] text-amber-600 dark:text-amber-400">
                          · {strings.common.modified}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-500 tabular-nums whitespace-nowrap">
                      {formatBytes(entry.response.sizeBytes)}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-500 tabular-nums whitespace-nowrap">
                      {entry.response.durationMs}ms
                    </td>
                    <td className="px-3 py-2 text-slate-400 capitalize">{entry.source}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Detail Inspector */}
      <div className="flex-1 min-h-0 flex flex-col">
        {selected ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#14171D]">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-700 dark:text-slate-300 min-w-0 truncate" dir="ltr">
                <span className={`font-semibold ${getMethodColorClasses(selected.request.method)}`}>
                  {selected.request.method}
                </span>
                <span className="truncate">{selected.request.url}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onSendToRepeater(selected.request)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-white/[0.1] hover:bg-white dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Repeat className="w-3 h-3" />
                  <span>{strings.common.toRepeater}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendToIntruder(selected.request)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-white/[0.1] hover:bg-white dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Crosshair className="w-3 h-3" />
                  <span>{strings.common.toIntruder}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyCurl(selected.request)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-white/[0.1] hover:bg-white dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {copiedCurl ? <Check className="w-3 h-3 text-emerald-500" /> : <Terminal className="w-3 h-3" />}
                  <span>{copiedCurl ? strings.common.copied : strings.common.copyCurl}</span>
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-white/[0.08]">
              <RequestPane
                request={selected.request}
                originalRequest={selected.originalRequest}
                strings={strings}
              />
              <ResponsePane response={selected.response} strings={strings} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500">
            {isAr ? 'اختر طلباً من الجدول لعرض التفاصيل.' : 'Select a request row to inspect its details.'}
          </div>
        )}
      </div>
    </div>
  );
}
