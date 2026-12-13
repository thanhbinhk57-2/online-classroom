import { Link } from 'react-router-dom';
import {
  AlertTriangle, ChevronRight, Inbox, Loader2, RotateCw, X,
} from 'lucide-react';
import { tone as toneOf } from '../utils/tones';

// Các thành phần giao diện dùng chung

export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  const styles = {
    error: 'bg-red-50 text-red-800 border-red-200/80',
    success: 'bg-green-50 text-green-800 border-green-200/80',
    info: 'bg-brand-50 text-brand-800 border-brand-100',
  };
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`mb-3 flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-sm ${styles[type]}`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="-mr-1 rounded p-0.5 opacity-60 hover:opacity-100" aria-label="Đóng thông báo">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function Loading({ text = 'Đang tải...' }) {
  return (
    <p className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin text-brand-600" />
      {text}
    </p>
  );
}

// Khung xám giữ chỗ khi đang tải danh sách
export function Skeleton({ className = '' }) {
  return <span className={`skeleton block ${className}`} aria-hidden="true" />;
}

export function SkeletonRows({ rows = 3, label = 'Đang tải' }) {
  return (
    <div className="space-y-3 p-4" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 3 }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Đang tải lớp học">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card overflow-hidden">
          <Skeleton className="h-28 rounded-none" />
          <div className="space-y-2.5 p-4">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
            <Skeleton className="mt-4 h-3 w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Empty({ children, icon: Icon = Inbox, action, title }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon className="h-6 w-6" />
      </span>
      {title && <p className="font-semibold text-slate-800">{title}</p>}
      <p className="max-w-sm text-sm text-slate-500">{children}</p>
      {action}
    </div>
  );
}

// Lỗi khi tải dữ liệu: nói rõ chuyện gì xảy ra và cho thử lại
export function ErrorState({ message, onRetry, compact = false }) {
  return (
    <div role="alert" className={`flex flex-col items-center gap-3 text-center ${compact ? 'px-4 py-6' : 'rounded-2xl border border-red-200/80 bg-red-50/60 px-6 py-10'}`}>
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-red-100 text-red-600">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <p className="max-w-sm text-sm text-red-800">{message || 'Không tải được dữ liệu.'}</p>
      {onRetry && (
        <button type="button" className="btn-outline" onClick={onRetry}>
          <RotateCw className="h-4 w-4" /> Thử lại
        </button>
      )}
    </div>
  );
}

export function ProgressBar({ value = 0, label = 'Tiến độ', color }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-slate-500">
        <span>{label}</span>
        <span className="font-semibold text-slate-700">{value}%</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full transition-all ${color ? '' : 'bg-brand-600'}`} style={{ width: `${value}%`, ...(color ? { backgroundColor: color } : {}) }} />
      </div>
    </div>
  );
}

// Tiêu đề trang: tên trang, mô tả ngắn (nếu có) và nút hành động bên phải
export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

// Khối nội dung có tiêu đề, dùng trên trang tổng quan
export function Section({
  title, icon: Icon, to, linkLabel = 'Xem tất cả', count, children, className = '', tone = 'blue',
}) {
  const t = toneOf(tone);
  return (
    <section className={`card flex min-w-0 flex-col ${className}`} aria-label={typeof title === 'string' ? title : undefined}>
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <h2 className="section-title flex min-w-0 items-center gap-2.5">
          {Icon && (
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${t.chip}`}>
              <Icon className="h-[18px] w-[18px]" />
            </span>
          )}
          <span className="min-w-0 leading-snug sm:truncate">{title}</span>
          {count > 0 && <span className="badge shrink-0">{count}</span>}
        </h2>
        {to && (
          <Link to={to} className="inline-flex shrink-0 items-center gap-0.5 rounded-lg px-1.5 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50">
            {linkLabel} <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </header>
      <div className="flex-1">{children}</div>
    </section>
  );
}

// accent: màu riêng (ví dụ màu của lớp) cho vạch dưới tab đang chọn; bỏ trống thì dùng màu chủ đạo
export function Tabs({
  tabs, active, onChange, label = 'Mục', accent,
}) {
  // Phím mũi tên trái/phải để chuyển tab
  const onKeyDown = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.key === active);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    onChange(next.key);
    e.currentTarget.querySelector(`[data-key="${next.key}"]`)?.focus();
  };
  return (
    <div className="-mx-4 mb-5 no-scrollbar flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line px-4 sm:mx-0 sm:px-0" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
      {tabs.map((t) => {
        const on = active === t.key;
        const Icon = t.icon;
        return (
          <button
            key={t.key}
            data-key={t.key}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.key)}
            className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-t-lg px-3 py-3 text-sm transition-colors sm:px-4 ${
              on ? 'font-semibold text-brand-700' : 'text-slate-500 hover:bg-slate-100/70 hover:text-slate-800'
            }`}
          >
            {Icon && <Icon className="h-4 w-4" />}
            {t.label}
            <span
              className={`absolute inset-x-2 -bottom-px h-[3px] rounded-t-full transition-opacity ${accent ? '' : 'bg-brand-600'} ${on ? '' : 'opacity-0'}`}
              style={accent ? { backgroundColor: accent } : undefined}
            />
          </button>
        );
      })}
    </div>
  );
}

// Nhóm nút chọn một trong vài chế độ xem (Lớp của tôi / Tất cả lớp...)
export function Segmented({ options, value, onChange, label }) {
  return (
    <div className="inline-flex rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${
            value === o.value ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          {o.label}
          {o.count > 0 && <span className={`rounded-full px-1.5 text-xs ${value === o.value ? 'bg-brand-50' : 'bg-slate-200'}`}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}
