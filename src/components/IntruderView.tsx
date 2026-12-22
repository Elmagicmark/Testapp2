import { useRef, useState } from 'react';
import { Play, Square, PlusCircle } from 'lucide-react';
import type { HttpRequestData, IntruderResultRow, Locale } from '../lib/types';
import type { Strings } from '../lib/i18n';
import {
  formatBytes,
  formatRawRequest,
  getStatusColorClasses,
  parseRawRequest,
} from '../lib/httpUtils';
import { ResponsePane } from './HttpMessagePane';

interface IntruderViewProps {
  locale: Locale;
  strings: Strings;
  initialRequest: HttpRequestData | null;
  onExecute: (req: HttpRequestData) => Promise<IntruderResultRow['response']>;
}

const PRESET_LISTS: Record<string, { labelAr: string; labelEn: string; values: string[] }> = {
  orders: {
    labelAr: 'أرقام الطلبات (ORD-1001..1006)',
    labelEn: 'Order IDs (ORD-1001..1006)',
    values: ['ORD-1001', 'ORD-1002', 'ORD-1003', 'ORD-1004', 'ORD-1005', 'ORD-1006'],
  },
  coupons: {
    labelAr: 'كوبونات شائعة',
    labelEn: 'Common Coupons',
    values: ['SNAP10', 'SAVE15', 'GINGER20', 'VIP30', 'DEV25', 'INVALID'],
  },
  ids: {
    labelAr: 'أرقام المنتجات (101..107)',
    labelEn: 'Product IDs (101..107)',
    values: ['101', '102', '103', '104', '105', '106', '107'],
  },
};

