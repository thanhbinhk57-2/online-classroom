import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Link, NavLink, useLocation, useNavigate,
} from 'react-router-dom';
import {
  Bell, BookOpenCheck, CalendarDays, Check, ClipboardList, FolderTree, GraduationCap, House, LibraryBig,
  LogOut, MessageSquare, Search, UserCog, UserRound,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { logout, userChanged } from '../store/authSlice';
import { ROLE_LABEL } from '../utils/format';
import { STATUSES } from '../utils/presence';
import { useSocket } from '../realtime/SocketProvider';
import Avatar from './Avatar';
import NotificationBell from './NotificationBell';
import { toast } from './Toaster';
import useDismiss from '../hooks/useDismiss';
import { tone } from '../utils/tones';

// Mục điều hướng chính. match: các đường dẫn cũng tính là đang ở mục này; tone: màu riêng của mục (utils/tones.js)
const HOME = { to: '/home', label: 'Trang chủ', icon: House, tone: 'blue' };
const CALENDAR = { to: '/calendar', label: 'Lịch', icon: CalendarDays, tone: 'violet' };
const ASSIGNMENTS = { to: '/assignments', label: 'Bài tập', icon: ClipboardList, tone: 'amber' };
const CHAT = { to: '/chat', label: 'Tin nhắn', icon: MessageSquare, badge: 'chat', tone: 'sky' };
const NOTIFICATIONS = { to: '/notifications', label: 'Thông báo', icon: Bell, badge: 'notifications', tone: 'rose' };

const classes = (to) => ({ to, label: 'Lớp học', icon: LibraryBig, tone: 'teal', match: ['/my-courses', '/courses', '/join'] });

const NAV = {
  student: {
    main: [HOME, classes('/my-courses'), CALENDAR, ASSIGNMENTS, CHAT, NOTIFICATIONS],
    extra: { title: 'Học tập', links: [{ to: '/grades', label: 'Điểm số', icon: BookOpenCheck, tone: 'green' }] },
    mobile: ['/home', '/my-courses', '/calendar', '/assignments', '/chat'],
  },
  teacher: {
    main: [HOME, classes('/my-courses'), CALENDAR, ASSIGNMENTS, CHAT, NOTIFICATIONS],
    mobile: ['/home', '/my-courses', '/calendar', '/assignments', '/chat'],
  },
  admin: {
    main: [HOME, classes('/courses'), CALENDAR, CHAT, NOTIFICATIONS],
    extra: {
      title: 'Quản trị',
      links: [
        { to: '/admin/users', label: 'Người dùng', icon: UserCog, tone: 'indigo' },
        { to: '/admin/categories', label: 'Danh mục', icon: FolderTree, tone: 'orange' },
      ],
    },
    mobile: ['/home', '/courses', '/calendar', '/chat'],
  },
};

const isActiveLink = (link, pathname) => [link.to, ...(link.match || [])]
  .some((p) => pathname === p || pathname.startsWith(`${p}/`));

function CountBadge({ count, className = '' }) {
  if (!count) return null;
  return (
    <span className={`min-w-[20px] rounded-full bg-red-600 px-1.5 text-center text-[11px] font-bold leading-5 text-white ${className}`}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

function useBadges() {
  const chat = useSelector((s) => s.notifications.chatUnread);
  const notifications = useSelector((s) => s.notifications.unread);
  return { chat, notifications };
}

function badgeLabel(link, count) {
  return count ? `${link.label}, ${count} chưa đọc` : link.label;
}

function Logo({ compact = false }) {
  return (
    <Link to="/home" className="flex items-center gap-2.5 rounded-xl" aria-label="Online Classroom, về trang chủ">
      <span className="notebook flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
        <GraduationCap className="h-[22px] w-[22px]" />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[1.05rem] font-bold tracking-tight text-slate-900">Online Classroom</span>
          <span className="block text-xs text-slate-500">Lớp học trực tuyến</span>
        </span>
      )}
    </Link>
  );
}

function UserMenu({ user, extraLinks }) {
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

  const item = 'flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm text-slate-700 hover:bg-slate-50';

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full p-0.5 transition-colors hover:bg-slate-100 lg:pr-3"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Tài khoản: ${user.name}`}
      >
        <Avatar user={user} size="md" presence />
        <span className="hidden max-w-[10rem] text-left leading-tight lg:block">
          <span className="block truncate text-sm font-medium text-slate-800">{user.name}</span>
          <span className="block text-xs text-slate-500">{ROLE_LABEL[user.role]}</span>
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
          <div className="border-t border-line p-1.5">
            <p className="px-2.5 pb-1 pt-1.5 text-xs font-medium text-slate-500">Trạng thái</p>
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
          {/* Trên điện thoại, các mục phụ (Điểm số, Quản trị) nằm ở đây vì thanh dưới chỉ đủ chỗ cho mục chính */}
          {extraLinks?.length > 0 && (
            <div className="border-t border-line p-1.5 md:hidden">
              {extraLinks.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} onClick={() => setOpen(false)} className={item} role="menuitem">
                  <Icon className="h-4 w-4 text-slate-400" /> {label}
                </Link>
              ))}
            </div>
          )}
          <div className="border-t border-line p-1.5">
            <Link to="/profile" onClick={() => setOpen(false)} className={item} role="menuitem">
              <UserRound className="h-4 w-4 text-slate-400" /> Hồ sơ cá nhân
            </Link>
            <button type="button" onClick={handleLogout} className={`${item} w-full text-left text-red-600 hover:bg-red-50`} role="menuitem">
              <LogOut className="h-4 w-4" /> Đăng xuất
            </button>
          </div>
          <p className="flex items-center gap-1.5 border-t border-line bg-slate-50/70 px-4 py-2 text-xs text-slate-500">
            <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-green-500' : 'bg-slate-300'}`} />
            {connected ? 'Đã kết nối thời gian thực' : 'Mất kết nối, đang thử lại...'}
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
      className="relative hidden w-full max-w-lg sm:block"
      role="search"
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        className="input h-10 border-transparent bg-slate-100 py-2 pl-10 hover:border-transparent focus:bg-white"
        type="search"
        placeholder="Tìm lớp học, bài viết, tin nhắn, tệp"
        aria-label="Tìm kiếm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
    </form>
  );
}

