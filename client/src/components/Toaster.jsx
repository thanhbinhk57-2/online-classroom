import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// Toast nhỏ góc màn hình. Gọi toast({ title, body, link }) ở bất kỳ đâu.
const listeners = new Set();
let seq = 0;

export function toast(t) {
  const item = { id: ++seq, ...t };
  listeners.forEach((fn) => fn(item));
}

export default function Toaster() {
  const [items, setItems] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const add = (item) => {
      setItems((prev) => [...prev.slice(-3), item]);
      setTimeout(() => setItems((prev) => prev.filter((x) => x.id !== item.id)), 6000);
    };
    listeners.add(add);
    return () => listeners.delete(add);
  }, []);

  const close = (id) => setItems((prev) => prev.filter((x) => x.id !== id));

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
      {items.map((t) => (
        <div key={t.id} className="pointer-events-auto card flex items-start gap-3 p-3 shadow-lg">
          <span className="text-lg leading-none">{t.icon || '🔔'}</span>
          <button
            type="button"
            className="min-w-0 flex-1 text-left"
            onClick={() => {
              if (t.link) navigate(t.link);
              close(t.id);
            }}
          >
            <p className="text-sm font-medium text-slate-800">{t.title}</p>
            {t.body && <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">{t.body}</p>}
          </button>
          <button type="button" className="text-slate-400 hover:text-slate-600" onClick={() => close(t.id)} aria-label="Đóng">✕</button>
        </div>
      ))}
    </div>
  );
}
