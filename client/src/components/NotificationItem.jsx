import {
  AtSign, Bell, CircleCheck, ClipboardList, Clock, Megaphone, MessageCircle, UserPlus, Video,
} from 'lucide-react';
import { timeAgo } from '../utils/format';

const ICONS = {
  assignment: [ClipboardList, 'bg-brand-50 text-brand-700'],
  graded: [CircleCheck, 'bg-green-50 text-green-700'],
  post: [Megaphone, 'bg-chalk-soft text-amber-800'],
  mention: [AtSign, 'bg-violet-50 text-violet-700'],
  comment: [MessageCircle, 'bg-slate-100 text-slate-600'],
  meeting: [Video, 'bg-teal-50 text-teal-700'],
  deadline: [Clock, 'bg-red-50 text-red-600'],
  join: [UserPlus, 'bg-brand-50 text-brand-700'],
};

export const NOTIFICATION_TYPES = [
  { key: 'assignment', label: 'Bài tập', types: ['assignment', 'deadline', 'graded'] },
  { key: 'post', label: 'Bảng tin', types: ['post', 'comment', 'mention'] },
  { key: 'meeting', label: 'Lịch họp', types: ['meeting'] },
  { key: 'join', label: 'Thành viên', types: ['join'] },
];

export function TypeIcon({ type, size = 'md' }) {
  const [Icon, cls] = ICONS[type] || [Bell, 'bg-slate-100 text-slate-500'];
  const box = size === 'lg' ? 'h-10 w-10 rounded-xl' : 'h-9 w-9 rounded-full';
  return <span className={`flex shrink-0 items-center justify-center ${box} ${cls}`}><Icon className="h-[18px] w-[18px]" /></span>;
}

// Một dòng thông báo, dùng chung cho chuông (xem nhanh) và trang Thông báo
export default function NotificationItem({ n, onOpen, large = false }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={`flex w-full gap-3 text-left transition-colors hover:bg-slate-50 ${large ? 'px-4 py-3.5 sm:px-5' : 'border-b border-line/70 px-4 py-3'} ${n.read ? '' : 'bg-brand-50/50'}`}
    >
      <TypeIcon type={n.type} size={large ? 'lg' : 'md'} />
      <span className="min-w-0 flex-1">
        <span className={`block text-sm ${n.read ? 'text-slate-700' : 'font-semibold text-slate-900'}`}>{n.title}</span>
        {n.body && <span className={`mt-0.5 block text-sm text-slate-500 ${large ? 'line-clamp-2' : 'truncate'}`}>{n.body}</span>}
        <span className="mt-1 block text-xs text-slate-400">{timeAgo(n.createdAt)}</span>
      </span>
      {!n.read && (
        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-brand-600">
          <span className="sr-only">Chưa đọc</span>
        </span>
      )}
    </button>
  );
}
