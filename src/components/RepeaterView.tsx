import { useState } from 'react';
import { Send, Plus, X, ChevronLeft, ChevronRight, Crosshair } from 'lucide-react';
import type { HttpMethod, HttpRequestData, HttpResponseData, Locale, RepeaterTab } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { formatBytes, getStatusColorClasses } from '../lib/httpUtils';
import { RequestPane, ResponsePane } from './HttpMessagePane';

interface RepeaterViewProps {
  locale: Locale;
  strings: Strings;
  tabs: RepeaterTab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  onAddTab: () => void;
  onCloseTab: (id: string) => void;
  onUpdateTab: (id: string, updater: (tab: RepeaterTab) => RepeaterTab) => void;
  onSend: (req: HttpRequestData) => Promise<HttpResponseData>;
  onSendToIntruder: (req: HttpRequestData) => void;
}

const METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

export function RepeaterView({
  locale,
  strings,
  tabs,
  activeTabId,
  onSelectTab,
  onAddTab,
  onCloseTab,
  onUpdateTab,
  onSend,
  onSendToIntruder,
}: RepeaterViewProps) {
  const isAr = locale === 'ar';
  const [sending, setSending] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];
  if (!activeTab) return null;

  const currentRev =
    activeTab.activeRevisionIndex >= 0 ? activeTab.revisions[activeTab.activeRevisionIndex] : null;

  const handleSend = async () => {
    setSending(true);
    const reqSnapshot: HttpRequestData = {
      ...activeTab.draft,
      headers: { ...activeTab.draft.headers },
    };
    const response = await onSend(reqSnapshot);
    setSending(false);
    onUpdateTab(activeTab.id, (tab) => {
      const nextRevs = [
        ...tab.revisions,
        {
          id: `rev-${Date.now().toString(36)}`,
          timestamp: new Date().toLocaleTimeString(),
          request: reqSnapshot,
          response,
        },
      ];
      return {
        ...tab,
        revisions: nextRevs,
        activeRevisionIndex: nextRevs.length - 1,
      };
    });
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Tab Strip */}
      <div className="flex items-center gap-1 px-3 py-2 border-b border-slate-200 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#101217] overflow-x-auto">
        {tabs.map((tab) => {
          const active = tab.id === activeTab.id;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                active
                  ? 'bg-white dark:bg-[#1A1E26] text-slate-900 dark:text-slate-100 border-slate-200 dark:border-white/[0.1]'
                  : 'text-slate-500 dark:text-slate-400 border-transparent hover:bg-slate-200/50 dark:hover:bg-white/[0.05]'
              }`}
            >
              <span>{tab.name}</span>
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="opacity-50 hover:opacity-100 cursor-pointer"
                  aria-label="Close tab"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={onAddTab}
          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/50 dark:hover:bg-white/[0.05] whitespace-nowrap shrink-0 cursor-pointer"
          aria-label="New tab"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Request URL & Actions Bar */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419]">
        <div className="flex items-center flex-1 min-w-[260px] gap-2 bg-slate-100 dark:bg-[#0B0D11] border border-slate-200 dark:border-white/[0.09] rounded-lg px-2.5 py-1.5 focus-within:border-orange-500/70" dir="ltr">
          <select
            value={activeTab.draft.method}
            onChange={(e) =>
              onUpdateTab(activeTab.id, (tab) => ({
                ...tab,
                draft: { ...tab.draft, method: e.target.value as HttpMethod },
              }))
            }
            className="bg-transparent font-mono text-xs font-semibold text-orange-600 dark:text-orange-400 focus:outline-none cursor-pointer"
          >
            {METHODS.map((m) => (
              <option key={m} value={m} className="bg-white dark:bg-[#121419] text-slate-900 dark:text-slate-100">
                {m}
              </option>
            ))}
          </select>
          <span className="h-4 w-px bg-slate-300 dark:bg-white/[0.1]" aria-hidden="true" />
          <input
            value={activeTab.draft.url}
            onChange={(e) =>
              onUpdateTab(activeTab.id, (tab) => ({
                ...tab,
                draft: { ...tab.draft, url: e.target.value },
              }))
            }
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                void handleSend();
              }
            }}
            placeholder="https://lab.gingersnap.local/api/products"
            className="flex-1 min-w-0 bg-transparent font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none text-left"
          />
        </div>

        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={sending}
          className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-lg bg-orange-600 hover:bg-orange-700 text-white disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{sending ? strings.common.sending : strings.common.send}</span>
        </button>

        <button
          type="button"
          onClick={() => onSendToIntruder(activeTab.draft)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Crosshair className="w-3.5 h-3.5" />
          <span>{strings.common.toIntruder}</span>
        </button>

        {activeTab.revisions.length > 0 && (
          <div className="flex items-center gap-1 text-xs font-mono text-slate-500 tabular-nums" dir="ltr">
            <button
              type="button"
              disabled={activeTab.activeRevisionIndex <= 0}
              onClick={() =>
                onUpdateTab(activeTab.id, (t) => ({
                  ...t,
                  activeRevisionIndex: Math.max(0, t.activeRevisionIndex - 1),
                }))
              }
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span>
              {activeTab.activeRevisionIndex + 1}/{activeTab.revisions.length}
            </span>
            <button
              type="button"
              disabled={activeTab.activeRevisionIndex >= activeTab.revisions.length - 1}
              onClick={() =>
                onUpdateTab(activeTab.id, (t) => ({
                  ...t,
                  activeRevisionIndex: Math.min(t.revisions.length - 1, t.activeRevisionIndex + 1),
                }))
              }
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Response Summary Line */}
      {currentRev && (
        <div className="flex items-center justify-between px-4 py-1.5 border-b border-slate-200 dark:border-white/[0.06] bg-slate-50/50 dark:bg-[#101217] text-[11.5px] font-mono tabular-nums" dir="ltr">
          <div className="flex items-center gap-2">
            <span className={`font-semibold ${getStatusColorClasses(currentRev.response.status)}`}>
              {currentRev.response.status} {currentRev.response.statusText}
            </span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">{currentRev.response.durationMs} ms</span>
            <span className="text-slate-400">·</span>
            <span className="text-slate-500">{formatBytes(currentRev.response.sizeBytes)}</span>
          </div>
          <span className="text-slate-400">{currentRev.timestamp}</span>
        </div>
      )}

      {/* Split Editor / Viewer */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-white/[0.08]">
        <div className="flex flex-col min-h-0">
          <RequestPane
            request={activeTab.draft}
            strings={strings}
            editable
            onChange={(next) => onUpdateTab(activeTab.id, (tab) => ({ ...tab, draft: next }))}
          />
        </div>
        <div className="flex flex-col min-h-0">
          <ResponsePane
            response={currentRev?.response || null}
            strings={strings}
            loading={sending}
          />
        </div>
      </div>

      {/* Subtle shortcut hint */}
      <div className="px-4 py-1.5 border-t border-slate-200 dark:border-white/[0.06] bg-white dark:bg-[#121419] text-[11px] text-slate-400 flex justify-between">
        <span>{isAr ? 'اضغط Ctrl+Enter في خانة الرابط للإرسال السريع' : 'Press Ctrl+Enter in URL bar to send'}</span>
        <span className="font-mono">{activeTab.revisions.length} {isAr ? 'محاولة' : 'sent'}</span>
      </div>
    </div>
  );
}
