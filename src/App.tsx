import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Globe,
  PauseCircle,
  History,
  Repeat,
  Crosshair,
  Network,
  SlidersHorizontal,
  Binary,
  StickyNote,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
} from 'lucide-react';
import type {
  ConsoleLogItem,
  HistoryEntry,
  HttpRequestData,
  HttpResponseData,
  InterceptItem,
  Locale,
  NoteItem,
  RepeaterTab,
  RewriteRule,
  ThemeMode,
  ToolId,
} from './lib/types';
import { getStrings } from './lib/i18n';
import {
  applyRequestRules,
  applyResponseRules,
  generateId,
  isUrlInScope,
  sendThroughProxy,
} from './lib/httpUtils';
import {
  INITIAL_HISTORY,
  INITIAL_NOTES,
  INITIAL_REPEATER_TABS,
  INITIAL_RULES,
} from './lib/seedData';
import { BrandMark } from './components/BrandMark';
import { BrowserView } from './components/BrowserView';
import { InterceptView } from './components/InterceptView';
import { HistoryView } from './components/HistoryView';
import { RepeaterView } from './components/RepeaterView';
import { IntruderView } from './components/IntruderView';
import { SitemapView } from './components/SitemapView';
import { RulesView } from './components/RulesView';
import { DecoderView } from './components/DecoderView';
import { NotesView } from './components/NotesView';
import { SettingsView } from './components/SettingsView';

const STORAGE_KEY = 'gingersnap_workbench_v1';

interface PersistedState {
  locale: Locale;
  theme: ThemeMode;
  history: HistoryEntry[];
  repeaterTabs: RepeaterTab[];
  rules: RewriteRule[];
  notes: NoteItem[];
}

function loadState(): Partial<PersistedState> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Partial<PersistedState>;
  } catch {
    return {};
  }
}

const NAV_ITEMS: Array<{ id: ToolId; icon: typeof Globe }> = [
  { id: 'browser', icon: Globe },
  { id: 'intercept', icon: PauseCircle },
  { id: 'history', icon: History },
  { id: 'repeater', icon: Repeat },
  { id: 'intruder', icon: Crosshair },
  { id: 'sitemap', icon: Network },
  { id: 'rules', icon: SlidersHorizontal },
  { id: 'decoder', icon: Binary },
  { id: 'notes', icon: StickyNote },
  { id: 'settings', icon: Settings },
];

