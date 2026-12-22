import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { Locale, RewriteRule } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { generateId } from '../lib/httpUtils';

interface RulesViewProps {
  locale: Locale;
  strings: Strings;
  rules: RewriteRule[];
  onChange: (next: RewriteRule[]) => void;
}

export function RulesView({ locale, strings, rules, onChange }: RulesViewProps) {
  const isAr = locale === 'ar';
  const [name, setName] = useState('');
  const [type, setType] = useState<RewriteRule['type']>('match_replace');
  const [target, setTarget] = useState<RewriteRule['target']>('request_body');
  const [match, setMatch] = useState('');
  const [replace, setReplace] = useState('');

  const addRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!match.trim()) return;
    onChange([
      {
        id: generateId('rule'),
        enabled: true,
        name: name.trim() || `${type} (${match.trim().slice(0, 18)})`,
        type,
        target: type === 'match_replace' ? target : 'url',
        match: match.trim(),
        replace: type === 'match_replace' ? replace : '',
      },
      ...rules,
    ]);
    setName('');
    setMatch('');
    setReplace('');
  };

  return (
    <div className="h-full overflow-auto p-5 bg-[#F6F7F9] dark:bg-[#0C0D10]">
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isAr ? 'قواعد النطاق والاستبدال التلقائي' : 'Scope & Match/Replace Rules'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'حدّد النطاق المسموح اعتراضه أو أنشئ قواعد لتعديل الترويسات والروابط ومحتوى الطلب تلقائياً قبل الإرسال.'
              : 'Restrict which hosts are intercepted or automatically rewrite URLs, headers, and bodies in transit.'}
          </p>
        </div>

        <form
          onSubmit={addRule}
          className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl p-4 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isAr ? 'اسم القاعدة (اختياري)' : 'Rule name (optional)'}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70"
            />
            <select
              value={type}
              onChange={(e) => setType(e.target.value as RewriteRule['type'])}
              className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none cursor-pointer"
            >
              <option value="match_replace">{isAr ? 'مطابقة واستبدال' : 'Match & Replace'}</option>
              <option value="scope_include">{isAr ? 'تضمين في النطاق' : 'Include in Scope'}</option>
              <option value="scope_exclude">{isAr ? 'استبعاد من النطاق' : 'Exclude from Scope'}</option>
            </select>
            {type === 'match_replace' && (
              <select
                value={target}
                onChange={(e) => setTarget(e.target.value as RewriteRule['target'])}
                className="px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none cursor-pointer"
              >
                <option value="url">URL</option>
                <option value="request_header">Request Header</option>
                <option value="request_body">Request Body</option>
                <option value="response_body">Response Body</option>
              </select>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" dir="ltr">
            <input
              value={match}
              onChange={(e) => setMatch(e.target.value)}
              placeholder={type === 'match_replace' ? 'Match text (e.g. "SNAP10")' : 'Host contains (e.g. lab.gingersnap.local)'}
              className="px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70 text-left"
              required
            />
            {type === 'match_replace' && (
              <input
                value={replace}
                onChange={(e) => setReplace(e.target.value)}
                placeholder='Replace with (e.g. "GINGER20")'
                className="px-3 py-1.5 text-xs font-mono rounded-lg bg-slate-50 dark:bg-[#0C0D10] border border-slate-200 dark:border-white/[0.08] focus:outline-none focus:border-orange-500/70 text-left"
              />
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded-lg bg-orange-600 hover:bg-orange-700 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{strings.common.add}</span>
            </button>
          </div>
        </form>

        <div className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl divide-y divide-slate-100 dark:divide-white/[0.06]">
          {rules.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">{strings.common.noData}</div>
          ) : (
            rules.map((rule) => (
              <div key={rule.id} className="flex items-center justify-between gap-4 p-4">
                <div className="flex items-start gap-3 min-w-0">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() =>
                      onChange(rules.map((r) => (r.id === rule.id ? { ...r, enabled: !r.enabled } : r)))
                    }
                    className="mt-1 accent-orange-600 cursor-pointer"
                    aria-label={rule.name}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{rule.name}</div>
                    <div className="text-[11.5px] font-mono text-slate-500 dark:text-slate-400 mt-0.5 break-all" dir="ltr">
                      {rule.type} · {rule.target} · &quot;{rule.match}&quot;
                      {rule.type === 'match_replace' ? ` → "${rule.replace}"` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onChange(rules.filter((r) => r.id !== rule.id))}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                  aria-label="Delete rule"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
