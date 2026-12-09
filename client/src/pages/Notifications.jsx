import { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { BellOff, CheckCheck, Loader2 } from 'lucide-react';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '../store/notificationSlice';
import NotificationItem, { NOTIFICATION_TYPES } from '../components/NotificationItem';
import { Empty, PageHeader, Segmented, SkeletonRows } from '../components/ui';
import { sameDay } from '../utils/format';

// Chia thông báo theo ngày: Hôm nay, Hôm qua, rồi theo ngày cụ thể
function groupByDay(items) {
  const today = new Date();
  const yesterday = new Date(Date.now() - 86400000);
  const groups = [];
  items.forEach((n) => {
    let label;
    if (sameDay(n.createdAt, today)) label = 'Hôm nay';
    else if (sameDay(n.createdAt, yesterday)) label = 'Hôm qua';
    else {
      const d = new Date(n.createdAt).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' });
      label = d.charAt(0).toUpperCase() + d.slice(1);
    }
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(n);
    else groups.push({ label, items: [n] });
  });
  return groups;
}

export default function Notifications() {
  const { items, unread, hasMore, loaded } = useSelector((s) => s.notifications);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [view, setView] = useState('all');
  const [type, setType] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);

  const filtered = useMemo(() => {
    const types = NOTIFICATION_TYPES.find((t) => t.key === type)?.types;
    return items.filter((n) => (view === 'all' || !n.read) && (!types || types.includes(n.type)));
  }, [items, view, type]);

  const open = (n) => {
    if (!n.read) dispatch(markNotificationRead(n._id));
    if (n.link) navigate(n.link);
  };

  const loadMore = async () => {
    setLoadingMore(true);
    await dispatch(fetchNotifications({ before: items[items.length - 1]?.createdAt }));
    setLoadingMore(false);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Thông báo"
        subtitle="Bài tập mới, điểm, bài đăng, lịch họp và yêu cầu tham gia lớp của bạn."
      >
        {unread > 0 && (
          <button type="button" className="btn-outline" onClick={() => dispatch(markAllNotificationsRead())}>
            <CheckCheck className="h-4 w-4" /> Đánh dấu đã đọc hết
          </button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          label="Hiển thị"
          value={view}
          onChange={setView}
          options={[{ value: 'all', label: 'Tất cả' }, { value: 'unread', label: 'Chưa đọc', count: unread }]}
        />
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Lọc theo loại">
          {[{ key: '', label: 'Mọi loại' }, ...NOTIFICATION_TYPES].map((t) => (
            <button
              key={t.key}
              type="button"
              aria-pressed={type === t.key}
              onClick={() => setType(t.key)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-sm transition-colors ${
                type === t.key ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {!loaded ? (
        <div className="card"><SkeletonRows rows={5} label="Đang tải thông báo" /></div>
      ) : filtered.length === 0 ? (
        <Empty icon={BellOff} title={items.length ? 'Không có thông báo phù hợp' : 'Chưa có thông báo nào'}>
          {items.length
            ? 'Thử chọn "Tất cả" hoặc "Mọi loại" để xem các thông báo khác.'
            : 'Khi có bài tập mới, điểm số hay bài đăng trong lớp, thông báo sẽ hiện ở đây.'}
        </Empty>
      ) : (
        <div className="space-y-5">
          {groupByDay(filtered).map((g) => (
            <section key={g.label} aria-label={g.label}>
              <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">{g.label}</h2>
              <div className="card divide-y divide-line overflow-hidden">
                {g.items.map((n) => <NotificationItem key={n._id} n={n} onOpen={open} large />)}
              </div>
            </section>
          ))}
        </div>
      )}

      {loaded && hasMore && (
        <div className="mt-5 flex justify-center">
          <button type="button" className="btn-outline" onClick={loadMore} disabled={loadingMore}>
            {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
            {loadingMore ? 'Đang tải...' : 'Tải thông báo cũ hơn'}
          </button>
        </div>
      )}
    </div>
  );
}
