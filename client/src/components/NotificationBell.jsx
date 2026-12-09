import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, BellOff } from 'lucide-react';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../store/notificationSlice';
import useDismiss from '../hooks/useDismiss';
import NotificationItem from './NotificationItem';

// Chuông thông báo trên thanh trên (điện thoại): xem nhanh, mở trang Thông báo để xem đầy đủ
export default function NotificationBell() {
  const { items, unread, hasMore } = useSelector((s) => s.notifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);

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
        aria-label={`Thông báo${unread ? `, ${unread} chưa đọc` : ''}`}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[11px] font-bold leading-[18px] text-white ring-2 ring-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="popover animate-pop fixed inset-x-2 top-14 z-30 overflow-hidden sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold text-slate-900">Thông báo</p>
            {unread > 0 && (
              <button type="button" className="text-sm link" onClick={() => dispatch(markAllNotificationsRead())}>
                Đánh dấu đã đọc hết
              </button>
            )}
          </div>
          <div className="thin-scroll max-h-[65vh] overflow-y-auto">
            {items.length === 0 && (
              <p className="flex flex-col items-center gap-2 px-4 py-10 text-center text-sm text-slate-500">
                <BellOff className="h-6 w-6 text-slate-300" />
                Chưa có thông báo nào.
              </p>
            )}
            {items.map((n) => <NotificationItem key={n._id} n={n} onOpen={openItem} />)}
            {hasMore && (
              <button
                type="button"
                className="w-full py-2.5 text-center text-sm link"
                onClick={() => dispatch(fetchNotifications({ before: items[items.length - 1]?.createdAt }))}
              >
                Tải thêm
              </button>
            )}
          </div>
          <Link to="/notifications" onClick={() => setOpen(false)} className="block border-t border-line py-3 text-center text-sm link">
            Mở trang Thông báo
          </Link>
        </div>
      )}
    </div>
  );
}
