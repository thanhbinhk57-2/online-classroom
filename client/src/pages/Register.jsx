import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearAuthError, register } from '../store/authSlice';
import { Alert } from '../components/ui';
import AuthLayout from '../components/AuthLayout';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', role: 'student' });
  const [localError, setLocalError] = useState('');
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
    setLocalError('');
    if (form.password.length < 6) return setLocalError('Mật khẩu tối thiểu 6 ký tự');
    if (form.password !== form.confirm) return setLocalError('Mật khẩu nhập lại không khớp');
    const { confirm, ...payload } = form;
    const result = await dispatch(register(payload));
    if (register.fulfilled.match(result)) navigate(location.state?.from || '/courses', { replace: true });
  };

  return (
    <AuthLayout
      title="Tạo tài khoản"
      subtitle="Mất chưa tới một phút. Giảng viên và sinh viên đều đăng ký ở đây."
      footer={<>Đã có tài khoản? <Link to="/login" state={location.state} className="link">Đăng nhập</Link></>}
    >
      <Alert>{localError || error}</Alert>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="name">Họ tên</label>
          <input id="name" name="name" className="input" value={form.name} onChange={onChange} required />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" value={form.email} onChange={onChange} required />
        </div>
        <div>
          <label className="label" htmlFor="password">Mật khẩu</label>
          <input id="password" name="password" type="password" className="input" value={form.password} onChange={onChange} required />
        </div>
        <div>
          <label className="label" htmlFor="confirm">Nhập lại mật khẩu</label>
          <input id="confirm" name="confirm" type="password" className="input" value={form.confirm} onChange={onChange} required />
        </div>
        <div>
          <span className="label">Bạn là</span>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[['student', 'Sinh viên'], ['teacher', 'Giảng viên']].map(([value, label]) => (
              <label
                key={value}
                className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                  form.role === value ? 'border-brand-500 bg-brand-50 font-medium text-brand-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                }`}
              >
                <input type="radio" name="role" value={value} checked={form.role === value} onChange={onChange} className="accent-brand-600" />
                {label}
              </label>
            ))}
          </div>
        </div>
        <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
          {loading ? 'Đang xử lý...' : 'Đăng ký'}
        </button>
      </form>
    </AuthLayout>
  );
}
