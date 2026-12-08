import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { logout } from '../store/authSlice';
import { ROLE_LABEL } from '../utils/format';
import { useSocket } from '../realtime/SocketProvider';
import NotificationBell from './NotificationBell';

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

const navClass = ({ isActive }) =>
  `relative text-sm ${isActive ? 'font-semibold text-indigo-600' : 'text-slate-600 hover:text-slate-900'}`;

export default function Navbar() {
  const user = useSelector((s) => s.auth.user);
  const chatUnread = useSelector((s) => s.notifications.chatUnread);
  const { connected } = useSocket();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="text-lg font-bold text-indigo-600">
          🎓 Online Classroom
        </Link>
        {user ? (
          <nav className="flex flex-wrap items-center gap-4">
            {(LINKS[user.role] || []).map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/courses'} className={navClass}>
                {label}
                {to === '/chat' && chatUnread > 0 && (
                  <span className="ml-1 rounded-full bg-red-600 px-1.5 text-[10px] font-bold text-white">
                    {chatUnread > 99 ? '99+' : chatUnread}
                  </span>
                )}
              </NavLink>
            ))}
            <NotificationBell />
            <span className="flex items-center gap-1.5 text-sm text-slate-500">
              <span
                className={`h-2 w-2 rounded-full ${connected ? 'bg-green-500' : 'bg-slate-300'}`}
                title={connected ? 'Đã kết nối realtime' : 'Mất kết nối realtime'}
              />
              {user.name} · {ROLE_LABEL[user.role]}
            </span>
            <button type="button" className="btn-outline" onClick={handleLogout}>
              Đăng xuất
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-3">
            <NavLink to="/login" className={navClass}>
              Đăng nhập
            </NavLink>
            <Link to="/register" className="btn-primary">
              Đăng ký
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
