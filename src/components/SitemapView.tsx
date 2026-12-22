import { useMemo, useState } from 'react';
import { ChevronRight, ChevronDown, Globe, Repeat } from 'lucide-react';
import type { HistoryEntry, HttpRequestData, Locale } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { getMethodColorClasses, getStatusColorClasses, safeUrlParts } from '../lib/httpUtils';
import { ResponsePane } from './HttpMessagePane';

interface SitemapViewProps {
  locale: Locale;
  strings: Strings;
  entries: HistoryEntry[];
  onSendToRepeater: (req: HttpRequestData) => void;
}

interface HostGroup {
  host: string;
  items: HistoryEntry[];
  paths: Array<{ path: string; methods: string[]; lastEntry: HistoryEntry }>;
}

export function SitemapView({ locale, strings, entries, onSendToRepeater }: SitemapViewProps) {
  const isAr = locale === 'ar';
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [selectedEntry, setSelectedEntry] = useState<HistoryEntry | null>(entries[0] || null);

  const hostGroups = useMemo<HostGroup[]>(() => {
    const map = new Map<string, Map<string, { methods: Set<string>; lastEntry: HistoryEntry }>>();
    for (const entry of entries) {
      const { host, path } = safeUrlParts(entry.request.url);
      const cleanPath = path.split('?')[0] || '/';
      if (!map.has(host)) map.set(host, new Map());
      const pathsMap = map.get(host)!;
      if (!pathsMap.has(cleanPath)) {
        pathsMap.set(cleanPath, { methods: new Set([entry.request.method]), lastEntry: entry });
      } else {
        pathsMap.get(cleanPath)!.methods.add(entry.request.method);
      }
    }
    return Array.from(map.entries()).map(([host, pathsMap]) => ({
      host,
      items: entries.filter((e) => safeUrlParts(e.request.url).host === host),
      paths: Array.from(pathsMap.entries()).map(([path, meta]) => ({
        path,
        methods: Array.from(meta.methods),
        lastEntry: meta.lastEntry,
      })),
    }));
  }, [entries]);

  return (
    <div className="flex-1 min-h-0 h-full grid grid-cols-1 lg:grid-cols-5 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-white/[0.08]">
      {/* Host/Path Tree */}
      <div className="lg:col-span-2 overflow-auto bg-white dark:bg-[#0F1116] p-3" dir="ltr">
        <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-2 pb-2 mb-2 border-b border-slate-100 dark:border-white/[0.06]">
          {isAr ? 'النطاقات والمسارات المكتشفة' : 'Discovered Hosts & Endpoints'} ({hostGroups.length})
        </div>
        {hostGroups.length === 0 ? (
          <div className="p-4 text-xs text-slate-500">{strings.common.noData}</div>
        ) : (
          <div className="space-y-1">
            {hostGroups.map((group) => {
              const isOpen = expanded[group.host] !== false;
              return (
                <div key={group.host}>
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => ({ ...prev, [group.host]: !isOpen }))}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-white/[0.05] cursor-pointer"
                  >
                    {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                    <Globe className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />
                    <span className="truncate">{group.host}</span>
                    <span className="ml-auto text-[11px] text-slate-400 tabular-nums">{group.paths.length}</span>
                  </button>
                  {isOpen && (
                    <div className="pl-6 mt-0.5 space-y-0.5">
                      {group.paths.map((p) => {
                        const isSel = selectedEntry?.id === p.lastEntry.id;
                        return (
                          <button
                            key={p.path}
                            type="button"
                            onClick={() => setSelectedEntry(p.lastEntry)}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-mono text-left cursor-pointer ${
                              isSel
                                ? 'bg-orange-500/10 text-orange-700 dark:text-orange-300'
                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
                            }`}
                          >
                            <span className="truncate">{p.path}</span>
                            <span className="flex items-center gap-1.5 shrink-0 text-[10px]">
                              {p.methods.map((m) => (
                                <span key={m} className={getMethodColorClasses(m)}>
                                  {m}
                                </span>
                              ))}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Endpoint Detail */}
      <div className="lg:col-span-3 flex flex-col min-h-0">
        {selectedEntry ? (
          <>
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419]">
              <div className="flex items-center gap-2 text-xs font-mono min-w-0 truncate" dir="ltr">
                <span className={`font-semibold ${getMethodColorClasses(selectedEntry.request.method)}`}>
                  {selectedEntry.request.method}
                </span>
                <span className="text-slate-800 dark:text-slate-200 truncate">{selectedEntry.request.url}</span>
                <span className={`font-semibold tabular-nums ${getStatusColorClasses(selectedEntry.response.status)}`}>
                  {selectedEntry.response.status}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onSendToRepeater(selectedEntry.request)}
                className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{strings.common.toRepeater}</span>
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <ResponsePane response={selectedEntry.response} strings={strings} />
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-500">
            {isAr ? 'اختر مساراً لعرض آخر استجابة مسجلة.' : 'Select an endpoint to inspect its latest captured response.'}
          </div>
        )}
      </div>
    </div>
  );
}
