import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { clearAuthError, register } from '../store/authSlice';
import { Info } from 'lucide-react';
import api from '../api/client';
import { Alert } from '../components/ui';
import AuthLayout from '../components/AuthLayout';

export default function Register() {
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [localError, setLocalError] = useState('');
  const [orgDomains, setOrgDomains] = useState([]);
  const { loading, error } = useSelector((s) => s.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    dispatch(clearAuthError());
    api.get('/auth/config').then(({ data }) => setOrgDomains(data.orgDomains || [])).catch(() => {});
  }, [dispatch]);

  const domainList = orgDomains.map((d) => `@${d}`).join(', ');
  const isOrgEmail = (email) => orgDomains.includes(email.trim().toLowerCase().split('@')[1]);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setLocalError('');
    if (form.password.length < 6) return setLocalError('Mật khẩu tối thiểu 6 ký tự');
    if (form.password !== form.confirm) return setLocalError('Mật khẩu nhập lại không khớp');
    if (isOrgEmail(form.email)) {
      return setLocalError(`Email ${domainList} do nhà trường cấp sẵn, bạn chỉ cần đăng nhập. Chưa có tài khoản thì liên hệ quản trị viên.`);
    }
    const { confirm, ...payload } = form;
    const result = await dispatch(register(payload));
    if (register.fulfilled.match(result)) navigate(location.state?.from || '/courses', { replace: true });
  };

  return (
    <AuthLayout
      title="Tạo tài khoản khách"
      subtitle="Dành cho người học ngoài trường, dùng email cá nhân."
      footer={<>Đã có tài khoản? <Link to="/login" state={location.state} className="link">Đăng nhập</Link></>}
    >
      {domainList && (
        <div className="mb-4 flex gap-2.5 rounded-lg bg-chalk-soft px-3 py-2.5 text-sm text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <p>
            Sinh viên và giảng viên có email <span className="font-medium">{domainList}</span> đã được nhà trường cấp tài khoản, chỉ cần{' '}
            <Link to="/login" state={location.state} className="link">đăng nhập</Link>. Tài khoản khách vào lớp sẽ cần giảng viên duyệt.
          </p>
        </div>
      )}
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
        <button type="submit" className="btn-primary w-full py-2.5" disabled={loading}>
          {loading ? 'Đang xử lý...' : 'Đăng ký'}
        </button>
      </form>
    </AuthLayout>
  );
}
