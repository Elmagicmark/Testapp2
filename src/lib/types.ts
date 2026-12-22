export type ToolId =
  | 'browser'
  | 'intercept'
  | 'history'
  | 'repeater'
  | 'intruder'
  | 'sitemap'
  | 'rules'
  | 'decoder'
  | 'notes'
  | 'settings';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export type Locale = 'ar' | 'en';
export type ThemeMode = 'dark' | 'light';

export interface HttpRequestData {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  body: string;
}

export interface HttpResponseData {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  sizeBytes: number;
  durationMs: number;
  truncated?: boolean;
  error?: string;
}

export interface HistoryEntry {
  id: string;
  timestamp: string;
  source: 'browser' | 'repeater' | 'intruder' | 'intercept';
  request: HttpRequestData;
  originalRequest?: HttpRequestData;
  response: HttpResponseData;
  modified: boolean;
  dropped?: boolean;
  note?: string;
  isSandbox?: boolean;
}

export interface InterceptItem {
  id: string;
  timestamp: string;
  source: 'browser' | 'manual';
  request: HttpRequestData;
  originalRequest: HttpRequestData;
  resolve: (action: 'forward' | 'drop', edited?: HttpRequestData) => void;
}

export interface RepeaterRevision {
  id: string;
  timestamp: string;
  request: HttpRequestData;
  response: HttpResponseData;
}

export interface RepeaterTab {
  id: string;
  name: string;
  draft: HttpRequestData;
  revisions: RepeaterRevision[];
  activeRevisionIndex: number;
}

export interface RewriteRule {
  id: string;
  enabled: boolean;
  name: string;
  type: 'match_replace' | 'scope_include' | 'scope_exclude';
  target: 'url' | 'request_header' | 'request_body' | 'response_body';
  match: string;
  replace: string;
}

export interface IntruderResultRow {
  index: number;
  payload: string;
  status: number;
  statusText: string;
  sizeBytes: number;
  durationMs: number;
  lengthDelta: number;
  error?: string;
  request: HttpRequestData;
  response: HttpResponseData;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface ConsoleLogItem {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'network';
  message: string;
}
