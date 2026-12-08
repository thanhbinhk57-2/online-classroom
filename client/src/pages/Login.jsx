import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearAuthError, login } from '../store/authSlice';
import { Alert } from '../components/ui';

export default function Login() {
  const [form, setForm] = useState({ email: '', password: '' });
  const { loading, error } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    dispatch(clearAuthError());
  }, [dispatch]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    const result = await dispatch(login(form));
    if (login.fulfilled.match(result)) navigate(location.state?.from || '/courses', { replace: true });
  };

  return (
    <div className="card mx-auto mt-6 max-w-sm p-6">
      <h1 className="mb-4 text-xl font-bold">Đăng nhập</h1>
      <Alert>{error}</Alert>
      <form onSubmit={onSubmit} className="space-y-3">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" value={form.email} onChange={onChange} required autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="password">Mật khẩu</label>
          <input id="password" name="password" type="password" className="input" value={form.password} onChange={onChange} required />
        </div>
        <button type="submit" className="btn-primary w-full py-2" disabled={loading}>
          {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        Chưa có tài khoản? <Link to="/register" className="link">Đăng ký</Link>
      </p>
    </div>
  );
}