export default function App() {
  const initial = useRef(loadState()).current;

  const [locale, setLocale] = useState<Locale>(initial.locale === 'en' ? 'en' : 'ar');
  const [theme, setTheme] = useState<ThemeMode>(initial.theme === 'light' ? 'light' : 'dark');
  const [activeTool, setActiveTool] = useState<ToolId>('browser');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [interceptEnabled, setInterceptEnabled] = useState(false);
  const [interceptQueue, setInterceptQueue] = useState<InterceptItem[]>([]);

  const [history, setHistory] = useState<HistoryEntry[]>(
    Array.isArray(initial.history) ? initial.history : INITIAL_HISTORY
  );
  const [repeaterTabs, setRepeaterTabs] = useState<RepeaterTab[]>(
    Array.isArray(initial.repeaterTabs) && initial.repeaterTabs.length > 0
      ? initial.repeaterTabs
      : INITIAL_REPEATER_TABS
  );
  const [activeRepeaterId, setActiveRepeaterId] = useState<string>(
    (Array.isArray(initial.repeaterTabs) && initial.repeaterTabs[0]?.id) || INITIAL_REPEATER_TABS[0].id
  );
  const [intruderRequest, setIntruderRequest] = useState<HttpRequestData | null>(null);
  const [rules, setRules] = useState<RewriteRule[]>(
    Array.isArray(initial.rules) ? initial.rules : INITIAL_RULES
  );
  const [notes, setNotes] = useState<NoteItem[]>(
    Array.isArray(initial.notes) ? initial.notes : INITIAL_NOTES
  );
  const [consoleLogs, setConsoleLogs] = useState<ConsoleLogItem[]>([
    {
      id: 'init-1',
      timestamp: new Date().toLocaleTimeString(),
      level: 'info',
      message: 'Gingersnap workbench ready. Sandbox lab available at https://lab.gingersnap.local',
    },
  ]);

  const strings = getStrings(locale);

  // Sync HTML dir, lang, and Tailwind dark class
  useEffect(() => {
    const root = document.documentElement;
    root.dir = locale === 'ar' ? 'rtl' : 'ltr';
    root.lang = locale;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [locale, theme]);

  // Persist workspace to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        locale,
        theme,
        history: history.slice(0, 150),
        repeaterTabs,
        rules,
        notes,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }, [locale, theme, history, repeaterTabs, rules, notes]);

  const addLog = useCallback((level: ConsoleLogItem['level'], message: string) => {
    setConsoleLogs((prev) => [
      { id: generateId('log'), timestamp: new Date().toLocaleTimeString(), level, message },
      ...prev.slice(0, 79),
    ]);
  }, []);

  const rulesRef = useRef(rules);
  rulesRef.current = rules;
  const interceptRef = useRef(interceptEnabled);
  interceptRef.current = interceptEnabled;

  const dispatchRequest = useCallback(
    async (
      rawReq: HttpRequestData,
      source: 'browser' | 'repeater' | 'intruder'
    ): Promise<{ response: HttpResponseData; dropped?: boolean }> => {
      const originalReq: HttpRequestData = {
        ...rawReq,
        headers: { ...rawReq.headers },
      };

      const ruleOutcome = applyRequestRules(originalReq, rulesRef.current);
      let finalReq = ruleOutcome.request;
      let modified = ruleOutcome.modified;

      const shouldPause =
        source === 'browser' &&
        interceptRef.current &&
        isUrlInScope(finalReq.url, rulesRef.current);

      if (shouldPause) {
        setActiveTool('intercept');
        const decision = await new Promise<{ action: 'forward' | 'drop'; edited?: HttpRequestData }>(
          (resolve) => {
            const item: InterceptItem = {
              id: generateId('icp'),
              timestamp: new Date().toISOString(),
              source: 'browser',
              request: finalReq,
              originalRequest: originalReq,
              resolve: (action, edited) => resolve({ action, edited }),
            };
            setInterceptQueue((q) => [...q, item]);
          }
        );

        if (decision.action === 'drop') {
          const dropResp: HttpResponseData = {
            status: 0,
            statusText: 'Dropped',
            headers: {},
            body: 'Request was dropped by interceptor.',
            contentType: 'text/plain',
            sizeBytes: 0,
            durationMs: 0,
          };
          setHistory((prev) => [
            {
              id: generateId('tx'),
              timestamp: new Date().toISOString(),
              source: 'intercept',
              request: finalReq,
              originalRequest: originalReq,
              response: dropResp,
              modified,
              dropped: true,
            },
            ...prev,
          ]);
          addLog('warn', `DROPPED ${finalReq.method} ${finalReq.url}`);
          return { response: dropResp, dropped: true };
        }

        if (decision.edited) {
          finalReq = decision.edited;
          if (
            finalReq.method !== originalReq.method ||
            finalReq.url !== originalReq.url ||
            finalReq.body !== originalReq.body ||
            JSON.stringify(finalReq.headers) !== JSON.stringify(originalReq.headers)
          ) {
            modified = true;
          }
        }
      }

      const { response: rawResp, isSandbox } = await sendThroughProxy(finalReq);
      const finalResp = applyResponseRules(rawResp, rulesRef.current);

      setHistory((prev) => [
        {
          id: generateId('tx'),
          timestamp: new Date().toISOString(),
          source: shouldPause ? 'intercept' : source,
          request: finalReq,
          originalRequest: modified ? originalReq : undefined,
          response: finalResp,
          modified,
          isSandbox,
        },
        ...prev.slice(0, 149),
      ]);

      addLog(
        finalResp.status >= 400 || finalResp.status === 0 ? 'error' : 'network',
        `${finalReq.method} ${finalReq.url} -> ${finalResp.status} (${finalResp.durationMs}ms)`
      );

      return { response: finalResp };
    },
    [addLog]
  );

  const handleForwardIntercept = (id: string, edited: HttpRequestData) => {
    setInterceptQueue((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) target.resolve('forward', edited);
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleDropIntercept = (id: string) => {
    setInterceptQueue((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) target.resolve('drop');
      return prev.filter((i) => i.id !== id);
    });
  };

  const handleSendToRepeater = (req: HttpRequestData) => {
    let label = 'New Tab';
    try {
      const u = new URL(req.url);
      label = `${req.method} ${u.pathname.slice(0, 16) || '/'}`;
    } catch {
      label = req.method;
    }
    const newTab: RepeaterTab = {
      id: generateId('rep'),
      name: label,
      draft: { ...req, headers: { ...req.headers } },
      revisions: [],
      activeRevisionIndex: -1,
    };
    setRepeaterTabs((prev) => [...prev, newTab]);
    setActiveRepeaterId(newTab.id);
    setActiveTool('repeater');
  };

  const handleSendToIntruder = (req: HttpRequestData) => {
    setIntruderRequest({ ...req, headers: { ...req.headers } });
    setActiveTool('intruder');
  };

  const handleResetWorkspace = () => {
    localStorage.removeItem(STORAGE_KEY);
    setHistory(INITIAL_HISTORY);
    setRepeaterTabs(INITIAL_REPEATER_TABS);
    setActiveRepeaterId(INITIAL_REPEATER_TABS[0].id);
    setRules(INITIAL_RULES);
    setNotes(INITIAL_NOTES);
    setInterceptEnabled(false);
    setInterceptQueue([]);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F6F7F9] dark:bg-[#0C0D10] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="h-12 px-3 sm:px-4 border-b border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419] flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
          <BrandMark className="w-6 h-6 shrink-0" />
          <span className="text-sm font-bold tracking-tight whitespace-nowrap shrink-0">
            {strings.brand}
          </span>
          <span className="hidden sm:inline text-slate-300 dark:text-white/[0.15]" aria-hidden="true">
            /
          </span>
          <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap truncate">
            {strings.nav[activeTool]}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setLocale((l) => (l === 'ar' ? 'en' : 'ar'))}
            className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {locale === 'ar' ? 'EN' : 'AR'}
          </button>
          <button
            type="button"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="p-1.5 rounded-md border border-slate-200 dark:border-white/[0.1] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer shrink-0"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Workspace Area */}
      <div className="flex-1 min-h-0 flex relative">
        {/* Desktop Sidebar */}
        <aside className="hidden md:flex flex-col w-52 shrink-0 border-e border-slate-200 dark:border-white/[0.08] bg-white dark:bg-[#121419] py-2.5 px-2">
          <nav className="flex-1 space-y-0.5 overflow-y-auto">
            {NAV_ITEMS.map(({ id, icon: Icon }) => {
              const active = activeTool === id;
              const badge =
                id === 'intercept' && interceptQueue.length > 0
                  ? interceptQueue.length
                  : id === 'history' && history.length > 0
                  ? history.length
                  : null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTool(id)}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-orange-600/12 text-orange-700 dark:text-orange-400'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{strings.nav[id]}</span>
                  </span>
                  {badge !== null && (
                    <span className="font-mono text-[11px] opacity-75 tabular-nums">{badge}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-50 w-60 max-w-[80vw] h-full bg-white dark:bg-[#121419] border-e border-slate-200 dark:border-white/[0.08] p-3 flex flex-col">
              <div className="flex items-center justify-between pb-3 mb-2 border-b border-slate-200 dark:border-white/[0.08]">
                <div className="flex items-center gap-2">
                  <BrandMark className="w-5 h-5" />
                  <span className="text-sm font-bold">{strings.brand}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1 rounded-md text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="space-y-0.5 overflow-y-auto">
                {NAV_ITEMS.map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTool(id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium cursor-pointer ${
                      activeTool === id
                        ? 'bg-orange-600/12 text-orange-700 dark:text-orange-400'
                        : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.05]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{strings.nav[id]}</span>
                  </button>
                ))}
              </nav>
            </aside>
          </div>
        )}

        {/* Active Tool Viewport */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
          {activeTool === 'browser' && (
            <BrowserView
              locale={locale}
              strings={strings}
              interceptEnabled={interceptEnabled}
              onToggleIntercept={() => setInterceptEnabled((v) => !v)}
              consoleLogs={consoleLogs}
              onClearLogs={() => setConsoleLogs([])}
              dispatchRequest={(req) => dispatchRequest(req, 'browser')}
              onSendToRepeater={handleSendToRepeater}
            />
          )}

          {activeTool === 'intercept' && (
            <InterceptView
              locale={locale}
              strings={strings}
              enabled={interceptEnabled}
              onToggle={() => setInterceptEnabled((v) => !v)}
              queue={interceptQueue}
              onForward={handleForwardIntercept}
              onDrop={handleDropIntercept}
              onSendToRepeater={handleSendToRepeater}
              onGoToBrowser={() => setActiveTool('browser')}
            />
          )}

          {activeTool === 'history' && (
            <HistoryView
              locale={locale}
              strings={strings}
              entries={history}
              onClear={() => setHistory([])}
              onSendToRepeater={handleSendToRepeater}
              onSendToIntruder={handleSendToIntruder}
            />
          )}

          {activeTool === 'repeater' && (
            <RepeaterView
              locale={locale}
              strings={strings}
              tabs={repeaterTabs}
              activeTabId={activeRepeaterId}
              onSelectTab={setActiveRepeaterId}
              onAddTab={() => {
                const newTab: RepeaterTab = {
                  id: generateId('rep'),
                  name: `Tab ${repeaterTabs.length + 1}`,
                  draft: {
                    method: 'GET',
                    url: 'https://lab.gingersnap.local/api/products',
                    headers: { Accept: 'application/json' },
                    body: '',
                  },
                  revisions: [],
                  activeRevisionIndex: -1,
                };
                setRepeaterTabs((prev) => [...prev, newTab]);
                setActiveRepeaterId(newTab.id);
              }}
              onCloseTab={(id) => {
                setRepeaterTabs((prev) => {
                  if (prev.length <= 1) return prev;
                  const next = prev.filter((t) => t.id !== id);
                  if (activeRepeaterId === id) setActiveRepeaterId(next[0].id);
                  return next;
                });
              }}
              onUpdateTab={(id, updater) =>
                setRepeaterTabs((prev) => prev.map((t) => (t.id === id ? updater(t) : t)))
              }
              onSend={async (req) => {
                const { response } = await dispatchRequest(req, 'repeater');
                return response;
              }}
              onSendToIntruder={handleSendToIntruder}
            />
          )}

          {activeTool === 'intruder' && (
            <IntruderView
              locale={locale}
              strings={strings}
              initialRequest={intruderRequest}
              onExecute={async (req) => {
                const { response } = await dispatchRequest(req, 'intruder');
                return response;
              }}
            />
          )}

          {activeTool === 'sitemap' && (
            <SitemapView
              locale={locale}
              strings={strings}
              entries={history}
              onSendToRepeater={handleSendToRepeater}
            />
          )}

          {activeTool === 'rules' && (
            <RulesView
              locale={locale}
              strings={strings}
              rules={rules}
              onChange={setRules}
            />
          )}

          {activeTool === 'decoder' && (
            <DecoderView locale={locale} strings={strings} />
          )}

          {activeTool === 'notes' && (
            <NotesView
              locale={locale}
              strings={strings}
              notes={notes}
              onChange={setNotes}
            />
          )}

          {activeTool === 'settings' && (
            <SettingsView
              locale={locale}
              theme={theme}
              onChangeLocale={setLocale}
              onChangeTheme={setTheme}
              onClearHistory={() => setHistory([])}
              onResetWorkspace={handleResetWorkspace}
            />
          )}
        </main>
      </div>
    </div>
  );
}
