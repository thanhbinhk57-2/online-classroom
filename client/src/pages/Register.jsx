import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { clearAuthError, register } from '../store/authSlice';
import { Alert } from '../components/ui';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '', role: 'student' });
  const [localError, setLocalError] = useState('');
  const { loading, error } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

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
    if (register.fulfilled.match(result)) navigate('/courses', { replace: true });
  };

  return (
    <div className="card mx-auto mt-6 max-w-sm p-6">
      <h1 className="mb-4 text-xl font-bold">Đăng ký tài khoản</h1>
      <Alert>{localError || error}</Alert>
      <form onSubmit={onSubmit} className="space-y-3">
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
          <div className="flex gap-4 text-sm">
            {[['student', 'Sinh viên'], ['teacher', 'Giảng viên']].map(([value, label]) => (
              <label key={value} className="flex items-center gap-2">
                <input type="radio" name="role" value={value} checked={form.role === value} onChange={onChange} />
                {label}
              </label>
            ))}
          </div>
        </div>
        <button type="submit" className="btn-primary w-full py-2" disabled={loading}>
          {loading ? 'Đang xử lý...' : 'Đăng ký'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-500">
        Đã có tài khoản? <Link to="/login" className="link">Đăng nhập</Link>
      </p>
    </div>
  );
}
