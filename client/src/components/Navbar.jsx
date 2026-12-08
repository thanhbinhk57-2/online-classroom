import { useDispatch, useSelector } from 'react-redux';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { logout } from '../store/authSlice';
import { ROLE_LABEL } from '../utils/format';

const LINKS = {
  student: [
    ['/courses', 'Khóa học'],
    ['/my-courses', 'Đang học'],
    ['/grades', 'Điểm số'],
  ],
  teacher: [
    ['/courses', 'Khóa học'],
    ['/my-courses', 'Lớp của tôi'],
  ],
  admin: [
    ['/courses', 'Khóa học'],
    ['/admin/users', 'Người dùng'],
    ['/admin/categories', 'Danh mục'],
  ],
};

const navClass = ({ isActive }) =>
  `text-sm ${isActive ? 'font-semibold text-indigo-600' : 'text-slate-600 hover:text-slate-900'}`;

export default function Navbar() {
  const user = useSelector((s) => s.auth.user);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="text-lg font-bold text-indigo-600">
          🎓 Online Classroom
        </Link>
        {user ? (
          <nav className="flex flex-wrap items-center gap-4">
            {(LINKS[user.role] || []).map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/courses'} className={navClass}>
                {label}
              </NavLink>
            ))}
            <span className="text-sm text-slate-500">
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