// Một mục trên thanh bên: icon + nhãn ngang (màn rộng) hoặc icon trên nhãn dưới (máy tính bảng)
function SideLink({ link, count }) {
  const { pathname } = useLocation();
  const active = isActiveLink(link, pathname);
  const Icon = link.icon;
  const t = tone(link.tone);
  return (
    <NavLink
      to={link.to}
      aria-current={active ? 'page' : undefined}
      aria-label={badgeLabel(link, count)}
      className={`group relative flex flex-col items-center gap-1 rounded-xl px-1 py-1.5 text-center text-xs font-medium transition-colors lg:flex-row lg:gap-3 lg:px-2 lg:py-1.5 lg:text-left lg:text-sm ${
        active ? `${t.row} font-semibold` : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
      }`}
    >
      <span className={`absolute -left-3 bottom-2 top-2 w-1 rounded-r-full transition-opacity ${t.bar} ${active ? '' : 'opacity-0'}`} aria-hidden="true" />
      <span className={`relative flex h-9 w-9 items-center justify-center rounded-[0.7rem] transition-colors lg:h-8 lg:w-8 lg:rounded-lg ${active ? t.solid : t.chip}`}>
        <Icon className="h-5 w-5 lg:h-[18px] lg:w-[18px]" strokeWidth={active ? 2.2 : 1.9} />
        <CountBadge count={count} className="absolute -right-2.5 -top-2 ring-2 ring-white lg:hidden" />
      </span>
      <span className="flex-1 leading-tight">{link.label}</span>
      <CountBadge count={count} className="hidden lg:inline-block" />
    </NavLink>
  );
}

function Sidebar({ nav }) {
  const badges = useBadges();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[88px] flex-col border-r border-line bg-white px-3 pb-4 pt-3 md:flex lg:w-64 lg:px-4">
      <div className="mb-6 flex justify-center lg:justify-start lg:px-1">
        <span className="lg:hidden"><Logo compact /></span>
        <span className="hidden lg:block"><Logo /></span>
      </div>
      <nav className="flex flex-1 flex-col gap-1" aria-label="Điều hướng chính">
        {nav.main.map((link) => <SideLink key={link.to} link={link} count={badges[link.badge]} />)}
        {nav.extra && (
          <>
            <p className="mb-1 mt-5 hidden px-3 text-xs font-medium text-slate-400 lg:block">{nav.extra.title}</p>
            <span className="mx-3 my-3 border-t border-line lg:hidden" aria-hidden="true" />
            {nav.extra.links.map((link) => <SideLink key={link.to} link={link} />)}
          </>
        )}
      </nav>
    </aside>
  );
}

// Thanh tab dưới cùng (điện thoại)
function BottomNav({ nav }) {
  const { pathname } = useLocation();
  const badges = useBadges();
  const links = nav.mobile.map((to) => nav.main.find((l) => l.to === to)).filter(Boolean);
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}
      aria-label="Điều hướng chính"
    >
      {links.map((link) => {
        const active = isActiveLink(link, pathname);
        const Icon = link.icon;
        const count = badges[link.badge];
        const t = tone(link.tone);
        return (
          <NavLink
            key={link.to}
            to={link.to}
            aria-current={active ? 'page' : undefined}
            aria-label={badgeLabel(link, count)}
            className={`relative flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium ${active ? 'font-semibold text-slate-900' : 'text-slate-500'}`}
          >
            <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${active ? t.chip : ''}`}>
              <span className="relative">
                <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 1.8} />
                <CountBadge count={count} className="absolute -right-3 -top-1.5 ring-2 ring-white" />
              </span>
            </span>
            <span className="max-w-full truncate px-1">{link.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}

function Topbar({ user, extraLinks }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
      <div className="flex h-14 items-center gap-3 px-3 sm:px-6">
        <span className="shrink-0 md:hidden"><Logo compact /></span>
        <div className="flex flex-1 justify-center px-1 md:justify-start">
          <SearchBox />
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link to="/search" className="icon-btn sm:hidden" aria-label="Tìm kiếm">
            <Search className="h-5 w-5" />
          </Link>
          {/* Máy tính đã có mục Thông báo ở thanh bên; điện thoại dùng chuông để xem nhanh */}
          <span className="md:hidden"><NotificationBell /></span>
          <UserMenu user={user} extraLinks={extraLinks} />
        </div>
      </div>
    </header>
  );
}

// Khung ứng dụng sau khi đăng nhập: thanh bên + thanh trên + nội dung + thanh tab dưới (điện thoại)
export default function AppShell({ user, children }) {
  const nav = NAV[user.role] || NAV.student;
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen md:pl-[88px] lg:pl-64">
      <a href="#main" className="sr-only z-50 rounded-xl bg-brand-600 text-white shadow-pop focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:px-4 focus:py-2.5">
        Bỏ qua, tới nội dung chính
      </a>
      <Sidebar nav={nav} />
      <Topbar user={user} extraLinks={nav.extra?.links} />
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-24 pt-5 outline-none sm:px-6 md:pb-10 md:pt-6">
        <div key={pathname} className="animate-page-in">{children}</div>
      </main>
      <BottomNav nav={nav} />
    </div>
  );
}
