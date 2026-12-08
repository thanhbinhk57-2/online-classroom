import { initials } from '../utils/format';

const COLORS = ['bg-indigo-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-sky-500', 'bg-violet-500', 'bg-teal-500'];

const colorOf = (key = '') => COLORS[[...String(key)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];

// Ảnh đại diện chữ cái đầu + chấm trạng thái online
export default function Avatar({ user, size = 'md', online }) {
  const sizes = { sm: 'h-7 w-7 text-[11px]', md: 'h-9 w-9 text-xs', lg: 'h-11 w-11 text-sm' };
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${sizes[size]} ${colorOf(user?._id || user?.name)}`}>
      {initials(user?.name)}
      {online !== undefined && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${online ? 'bg-green-500' : 'bg-slate-300'}`}
          title={online ? 'Đang online' : 'Offline'}
        />
      )}
    </span>
  );
}
