import { Inbox, Loader2, X } from 'lucide-react';

// Các thành phần giao diện dùng chung

export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  const styles = {
    error: 'bg-red-50 text-red-700 border-red-200/70',
    success: 'bg-green-50 text-green-700 border-green-200/70',
    info: 'bg-brand-50 text-brand-800 border-brand-100',
  };
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`mb-3 flex items-start justify-between gap-3 rounded-lg border px-3 py-2 text-sm ${styles[type]}`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="-mr-1 rounded p-0.5 opacity-60 hover:opacity-100" aria-label="Đóng">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Loading({ text = 'Đang tải...' }) {
  return (
    <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin text-brand-500" />
      {text}
    </p>
  );
}

export function Empty({ children, icon: Icon = Inbox, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="h-5 w-5" />
      </span>
      <p className="max-w-sm text-sm text-slate-500">{children}</p>
      {action}
    </div>
  );
}

export function ProgressBar({ value = 0 }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-500">
        <span>Tiến độ</span>
        <span className="font-medium text-slate-700">{value}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

// Tiêu đề trang: tên trang, mô tả ngắn (nếu có) và nút hành động bên phải
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="-mx-4 mb-5 no-scrollbar flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-4 sm:mx-0 sm:px-0" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={active === t.key}
          onClick={() => onChange(t.key)}
          className={`relative shrink-0 whitespace-nowrap rounded-t-md px-3 py-2.5 text-sm transition-colors sm:px-4 ${
            active === t.key
              ? 'font-semibold text-brand-700'
              : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-800'
          }`}
        >
          {t.label}
          <span className={`absolute inset-x-2 -bottom-px h-[3px] rounded-t-full bg-brand-600 transition-opacity ${active === t.key ? '' : 'opacity-0'}`} />
        </button>
      ))}
    </div>
  );
}
