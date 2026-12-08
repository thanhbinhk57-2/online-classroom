import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../store/notificationSlice';
import { timeAgo } from '../utils/format';

const ICONS = { assignment: '📝', graded: '✅', post: '📢', mention: '@', comment: '💬', meeting: '🎥', deadline: '⏰' };

// Chuông thông báo (Activity) với danh sách thả xuống
export default function NotificationBell() {
  const { items, unread, hasMore } = useSelector((s) => s.notifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openItem = (n) => {
    if (!n.read) dispatch(markNotificationRead(n._id));
    setOpen(false);
    if (n.link) navigate(n.link);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
        aria-label={`Thông báo${unread ? ` (${unread} chưa đọc)` : ''}`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-96 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <p className="font-semibold">Hoạt động</p>
            {unread > 0 && (
              <button type="button" className="text-xs link" onClick={() => dispatch(markAllNotificationsRead())}>
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {items.length === 0 && <p className="px-4 py-8 text-center text-sm text-slate-500">Chưa có thông báo nào.</p>}
            {items.map((n) => (
              <button
                key={n._id}
                type="button"
                onClick={() => openItem(n)}
                className={`flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 ${n.read ? '' : 'bg-indigo-50/60'}`}
              >
                <span className="mt-0.5 w-5 shrink-0 text-center">{ICONS[n.type] || '🔔'}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${n.read ? 'text-slate-700' : 'font-medium text-slate-900'}`}>{n.title}</span>
                  {n.body && <span className="mt-0.5 block truncate text-xs text-slate-500">{n.body}</span>}
                  <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                </span>
                {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-600" />}
              </button>
            ))}
            {hasMore && (
              <button
                type="button"
                className="w-full py-2.5 text-center text-sm link"
                onClick={() => dispatch(fetchNotifications({ before: items[items.length - 1]?.createdAt }))}
              >
                Xem thêm
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
