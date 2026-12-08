import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../store/notificationSlice';
import {
  AtSign, Bell, BellOff, CircleCheck, ClipboardList, Clock, Megaphone, MessageCircle, UserPlus, Video,
} from 'lucide-react';
import { timeAgo } from '../utils/format';

const ICONS = {
  assignment: [ClipboardList, 'bg-blue-50 text-blue-600'],
  graded: [CircleCheck, 'bg-green-50 text-green-700'],
  post: [Megaphone, 'bg-chalk-soft text-amber-800'],
  mention: [AtSign, 'bg-brand-50 text-brand-700'],
  comment: [MessageCircle, 'bg-slate-100 text-slate-600'],
  meeting: [Video, 'bg-brand-50 text-brand-700'],
  deadline: [Clock, 'bg-red-50 text-red-600'],
  join: [UserPlus, 'bg-brand-50 text-brand-700'],
};

function TypeIcon({ type }) {
  const [Icon, cls] = ICONS[type] || [Bell, 'bg-slate-100 text-slate-500'];
  return <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${cls}`}><Icon className="h-4 w-4" /></span>;
}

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
        className={`icon-btn relative ${open ? 'bg-slate-100 text-slate-900' : ''}`}
        aria-label={`Thông báo${unread ? ` (${unread} chưa đọc)` : ''}`}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ring-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="popover animate-pop fixed inset-x-2 top-14 z-30 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <p className="font-semibold text-slate-900">Hoạt động</p>
            {unread > 0 && (
              <button type="button" className="text-xs link" onClick={() => dispatch(markAllNotificationsRead())}>
                Đánh dấu tất cả đã đọc
              </button>
            )}
          </div>
          <div className="thin-scroll max-h-[70vh] overflow-y-auto">
            {items.length === 0 && (
              <p className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-slate-500">
                <BellOff className="h-6 w-6 text-slate-300" />
                Chưa có thông báo nào.
              </p>
            )}
            {items.map((n) => (
              <button
                key={n._id}
                type="button"
                onClick={() => openItem(n)}
                className={`flex w-full gap-3 border-b border-slate-100/70 px-4 py-3 text-left transition-colors hover:bg-slate-50 ${n.read ? '' : 'bg-brand-50/50'}`}
              >
                <TypeIcon type={n.type} />
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm ${n.read ? 'text-slate-700' : 'font-medium text-slate-900'}`}>{n.title}</span>
                  {n.body && <span className="mt-0.5 block truncate text-xs text-slate-500">{n.body}</span>}
                  <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                </span>
                {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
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
