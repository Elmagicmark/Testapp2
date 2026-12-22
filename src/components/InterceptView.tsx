import { useState, useEffect } from 'react';
import { ArrowRightCircle, XCircle, Repeat, PauseCircle, PlayCircle } from 'lucide-react';
import type { HttpRequestData, InterceptItem, Locale } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { getMethodColorClasses } from '../lib/httpUtils';
import { RequestPane } from './HttpMessagePane';

interface InterceptViewProps {
  locale: Locale;
  strings: Strings;
  enabled: boolean;
  onToggle: () => void;
  queue: InterceptItem[];
  onForward: (id: string, edited: HttpRequestData) => void;
  onDrop: (id: string) => void;
  onSendToRepeater: (req: HttpRequestData) => void;
  onGoToBrowser: () => void;
}

export function InterceptView({
  locale,
  strings,
  enabled,
  onToggle,
  queue,
  onForward,
  onDrop,
  onSendToRepeater,
  onGoToBrowser,
}: InterceptViewProps) {
  const isAr = locale === 'ar';
  const activeItem = queue[0] || null;
  const [editedReq, setEditedReq] = useState<HttpRequestData | null>(null);

  useEffect(() => {
    setEditedReq(activeItem ? activeItem.request : null);
  }, [activeItem?.id]);

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419]">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggle}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              enabled
                ? 'bg-orange-600 text-white hover:bg-orange-700'
                : 'border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
            }`}
          >
            {enabled ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
            <span>{enabled ? strings.interceptOn : strings.interceptOff}</span>
          </button>

          {activeItem && editedReq && (
            <>
              <button
                type="button"
                onClick={() => onForward(activeItem.id, editedReq)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowRightCircle className="w-3.5 h-3.5" />
                <span>{strings.common.forward}</span>
              </button>
              <button
                type="button"
                onClick={() => onDrop(activeItem.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg bg-rose-600 hover:bg-rose-700 text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{strings.common.drop}</span>
              </button>
              <button
                type="button"
                onClick={() => onSendToRepeater(editedReq)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{strings.common.toRepeater}</span>
              </button>
            </>
          )}
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {queue.length} {isAr ? 'في الانتظار' : 'queued'}
        </div>
      </div>

      {/* Main Content */}
      {!activeItem || !editedReq ? (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {enabled
              ? isAr
                ? 'في انتظار اعتراض طلب جديد'
                : 'Waiting for traffic to intercept'
              : isAr
              ? 'الاعتراض متوقف حالياً'
              : 'Interception is paused'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">
            {isAr
              ? 'فعّل الاعتراض ثم نفّذ أي إجراء داخل تبويب المتصفح لإيقاف الطلب مؤقتاً، تعديل الترويسات أو المحتوى، ثم تمريره أو إسقاطه.'
              : 'Turn Intercept on and trigger any action inside the Browser tab to pause the request, edit its headers or body, then forward or drop it.'}
          </p>
          <div className="flex items-center gap-2 mt-5">
            {!enabled && (
              <button
                type="button"
                onClick={onToggle}
                className="px-4 py-2 text-xs font-medium rounded-lg bg-orange-600 text-white hover:bg-orange-700 cursor-pointer"
              >
                {isAr ? 'تفعيل الاعتراض' : 'Enable Intercept'}
              </button>
            )}
            <button
              type="button"
              onClick={onGoToBrowser}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            >
              {isAr ? 'الانتقال إلى المتصفح' : 'Open Browser'}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="flex items-center gap-2 px-4 py-2 border-b border-slate-200 dark:border-white/[0.06] bg-amber-500/8 text-xs font-mono" dir="ltr">
            <span className={`font-semibold ${getMethodColorClasses(editedReq.method)}`}>{editedReq.method}</span>
            <span className="text-slate-800 dark:text-slate-200 truncate">{editedReq.url}</span>
          </div>
          <div className="flex-1 min-h-0">
            <RequestPane
              request={editedReq}
              originalRequest={activeItem.originalRequest}
              strings={strings}
              editable
              onChange={setEditedReq}
            />
          </div>
        </div>
      )}
    </div>
  );
}
