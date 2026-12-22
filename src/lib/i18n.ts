import type { Locale, ToolId } from './types';

export interface Strings {
  brand: string;
  interceptOn: string;
  interceptOff: string;
  nav: Record<ToolId, string>;
  common: {
    send: string;
    sending: string;
    forward: string;
    drop: string;
    clear: string;
    search: string;
    copy: string;
    copied: string;
    exportJson: string;
    importJson: string;
    save: string;
    delete: string;
    add: string;
    cancel: string;
    reset: string;
    toRepeater: string;
    toIntruder: string;
    copyCurl: string;
    raw: string;
    headers: string;
    body: string;
    diff: string;
    request: string;
    response: string;
    noData: string;
    method: string;
    status: string;
    url: string;
    host: string;
    path: string;
    size: string;
    time: string;
    modified: string;
    original: string;
    enabled: string;
  };
}

const AR: Strings = {
  brand: 'Gingersnap',
  interceptOn: 'الاعتراض مفعل',
  interceptOff: 'الاعتراض متوقف',
  nav: {
    browser: 'المتصفح',
    intercept: 'الاعتراض',
    history: 'السجل',
    repeater: 'المكرر',
    intruder: 'الفاحص',
    sitemap: 'خريطة الموقع',
    rules: 'القواعد',
    decoder: 'الترميز',
    notes: 'الملاحظات',
    settings: 'الإعدادات',
  },
  common: {
    send: 'إرسال',
    sending: 'جارٍ الإرسال…',
    forward: 'تمرير',
    drop: 'إسقاط',
    clear: 'مسح',
    search: 'بحث…',
    copy: 'نسخ',
    copied: 'تم النسخ',
    exportJson: 'تصدير JSON',
    importJson: 'استيراد JSON',
    save: 'حفظ',
    delete: 'حذف',
    add: 'إضافة',
    cancel: 'إلغاء',
    reset: 'إعادة ضبط',
    toRepeater: 'للمكرر',
    toIntruder: 'للفاحص',
    copyCurl: 'نسخ cURL',
    raw: 'خام',
    headers: 'الترويسات',
    body: 'المحتوى',
    diff: 'المقارنة',
    request: 'الطلب',
    response: 'الاستجابة',
    noData: 'لا توجد بيانات بعد',
    method: 'الطريقة',
    status: 'الحالة',
    url: 'الرابط',
    host: 'المضيف',
    path: 'المسار',
    size: 'الحجم',
    time: 'الزمن',
    modified: 'معدّل',
    original: 'أصلي',
    enabled: 'مفعّل',
  },
};

const EN: Strings = {
  brand: 'Gingersnap',
  interceptOn: 'Intercept On',
  interceptOff: 'Intercept Off',
  nav: {
    browser: 'Browser',
    intercept: 'Intercept',
    history: 'History',
    repeater: 'Repeater',
    intruder: 'Intruder',
    sitemap: 'Sitemap',
    rules: 'Rules',
    decoder: 'Decoder',
    notes: 'Notes',
    settings: 'Settings',
  },
  common: {
    send: 'Send',
    sending: 'Sending…',
    forward: 'Forward',
    drop: 'Drop',
    clear: 'Clear',
    search: 'Search…',
    copy: 'Copy',
    copied: 'Copied',
    exportJson: 'Export JSON',
    importJson: 'Import JSON',
    save: 'Save',
    delete: 'Delete',
    add: 'Add',
    cancel: 'Cancel',
    reset: 'Reset',
    toRepeater: 'Repeater',
    toIntruder: 'Intruder',
    copyCurl: 'Copy cURL',
    raw: 'Raw',
    headers: 'Headers',
    body: 'Body',
    diff: 'Diff',
    request: 'Request',
    response: 'Response',
    noData: 'No data yet',
    method: 'Method',
    status: 'Status',
    url: 'URL',
    host: 'Host',
    path: 'Path',
    size: 'Size',
    time: 'Time',
    modified: 'Modified',
    original: 'Original',
    enabled: 'Enabled',
  },
};

export function getStrings(locale: Locale): Strings {
  return locale === 'ar' ? AR : EN;
}
