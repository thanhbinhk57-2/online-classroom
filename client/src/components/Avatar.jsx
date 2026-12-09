import { useState } from 'react';
import { API_BASE } from '../api/client';
import { initials } from '../utils/format';
import { useSocket } from '../realtime/SocketProvider';
import { OFFLINE, statusInfo } from '../utils/presence';

// Đủ tương phản với chữ trắng (WCAG AA)
const COLORS = ['bg-brand-600', 'bg-emerald-700', 'bg-amber-700', 'bg-rose-600', 'bg-sky-700', 'bg-violet-600', 'bg-teal-700'];

const colorOf = (key = '') => COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

export const avatarSrc = (user) => (user?.avatar ? `${API_BASE}/avatars/${user.avatar}` : null);

const SIZES = {
  xs: 'h-5 w-5 text-[9px]',
  sm: 'h-7 w-7 text-[11px]',
  md: 'h-9 w-9 text-xs',
  lg: 'h-11 w-11 text-sm',
  xl: 'h-24 w-24 text-2xl',
};
const DOT = { xs: 'h-2 w-2', sm: 'h-2.5 w-2.5', md: 'h-3 w-3', lg: 'h-3.5 w-3.5', xl: 'h-5 w-5' };

/* Ảnh đại diện (ảnh tải lên hoặc chữ cái đầu) + chấm trạng thái kiểu Teams.
 * - online={bool}: hiện chấm, màu theo trạng thái người đó chọn (Có mặt / Bận / ...)
 * - presence: tự lấy online từ kết nối realtime */
export default function Avatar({ user, size = 'md', online, presence = false }) {
  const { online: onlineSet, statuses } = useSocket();
  const [broken, setBroken] = useState(null);
  const id = user?._id;
  const isOnline = presence ? Boolean(id && onlineSet.has(id)) : online;
  const showDot = isOnline !== undefined;
  const info = isOnline ? statusInfo(statuses.get(id)) : OFFLINE;
  const src = avatarSrc(user);

  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${SIZES[size]} ${colorOf(id || user?.name)}`}>
      {src && broken !== src ? (
        <img src={src} alt={user?.name || ''} className="h-full w-full rounded-full object-cover" onError={() => setBroken(src)} />
      ) : (
        initials(user?.name)
      )}
      {showDot && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full border-2 border-white text-[8px] font-bold leading-none text-white ${DOT[size]} ${info.dot}`}
          title={info.label}
        >
          {info.icon && size !== 'xs' && size !== 'sm' ? info.icon : ''}
        </span>
      )}
    </span>
  );
}
