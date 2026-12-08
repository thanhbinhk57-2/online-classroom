// Các thành phần giao diện dùng chung

export function Alert({ type = 'error', children, onClose }) {
  if (!children) return null;
  const styles = {
    error: 'bg-red-50 text-red-700 border-red-100',
    success: 'bg-green-50 text-green-700 border-green-100',
    info: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  };
  return (
    <div className={`mb-3 flex items-start justify-between gap-3 rounded-md border px-3 py-2 text-sm ${styles[type]}`}>
      <span>{children}</span>
      {onClose && (
        <button type="button" onClick={onClose} className="opacity-60 hover:opacity-100" aria-label="Đóng">
          ✕
        </button>
      )}
    </div>
  );
}

export function Loading({ text = 'Đang tải...' }) {
  return <p className="py-8 text-center text-sm text-slate-500">{text}</p>;
}

export function Empty({ children }) {
  return <p className="card p-6 text-center text-sm text-slate-500">{children}</p>;
}

export function ProgressBar({ value = 0 }) {
  return (
    <div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${value}%` }} />
      </div>
      <p className="mt-1 text-xs text-slate-500">Tiến độ: {value}%</p>
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="-mx-4 mb-4 no-scrollbar flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 px-4 sm:mx-0 sm:px-0">
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          onClick={() => onChange(t.key)}
          className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm sm:px-4 ${
            active === t.key
              ? 'border-indigo-600 font-semibold text-indigo-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
