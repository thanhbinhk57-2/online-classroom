import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Link, NavLink, useLocation, useNavigate,
} from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { logout, userChanged } from '../store/authSlice';
import { ROLE_LABEL } from '../utils/format';
import { STATUSES } from '../utils/presence';
import { useSocket } from '../realtime/SocketProvider';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';
import { toast } from './Toaster';

const COMMON = [
  ['/chat', 'Chat'],
  ['/calendar', 'Lịch'],
];

const LINKS = {
  student: [
    ['/courses', 'Khóa học'],
    ['/my-courses', 'Đang học'],
    ...COMMON,
    ['/grades', 'Điểm số'],
  ],
  teacher: [
    ['/courses', 'Khóa học'],
    ['/my-courses', 'Lớp của tôi'],
    ...COMMON,
  ],
  admin: [
    ['/courses', 'Khóa học'],
    ...COMMON,
    ['/admin/users', 'Người dùng'],
    ['/admin/categories', 'Danh mục'],
  ],
};

// Đóng khi bấm ra ngoài hoặc nhấn Esc
function useDismiss(open, setOpen) {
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
        className="flex items-center gap-2 rounded-full p-0.5 hover:bg-slate-100 sm:pr-2"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Tài khoản"
      >
        <Avatar user={user} size="md" presence />
        <span className="hidden max-w-[9rem] truncate text-sm text-slate-700 lg:inline">{user.name}</span>
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-2 w-72 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl" role="menu">
          <div className="flex items-center gap-3 border-b border-slate-100 p-4">
            <Avatar user={user} size="lg" presence />
            <div className="min-w-0">
              <p className="truncate font-semibold">{user.name}</p>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
              <p className="text-xs text-slate-400">{ROLE_LABEL[user.role]}</p>
            </div>
          </div>
          {user.statusMessage && (
            <p className="border-b border-slate-100 px-4 py-2 text-xs italic text-slate-600">“{user.statusMessage}”</p>
          )}
          <div className="border-b border-slate-100 py-1">
            {STATUSES.map((s) => (
              <button
                key={s.key}
                type="button"
                role="menuitemradio"
                aria-checked={user.status === s.key}
                onClick={() => setStatus(s.key)}
                className="flex w-full items-center gap-3 px-4 py-1.5 text-left text-sm hover:bg-slate-50"
              >
                <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                <span className="flex-1">{s.label}</span>
                {user.status === s.key && <span className="text-indigo-600">✓</span>}
              </button>
            ))}
          </div>
          <div className="py-1">
            <Link to="/profile" onClick={() => setOpen(false)} className="block px-4 py-2 text-sm hover:bg-slate-50" role="menuitem">
              👤 Hồ sơ cá nhân
            </Link>
            <button type="button" onClick={handleLogout} className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-slate-50" role="menuitem">
              ↪ Đăng xuất
            </button>
          </div>
          <p className="flex items-center gap-1.5 border-t border-slate-100 px-4 py-2 text-[11px] text-slate-400">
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
      className="hidden w-48 sm:block lg:w-64"
      role="search"
    >
      <input
        className="input h-9 bg-slate-50 py-1.5"
        type="search"
        placeholder="🔍 Tìm kiếm"
        aria-label="Tìm kiếm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </form>
  );
}

const navClass = ({ isActive }) =>
  `relative whitespace-nowrap text-sm ${isActive ? 'font-semibold text-indigo-600' : 'text-slate-600 hover:text-slate-900'}`;
const mobileNavClass = ({ isActive }) =>
  `flex items-center justify-between rounded-md px-3 py-2 text-sm ${isActive ? 'bg-indigo-50 font-semibold text-indigo-600' : 'text-slate-700 hover:bg-slate-50'}`;

export default function Navbar() {
  const user = useSelector((s) => s.auth.user);
  const chatUnread = useSelector((s) => s.notifications.chatUnread);
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => { setMenuOpen(false); }, [location.pathname, location.search]);

  const links = user ? LINKS[user.role] || [] : [];
  const badge = (to) => to === '/chat' && chatUnread > 0 && (
    <span className="ml-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
      {chatUnread > 99 ? '99+' : chatUnread}
    </span>
  );

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-2.5 sm:px-6">
        {user && (
          <button
            type="button"
            className="relative -ml-1 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={menuOpen}
          >
            <svg viewBox="0 0 20 20" className="h-5 w-5" fill="currentColor" aria-hidden="true">
              <path d="M3 5h14v2H3zM3 9h14v2H3zM3 13h14v2H3z" />
            </svg>
            {chatUnread > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-red-600" />}
          </button>
        )}
        <Link to="/" className="shrink-0 text-lg font-bold text-indigo-600">
          🎓 <span className="hidden min-[400px]:inline">Online Classroom</span>
        </Link>

        {user ? (
          <>
            <nav className="ml-2 hidden items-center gap-4 md:flex">
              {links.map(([to, label]) => (
                <NavLink key={to} to={to} end={to === '/courses'} className={navClass}>
                  {label}
                  {badge(to)}
                </NavLink>
              ))}
            </nav>
            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <SearchBox />
              <Link to="/search" className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 sm:hidden" aria-label="Tìm kiếm">🔍</Link>
              <NotificationBell />
              <UserMenu user={user} />
            </div>
          </>
        ) : (
          <nav className="ml-auto flex items-center gap-3">
            <NavLink to="/login" className={navClass}>
              Đăng nhập
            </NavLink>
            <Link to="/register" className="btn-primary">
              Đăng ký
            </Link>
          </nav>
        )}
      </div>

      {user && menuOpen && (
        <nav className="border-t border-slate-100 px-3 py-2 md:hidden">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end={to === '/courses'} className={mobileNavClass}>
              {label}
              {badge(to)}
            </NavLink>
          ))}
          <NavLink to="/profile" className={mobileNavClass}>Hồ sơ cá nhân</NavLink>
        </nav>
      )}
    </header>
  );
}