export function IntruderView({ locale, strings, initialRequest, onExecute }: IntruderViewProps) {
  const isAr = locale === 'ar';
  const defaultTemplate = initialRequest
    ? formatRawRequest(initialRequest)
    : `GET /api/orders/§ORD-1001§ HTTP/1.1\r\nHost: lab.gingersnap.local\r\nAccept: application/json`;

  const [template, setTemplate] = useState(defaultTemplate);
  const [payloadText, setPayloadText] = useState(PRESET_LISTS.orders.values.join('\n'));
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<IntruderResultRow[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<'index' | 'status' | 'sizeBytes' | 'durationMs'>('index');
  const stopRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const markerCount = (template.match(/§[^§]*§/g) || []).length;

  const wrapSelectionWithMarkers = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) return;
    const selected = template.slice(start, end);
    const updated = `${template.slice(0, start)}§${selected}§${template.slice(end)}`;
    setTemplate(updated);
  };

  const handleStart = async () => {
    const payloads = payloadText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 30); // Safe cap

    if (payloads.length === 0) return;

    setRunning(true);
    stopRef.current = false;
    setResults([]);
    setSelectedIdx(null);

    let baselineSize = 0;

    for (let i = 0; i < payloads.length; i++) {
      if (stopRef.current) break;
      const payload = payloads[i];
      const replacedRaw =
        markerCount > 0 ? template.replace(/§[^§]*§/, payload) : template;
      const parsed = parseRawRequest(
        replacedRaw,
        initialRequest?.url || 'https://lab.gingersnap.local/'
      );
      if (!parsed) continue;

      const response = await onExecute(parsed);
      if (i === 0) baselineSize = response.sizeBytes;

      const row: IntruderResultRow = {
        index: i + 1,
        payload,
        status: response.status,
        statusText: response.statusText,
        sizeBytes: response.sizeBytes,
        durationMs: response.durationMs,
        lengthDelta: response.sizeBytes - baselineSize,
        request: parsed,
        response,
      };
      setResults((prev) => [...prev, row]);
      if (i === 0) setSelectedIdx(1);
    }

    setRunning(false);
  };

  const sortedResults = [...results].sort((a, b) => {
    if (sortBy === 'index') return a.index - b.index;
    return b[sortBy] - a[sortBy];
  });

  const selectedRow = results.find((r) => r.index === selectedIdx) || null;

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419]">
        <div className="flex items-center gap-2">
          {!running ? (
            <button
              type="button"
              onClick={() => void handleStart()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-lg bg-orange-600 hover:bg-orange-700 text-white whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{isAr ? 'بدء الفحص' : 'Start Run'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                stopRef.current = true;
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-lg bg-rose-600 hover:bg-rose-700 text-white whitespace-nowrap cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>{isAr ? 'إيقاف' : 'Stop'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={wrapSelectionWithMarkers}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة علامة §…§' : 'Mark §…§'}</span>
          </button>
        </div>

        <div className="text-xs font-mono text-slate-500 tabular-nums">
          {markerCount} {isAr ? 'موضع حقن' : 'positions'} · {results.length} {isAr ? 'نتيجة' : 'results'}
        </div>
      </div>

      {/* Config Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 border-b border-slate-200 dark:border-white/[0.08] divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-white/[0.08] max-h-[240px]">
        <div className="lg:col-span-2 flex flex-col min-h-[160px]" dir="ltr">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-white/[0.05] bg-slate-50/70 dark:bg-[#14171D] text-[11px] text-slate-500 flex justify-between">
            <span>Request Template (wrap variable with §marker§)</span>
            <span className="font-mono">Max 30 payloads / run</span>
          </div>
          <textarea
            ref={textareaRef}
            value={template}
            onChange={(e) => setTemplate(e.target.value)}
            spellCheck={false}
            className="flex-1 p-3 font-mono text-xs bg-white dark:bg-[#0F1116] text-slate-800 dark:text-slate-200 focus:outline-none resize-none text-left"
          />
        </div>

        <div className="flex flex-col min-h-[160px]">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-white/[0.05] bg-slate-50/70 dark:bg-[#14171D] flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">{isAr ? 'القيم (Payload List)' : 'Payloads'}</span>
            <select
              onChange={(e) => {
                const preset = PRESET_LISTS[e.target.value];
                if (preset) setPayloadText(preset.values.join('\n'));
              }}
              defaultValue="orders"
              className="text-[11px] bg-transparent text-orange-600 dark:text-orange-400 focus:outline-none cursor-pointer"
            >
              {Object.entries(PRESET_LISTS).map(([k, v]) => (
                <option key={k} value={k} className="bg-white dark:bg-[#121419] text-slate-900 dark:text-slate-100">
                  {isAr ? v.labelAr : v.labelEn}
                </option>
              ))}
            </select>
          </div>
          <textarea
            dir="ltr"
            value={payloadText}
            onChange={(e) => setPayloadText(e.target.value)}
            spellCheck={false}
            className="flex-1 p-3 font-mono text-xs bg-white dark:bg-[#0F1116] text-slate-800 dark:text-slate-200 focus:outline-none resize-none text-left"
          />
        </div>
      </div>

      {/* Results & Preview */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x lg:divide-x-reverse divide-slate-200 dark:divide-white/[0.08]">
        <div className="overflow-auto bg-white dark:bg-[#0F1116]" dir="ltr">
          {results.length === 0 ? (
            <div className="h-full flex items-center justify-center p-6 text-xs text-slate-500">
              {isAr ? 'اضغط "بدء الفحص" لمقارنة الاستجابات عبر القيم المختلفة.' : 'Click "Start Run" to compare responses across payloads.'}
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs font-mono">
              <thead className="sticky top-0 bg-slate-50 dark:bg-[#14171D] border-b border-slate-200 dark:border-white/[0.08] text-[11px] text-slate-500">
                <tr>
                  <th onClick={() => setSortBy('index')} className="px-3 py-2 cursor-pointer">#</th>
                  <th className="px-3 py-2">Payload</th>
                  <th onClick={() => setSortBy('status')} className="px-3 py-2 cursor-pointer">Status</th>
                  <th onClick={() => setSortBy('sizeBytes')} className="px-3 py-2 text-right cursor-pointer">Length</th>
                  <th className="px-3 py-2 text-right">Delta</th>
                  <th onClick={() => setSortBy('durationMs')} className="px-3 py-2 text-right cursor-pointer">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                {sortedResults.map((row) => (
                  <tr
                    key={row.index}
                    onClick={() => setSelectedIdx(row.index)}
                    className={`cursor-pointer ${
                      row.index === selectedIdx
                        ? 'bg-orange-500/10 dark:bg-orange-500/12'
                        : 'hover:bg-slate-50 dark:hover:bg-white/[0.03]'
                    }`}
                  >
                    <td className="px-3 py-2 text-slate-400 tabular-nums">{row.index}</td>
                    <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{row.payload}</td>
                    <td className={`px-3 py-2 font-semibold tabular-nums ${getStatusColorClasses(row.status)}`}>
                      {row.status}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600 dark:text-slate-300 tabular-nums">
                      {formatBytes(row.sizeBytes)}
                    </td>
                    <td
                      className={`px-3 py-2 text-right tabular-nums ${
                        row.lengthDelta === 0 ? 'text-slate-400' : 'text-amber-600 dark:text-amber-400 font-medium'
                      }`}
                    >
                      {row.lengthDelta > 0 ? `+${row.lengthDelta}` : row.lengthDelta}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-500 tabular-nums">{row.durationMs}ms</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <ResponsePane response={selectedRow?.response || null} strings={strings} />
      </div>
    </div>
  );
}
