import { useState } from 'react';
import { Plus, Trash2, Eye, Edit3 } from 'lucide-react';
import type { Locale, NoteItem } from '../lib/types';
import type { Strings } from '../lib/i18n';
import { generateId } from '../lib/httpUtils';

interface NotesViewProps {
  locale: Locale;
  strings: Strings;
  notes: NoteItem[];
  onChange: (next: NoteItem[]) => void;
}

function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split('\n');
  return (
    <div className="space-y-2 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
      {lines.map((line, idx) => {
        if (line.startsWith('# ')) {
          return (
            <h1 key={idx} className="text-xl font-bold text-slate-900 dark:text-slate-100 pt-1">
              {line.slice(2)}
            </h1>
          );
        }
        if (line.startsWith('## ')) {
          return (
            <h2 key={idx} className="text-base font-semibold text-slate-900 dark:text-slate-100 pt-2">
              {line.slice(3)}
            </h2>
          );
        }
        if (line.startsWith('- ')) {
          return (
            <div key={idx} className="flex items-start gap-2 ps-2">
              <span className="text-orange-500 mt-1">•</span>
              <span>{renderInline(line.slice(2))}</span>
            </div>
          );
        }
        if (!line.trim()) return <div key={idx} className="h-2" />;
        return <p key={idx}>{renderInline(line)}</p>;
      })}
    </div>
  );
}

function renderInline(text: string) {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={i}
          dir="ltr"
          className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/[0.08] font-mono text-xs text-orange-700 dark:text-orange-300"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-semibold text-slate-900 dark:text-slate-100">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export function NotesView({ locale, strings, notes, onChange }: NotesViewProps) {
  const isAr = locale === 'ar';
  const [selectedId, setSelectedId] = useState<string | null>(notes[0]?.id || null);
  const [preview, setPreview] = useState(false);

  const selected = notes.find((n) => n.id === selectedId) || notes[0] || null;

  const addNote = () => {
    const newNote: NoteItem = {
      id: generateId('note'),
      title: isAr ? 'ملاحظة جديدة' : 'Untitled Note',
      content: isAr ? '# ملاحظة جديدة\n\nاكتب نتائج الفحص هنا…' : '# Untitled Note\n\nDocument findings here…',
      updatedAt: new Date().toISOString(),
    };
    onChange([newNote, ...notes]);
    setSelectedId(newNote.id);
    setPreview(false);
  };

  return (
    <div className="h-full grid grid-cols-1 md:grid-cols-[260px_1fr] divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-slate-200 dark:divide-white/[0.08]">
      {/* List */}
      <div className="flex flex-col min-h-0 bg-slate-50/70 dark:bg-[#101217]">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-200 dark:border-white/[0.08]">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {strings.nav.notes} ({notes.length})
          </span>
          <button
            type="button"
            onClick={addNote}
            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md bg-orange-600 text-white hover:bg-orange-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{strings.common.add}</span>
          </button>
        </div>
        <div className="flex-1 overflow-auto p-2 space-y-1">
          {notes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => setSelectedId(n.id)}
              className={`w-full text-start px-3 py-2 rounded-lg text-xs cursor-pointer transition-colors ${
                selected?.id === n.id
                  ? 'bg-white dark:bg-[#1C2029] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/[0.1]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-white/[0.04] border border-transparent'
              }`}
            >
              <div className="font-medium truncate">{n.title || 'Untitled'}</div>
              <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                {new Date(n.updatedAt).toLocaleDateString()}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Editor */}
      {selected ? (
        <div className="flex flex-col min-h-0 bg-white dark:bg-[#0F1116]">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-slate-200 dark:border-white/[0.08]">
            <input
              value={selected.title}
              onChange={(e) =>
                onChange(
                  notes.map((n) =>
                    n.id === selected.id ? { ...n, title: e.target.value, updatedAt: new Date().toISOString() } : n
                  )
                )
              }
              className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none"
            />
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setPreview(!preview)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded-md border border-slate-200 dark:border-white/[0.1] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
              >
                {preview ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>{preview ? (isAr ? 'تحرير' : 'Edit') : (isAr ? 'معاينة' : 'Preview')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = notes.filter((n) => n.id !== selected.id);
                  onChange(next);
                  setSelectedId(next[0]?.id || null);
                }}
                className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                aria-label="Delete note"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-5">
            {preview ? (
              <SafeMarkdown content={selected.content} />
            ) : (
              <textarea
                value={selected.content}
                onChange={(e) =>
                  onChange(
                    notes.map((n) =>
                      n.id === selected.id
                        ? { ...n, content: e.target.value, updatedAt: new Date().toISOString() }
                        : n
                    )
                  )
                }
                spellCheck={false}
                className="w-full h-full min-h-[300px] bg-transparent font-mono text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none resize-none"
              />
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center p-8 text-xs text-slate-500">
          {strings.common.noData}
        </div>
      )}
    </div>
  );
}
