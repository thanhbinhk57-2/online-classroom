import { useSelector } from 'react-redux';
import { Navigate, Outlet, useLocation } from 'react-router-dom';

// Chặn truy cập khi chưa đăng nhập hoặc sai vai trò
export default function ProtectedRoute({ roles }) {
  const { token, user } = useSelector((s) => s.auth);
  const location = useLocation();

  if (!token || !user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) {
    return (
      <div className="card mx-auto max-w-md p-6 text-center">
        <h2 className="text-lg font-semibold">Không có quyền truy cập</h2>
        <p className="mt-1 text-sm text-slate-500">Trang này dành cho vai trò khác.</p>
      </div>
    );
  }
  return <Outlet />;
}
