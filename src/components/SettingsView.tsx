import { Moon, Sun, Languages, ShieldCheck, Trash2, RotateCcw } from 'lucide-react';
import type { Locale, ThemeMode } from '../lib/types';

interface SettingsViewProps {
  locale: Locale;
  theme: ThemeMode;
  onChangeLocale: (next: Locale) => void;
  onChangeTheme: (next: ThemeMode) => void;
  onClearHistory: () => void;
  onResetWorkspace: () => void;
}

export function SettingsView({
  locale,
  theme,
  onChangeLocale,
  onChangeTheme,
  onClearHistory,
  onResetWorkspace,
}: SettingsViewProps) {
  const isAr = locale === 'ar';

  return (
    <div className="h-full overflow-auto p-5 bg-[#F6F7F9] dark:bg-[#0C0D10]">
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isAr ? 'الإعدادات وسياسة الأمان' : 'Settings & Security Policy'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'تخصيص اللغة والمظهر وإدارة بيانات الجلسة المحلية.'
              : 'Customize language, appearance, and local session storage.'}
          </p>
        </div>

        {/* Appearance & Language */}
        <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl divide-y divide-slate-100 dark:divide-white/[0.06]">
          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <Languages className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {isAr ? 'لغة الواجهة' : 'Interface Language'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'تبقى الأكواد والترويسات والروابط باتجاه LTR دائماً.' : 'HTTP code, headers, and URLs remain LTR.'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#0B0D11] rounded-lg border border-slate-200 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => onChangeLocale('ar')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  locale === 'ar'
                    ? 'bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                العربية
              </button>
              <button
                type="button"
                onClick={() => onChangeLocale('en')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  locale === 'en'
                    ? 'bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              ) : (
                <Sun className="w-4 h-4 text-orange-600 dark:text-orange-400" />
              )}
              <div>
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {isAr ? 'المظهر' : 'Color Theme'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isAr ? 'التبديل بين الوضع الداكن والفاتح.' : 'Toggle between dark and light workbench modes.'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#0B0D11] rounded-lg border border-slate-200 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isAr ? 'داكن' : 'Dark'}
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`px-3 py-1 text-xs font-medium rounded-md cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white dark:bg-[#1E222B] text-slate-900 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {isAr ? 'فاتح' : 'Light'}
              </button>
            </div>
          </div>
        </section>

        {/* Security & Responsible Use */}
        <section className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{isAr ? 'ضوابط الأمان والاستخدام المسؤول' : 'Security Safeguards & Responsible Use'}</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {isAr
              ? 'صُمّم هذا التطبيق لأغراض الاختبار والتشخيص المصرّح بها فقط. يُرجى عدم توجيه الطلبات إلى أنظمة لا تملك إذناً بفحصها.'
              : 'This workbench is built for authorized debugging and security testing only. Never send traffic to targets without explicit permission.'}
          </p>
          <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 list-disc ps-5">
            <li>
              {isAr
                ? 'البروكسي يمنع تلقائياً الوصول إلى العناوين المحلية أو الشبكات الخاصة والمنافذ غير المخصّصة للويب.'
                : 'Outbound requests block private networks, loopback addresses, and restricted non-web ports.'}
            </li>
            <li>
              {isAr
                ? 'لا تتم متابعة عمليات إعادة التوجيه تلقائياً حتى تتمكن من فحصها بأمان قبل أي خطوة تالية.'
                : 'Redirects are returned unfollowed so you can inspect Location headers before proceeding.'}
            </li>
            <li>
              {isAr
                ? 'معاينات HTML الخارجية تُعرض داخل إطار معزول بالكامل لمنع تنفيذ أي سكربت غير موثوق.'
                : 'External HTML responses preview inside a strictly sandboxed frame with scripts disabled.'}
            </li>
            <li>
              {isAr
                ? 'للإبلاغ عن أي ثغرات أمنية في مشروع Gingersnap الأصلي، يُفضّل التواصل بشكل خاص عبر مستودع frankheat/gingersnap.'
                : 'Security disclosures for the original Gingersnap Android project should be reported privately via the frankheat/gingersnap repository.'}
            </li>
          </ul>
        </section>

        {/* Storage Actions */}
        <section className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isAr ? 'مسح سجل الطلبات' : 'Clear Request History'}</span>
          </button>
          <button
            type="button"
            onClick={onResetWorkspace}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{isAr ? 'إعادة ضبط بيئة العمل' : 'Reset Workspace'}</span>
          </button>
        </section>
      </div>
    </div>
  );
}
