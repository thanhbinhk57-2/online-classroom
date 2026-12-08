import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Link, NavLink, useLocation, useNavigate,
} from 'react-router-dom';
import {
  CalendarDays, Check, ClipboardCheck, FolderTree, GraduationCap, LibraryBig, LogOut,
  MessageSquare, Search, UserCog, UserRound, UsersRound,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { logout, userChanged } from '../store/authSlice';
import { ROLE_LABEL } from '../utils/format';
import { STATUSES } from '../utils/presence';
import { useSocket } from '../realtime/SocketProvider';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';
import { toast } from './Toaster';

const COURSES = { to: '/courses', label: 'Khóa học', icon: LibraryBig };
const CHAT = { to: '/chat', label: 'Chat', icon: MessageSquare };
const CALENDAR = { to: '/calendar', label: 'Lịch', icon: CalendarDays };

const LINKS = {
  student: [
    COURSES,
    { to: '/my-courses', label: 'Đang học', icon: UsersRound },
    CHAT,
    CALENDAR,
    { to: '/grades', label: 'Điểm số', icon: ClipboardCheck },
  ],
  teacher: [
    COURSES,
    { to: '/my-courses', label: 'Lớp dạy', icon: UsersRound },
    CHAT,
    CALENDAR,
  ],
  admin: [
    COURSES,
    CHAT,
    CALENDAR,
    { to: '/admin/users', label: 'Người dùng', icon: UserCog },
    { to: '/admin/categories', label: 'Danh mục', icon: FolderTree },
  ],
};

// Đóng khi bấm ra ngoài hoặc nhấn Esc
export function useDismiss(open, setOpen) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, setOpen]);
  return ref;
}

function UnreadBadge({ count, className = '' }) {
  if (!count) return null;
  return (
    <span className={`min-w-[18px] rounded-full bg-red-600 px-1 text-center text-[10px] font-bold leading-[18px] text-white ring-2 ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

function UserMenu({ user }) {
  const [open, setOpen] = useState(false);
  const ref = useDismiss(open, setOpen);
  const { connected } = useSocket();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const setStatus = async (status) => {
    try {
      const { data } = await api.put('/auth/me/status', { status });
      dispatch(userChanged(data.user));
    } catch (e) {
      toast({ icon: '⚠️', title: 'Không đổi được trạng thái', body: errorMessage(e) });
    }
  };

  const handleLogout = () => {
    setOpen(false);
    dispatch(logout());
    navigate('/login');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-slate-100 lg:pr-3"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Tài khoản"
      >
        <Avatar user={user} size="md" presence />
        <span className="hidden max-w-[10rem] text-left leading-tight lg:block">
          <span className="block truncate text-sm font-medium text-slate-800">{user.name}</span>
          <span className="block text-[11px] text-slate-500">{ROLE_LABEL[user.role]}</span>
        </span>
      </button>
      {open && (
        <div className="popover animate-pop absolute right-0 z-30 mt-2 w-72 max-w-[calc(100vw-1rem)] overflow-hidden" role="menu">
          <div className="flex items-center gap-3 p-4">
            <Avatar user={user} size="lg" presence />
            <div className="min-w-0">
              <p className="truncate font-semibold text-slate-900">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          {user.statusMessage && (
            <p className="mx-4 mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{user.statusMessage}</p>
          )}
          <div className="border-t border-slate-100 p-1.5">
            {STATUSES.map((s) => (
              <button
                key={s.key}
                type="button"
                role="menuitemradio"
                aria-checked={user.status === s.key}
                onClick={() => setStatus(s.key)}
                className="flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                <span className="flex-1">{s.label}</span>
                {user.status === s.key && <Check className="h-4 w-4 text-brand-600" />}
              </button>
            ))}
          </div>
          <div className="border-t border-slate-100 p-1.5">
            <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50" role="menuitem">
              <UserRound className="h-4 w-4 text-slate-400" /> Hồ sơ cá nhân
            </Link>
            <button type="button" onClick={handleLogout} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm text-red-600 hover:bg-red-50" role="menuitem">
              <LogOut className="h-4 w-4" /> Đăng xuất
            </button>
          </div>
          <p className="flex items-center gap-1.5 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500">
            <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-green-500' : 'bg-slate-300'}`} />
            {connected ? 'Đã kết nối realtime' : 'Mất kết nối realtime, đang thử lại...'}
          </p>
        </div>
      )}
    </div>
  );
}

