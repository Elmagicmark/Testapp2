import { useEffect, useState } from 'react';
import { Copy, Check, ArrowUpDown } from 'lucide-react';
import type { Locale } from '../lib/types';
import type { Strings } from '../lib/i18n';

interface DecoderViewProps {
  locale: Locale;
  strings: Strings;
}

type Op =
  | 'url_encode'
  | 'url_decode'
  | 'b64_encode'
  | 'b64_decode'
  | 'hex_encode'
  | 'hex_decode'
  | 'html_encode'
  | 'json_pretty'
  | 'jwt_decode'
  | 'sha256';

const OPS: Array<{ id: Op; label: string }> = [
  { id: 'url_encode', label: 'URL Encode' },
  { id: 'url_decode', label: 'URL Decode' },
  { id: 'b64_encode', label: 'Base64 Encode' },
  { id: 'b64_decode', label: 'Base64 Decode' },
  { id: 'hex_encode', label: 'Hex Encode' },
  { id: 'hex_decode', label: 'Hex Decode' },
  { id: 'html_encode', label: 'HTML Entities' },
  { id: 'json_pretty', label: 'Format JSON' },
  { id: 'jwt_decode', label: 'JWT Inspector' },
  { id: 'sha256', label: 'SHA-256' },
];

function decodeJwtPart(segment: string): string {
  const padded = segment.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(segment.length / 4) * 4, '=');
  const raw = atob(padded);
  return JSON.stringify(JSON.parse(raw), null, 2);
}

export function DecoderView({ locale, strings }: DecoderViewProps) {
  const isAr = locale === 'ar';
  const [op, setOp] = useState<Op>('b64_encode');
  const [input, setInput] = useState('hello=world&role=tester');
  const [output, setOutput] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const compute = async () => {
      try {
        let res = '';
        if (op === 'url_encode') res = encodeURIComponent(input);
        else if (op === 'url_decode') res = decodeURIComponent(input);
        else if (op === 'b64_encode') {
          const bytes = new TextEncoder().encode(input);
          let bin = '';
          bytes.forEach((b) => (bin += String.fromCharCode(b)));
          res = btoa(bin);
        } else if (op === 'b64_decode') {
          const bin = atob(input.trim());
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          res = new TextDecoder().decode(bytes);
        } else if (op === 'hex_encode') {
          res = Array.from(new TextEncoder().encode(input))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
        } else if (op === 'hex_decode') {
          const clean = input.replace(/[^0-9a-fA-F]/g, '');
          const bytes = new Uint8Array(Math.floor(clean.length / 2));
          for (let i = 0; i < bytes.length; i++) {
            bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
          }
          res = new TextDecoder().decode(bytes);
        } else if (op === 'html_encode') {
          res = input
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
        } else if (op === 'json_pretty') {
          res = JSON.stringify(JSON.parse(input), null, 2);
        } else if (op === 'jwt_decode') {
          const parts = input.trim().split('.');
          if (parts.length < 2) {
            res = 'Paste a JWT token (header.payload.signature) to inspect its claims.';
          } else {
            const header = decodeJwtPart(parts[0]);
            const payload = decodeJwtPart(parts[1]);
            res = `Header:\n${header}\n\nPayload:\n${payload}`;
          }
        } else if (op === 'sha256') {
          const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
          res = Array.from(new Uint8Array(digest))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
        }
        if (active) setOutput(res);
      } catch (err) {
        if (active) setOutput(err instanceof Error ? `Error: ${err.message}` : 'Invalid input for selected transform.');
      }
    };
    void compute();
    return () => {
      active = false;
    };
  }, [input, op]);

  const copyOutput = () => {
    navigator.clipboard?.writeText(output).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  return (
    <div className="h-full overflow-auto p-5 bg-[#F6F7F9] dark:bg-[#0C0D10]">
      <div className="max-w-4xl mx-auto space-y-4">
        <div className="pb-3 border-b border-slate-200 dark:border-white/[0.08]">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {isAr ? 'أداة الترميز وفحص JWT' : 'Decoder, Encoder & JWT Inspector'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isAr
              ? 'حوّل النصوص فورياً بين URL و Base64 و Hex أو افحص محتوى JWT وحساب SHA-256 محلياً في المتصفح.'
              : 'Transform payloads between URL, Base64, Hex, HTML entities, JSON, JWT claims, and SHA-256 locally.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" dir="ltr">
          {OPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setOp(item.id)}
              className={`px-3 py-1.5 text-xs font-mono rounded-lg border whitespace-nowrap cursor-pointer transition-colors ${
                op === item.id
                  ? 'bg-orange-600 text-white border-orange-600'
                  : 'bg-white dark:bg-[#121419] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/[0.08] hover:border-orange-500/50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 border-b border-slate-100 dark:border-white/[0.06] text-xs font-medium text-slate-500">
              {isAr ? 'النص المُدخل' : 'Input'}
            </div>
            <textarea
              dir="ltr"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              rows={6}
              spellCheck={false}
              className="w-full p-3.5 font-mono text-xs bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none resize-y text-left"
            />
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setInput(output)}
              className="inline-flex items-center gap-1.5 px-3 py-1 text-xs rounded-lg border border-slate-200 dark:border-white/[0.1] bg-white dark:bg-[#121419] text-slate-600 dark:text-slate-300 hover:text-orange-600 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{isAr ? 'استخدام الناتج كمدخل' : 'Use output as input'}</span>
            </button>
          </div>

          <div className="bg-white dark:bg-[#121419] border border-slate-200 dark:border-white/[0.08] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-100 dark:border-white/[0.06]">
              <span className="text-xs font-medium text-slate-500">{isAr ? 'الناتج' : 'Output'}</span>
              <button
                type="button"
                onClick={copyOutput}
                className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? strings.common.copied : strings.common.copy}</span>
              </button>
            </div>
            <pre dir="ltr" className="p-3.5 min-h-[140px] font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-all text-left">
              {output}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