function SearchBox() {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  useEffect(() => {
    if (location.pathname !== '/search') setQ('');
  }, [location.pathname]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (q.trim().length >= 2) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
      className="relative hidden w-full max-w-md sm:block"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        className="input h-9 border-transparent bg-slate-100 py-1.5 pl-9 hover:border-transparent focus:bg-white"
        type="search"
        placeholder="Tìm lớp học, bài viết, tin nhắn, tệp"
        aria-label="Tìm kiếm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </form>
  );
}

// Thanh điều hướng dọc bên trái (máy tính), giống thanh ứng dụng của Teams
function Rail({ links, chatUnread }) {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[80px] flex-col items-stretch bg-board px-2 pb-4 pt-3 md:flex">
      <Link to="/" className="mx-auto mb-5 flex h-10 w-10 items-center justify-center rounded-xl bg-chalk text-board" title="Online Classroom">
        <GraduationCap className="h-6 w-6" strokeWidth={2} />
      </Link>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Điều hướng chính">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/courses'}
            className={({ isActive }) => `relative flex flex-col items-center gap-1 rounded-lg px-1 py-2 text-center text-[11px] font-medium leading-tight transition-colors ${
              isActive ? 'bg-white/10 text-white' : 'text-white/60 hover:bg-white/5 hover:text-white'
            }`}
          >
            {({ isActive }) => (
              <>
                <span className={`absolute -left-2 bottom-2 top-2 w-[3px] rounded-r-full bg-chalk transition-opacity ${isActive ? '' : 'opacity-0'}`} />
                <span className="relative">
                  <Icon className={`h-[22px] w-[22px] ${isActive ? 'text-chalk' : ''}`} strokeWidth={isActive ? 2.1 : 1.7} />
                  {to === '/chat' && <UnreadBadge count={chatUnread} className="absolute -right-3 -top-2 ring-board" />}
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}

// Thanh tab dưới cùng (điện thoại)
function BottomNav({ links, chatUnread }) {
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 grid border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}
      aria-label="Điều hướng chính"
    >
      {links.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/courses'}
          className={({ isActive }) => `relative flex h-16 flex-col items-center justify-center gap-1 text-[10.5px] font-medium ${
            isActive ? 'text-brand-700' : 'text-slate-500'
          }`}
        >
          {({ isActive }) => (
            <>
              <span className={`absolute inset-x-5 top-0 h-[3px] rounded-b-full bg-brand-600 ${isActive ? '' : 'opacity-0'}`} />
              <span className="relative">
                <Icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.1 : 1.7} />
                {to === '/chat' && <UnreadBadge count={chatUnread} className="absolute -right-3 -top-1.5 ring-white" />}
              </span>
              <span className="max-w-full truncate px-1">{label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}

function Topbar({ user }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-6">
        <Link to="/" className="flex shrink-0 items-center gap-2 md:hidden" aria-label="Trang chủ">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-board text-chalk">
            <GraduationCap className="h-5 w-5" />
          </span>
          <span className="hidden font-bold tracking-tight text-slate-900 min-[360px]:inline">Online Classroom</span>
        </Link>
        <span className="hidden shrink-0 font-bold tracking-tight text-slate-900 md:inline">Online Classroom</span>
        <div className="flex flex-1 justify-center px-2">
          <SearchBox />
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link to="/search" className="icon-btn sm:hidden" aria-label="Tìm kiếm">
            <Search className="h-5 w-5" />
          </Link>
          <NotificationBell />
          <UserMenu user={user} />
        </div>
      </div>
    </header>
  );
}

// Khung ứng dụng sau khi đăng nhập: thanh trái + thanh trên + nội dung + thanh tab dưới (điện thoại)
export default function AppShell({ user, children }) {
  const chatUnread = useSelector((s) => s.notifications.chatUnread);
  const links = LINKS[user.role] || [];
  return (
    <div className="min-h-screen md:pl-[80px]">
      <Rail links={links} chatUnread={chatUnread} />
      <Topbar user={user} />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-5 sm:px-6 md:pb-10 md:pt-6">{children}</main>
      <BottomNav links={links} chatUnread={chatUnread} />
    </div>
  );
}
