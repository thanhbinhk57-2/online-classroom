import { useEffect, useState } from 'react';
import {
  Check, Copy, Dices, FileSpreadsheet, UserPlus,
} from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { ROLE_LABEL } from '../../utils/format';
import { Alert, Empty, Loading, PageHeader } from '../../components/ui';
import ImportUsers from '../../components/admin/ImportUsers';

// Mật khẩu tạm 10 ký tự, bỏ các ký tự dễ nhầm (0/O, 1/l/I)
const CHARS = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomPassword = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => CHARS[b % CHARS.length]).join('');

const EMPTY = { name: '', email: '', role: 'student', password: '' };

// Quản trị viên cấp tài khoản cho sinh viên / giảng viên (email của trường hoặc email khách)
function CreateUserForm({ orgDomains, onCreated, onCancel }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, password: randomPassword() }));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const domain = form.email.trim().toLowerCase().split('@')[1] || '';
  const isOrg = orgDomains.includes(domain);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/users', form);
      setCreated({ ...data, password: form.password });
      setForm({ ...EMPTY, role: form.role, password: randomPassword() });
      setCopied(false);
      onCreated(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const copyCredentials = async () => {
    const text = `Tài khoản lớp học trực tuyến\nĐăng nhập: ${window.location.origin}/login\nEmail: ${created.email}\nMật khẩu: ${created.password}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('Trình duyệt không cho sao chép. Hãy chép tay email và mật khẩu.');
    }
  };

  return (
    <form onSubmit={submit} className="card mb-5 space-y-4 p-5">
      <div>
        <h2 className="font-semibold">Cấp tài khoản</h2>
        <p className="text-sm text-slate-500">
          {orgDomains.length
            ? <>Email {orgDomains.map((d) => `@${d}`).join(', ')} là người của trường, vào lớp ngay bằng mã hoặc link mời. Email khác là khách, vào lớp cần giảng viên duyệt.</>
            : 'Người dùng đăng nhập bằng email và mật khẩu bạn đặt ở đây.'}
        </p>
      </div>
      {created && (
        <div className="flex flex-col gap-3 rounded-lg border border-green-200/70 bg-green-50 p-3 text-sm text-green-800 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Đã cấp tài khoản {ROLE_LABEL[created.role].toLowerCase()} cho <span className="font-medium">{created.name}</span>:{' '}
            <span className="font-mono">{created.email}</span> / <span className="font-mono">{created.password}</span>
          </p>
          <button type="button" className="btn-outline shrink-0 bg-white" onClick={copyCredentials}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? 'Đã sao chép' : 'Sao chép để gửi'}
          </button>
        </div>
      )}
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="u-name">Họ tên</label>
          <input id="u-name" name="name" className="input" value={form.name} onChange={onChange} required autoFocus />
        </div>
        <div>
          <label className="label" htmlFor="u-email">Email</label>
          <input id="u-email" name="email" type="email" className="input" value={form.email} onChange={onChange} required />
          {domain && orgDomains.length > 0 && (
            <p className={`mt-1 text-xs ${isOrg ? 'text-brand-700' : 'text-amber-700'}`}>
              {isOrg ? 'Email của trường: vào lớp không cần duyệt.' : 'Email ngoài trường: tài khoản khách.'}
            </p>
          )}
        </div>
        <div>
          <label className="label" htmlFor="u-role">Vai trò</label>
          <select id="u-role" name="role" className="input" value={form.role} onChange={onChange}>
            <option value="student">Sinh viên</option>
            <option value="teacher">Giảng viên</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="u-password">Mật khẩu ban đầu</label>
          <div className="flex gap-2">
            <input id="u-password" name="password" className="input font-mono" value={form.password} onChange={onChange} minLength={6} required />
            <button type="button" className="icon-btn h-10 w-10 shrink-0 border border-slate-200" onClick={() => setForm({ ...form, password: randomPassword() })} title="Tạo mật khẩu khác" aria-label="Tạo mật khẩu khác">
              <Dices className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang tạo...' : 'Tạo tài khoản'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Đóng</button>
      </div>
    </form>
  );
}

export default function AdminUsers() {
  const [role, setRole] = useState('');
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const [panel, setPanel] = useState(null); // 'create' | 'import' | null
  const [orgDomains, setOrgDomains] = useState([]);

  useEffect(() => {
    api.get('/auth/config').then(({ data }) => setOrgDomains(data.orgDomains || [])).catch(() => {});
  }, []);

  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    setUsers(null);
    api
      .get('/users', { params: role ? { role } : {} })
      .then(({ data }) => setUsers(data))
      .catch((err) => setError(errorMessage(err)));
  }, [role, reloadKey]);

  const onCreated = (u) => {
    if (!role || role === u.role) setUsers((list) => (list ? [u, ...list] : list));
  };

  const toggle = async (u) => {
    const action = u.isActive ? 'Khóa' : 'Mở khóa';
    if (!window.confirm(`${action} tài khoản ${u.email}?`)) return;
    setPending(u._id);
    setError('');
    try {
      const { data } = await api.patch(`/users/${u._id}/status`, { isActive: !u.isActive });
      setUsers((list) => list.map((x) => (x._id === data._id ? data : x)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  };

  return (
    <div>
      <PageHeader title="Quản lý người dùng" subtitle="Cấp tài khoản cho sinh viên, giảng viên và khóa tài khoản khi cần.">
        <select className="input w-44" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Lọc theo vai trò">
          <option value="">Tất cả vai trò</option>
          <option value="student">Sinh viên</option>
          <option value="teacher">Giảng viên</option>
          <option value="admin">Admin</option>
        </select>
        {panel !== 'import' && (
          <button type="button" className="btn-outline" onClick={() => setPanel('import')}>
            <FileSpreadsheet className="h-4 w-4" /> Nhập từ Excel
          </button>
        )}
        {panel !== 'create' && (
          <button type="button" className="btn-primary" onClick={() => setPanel('create')}>
            <UserPlus className="h-4 w-4" /> Cấp tài khoản
          </button>
        )}
      </PageHeader>
      {panel === 'create' && <CreateUserForm orgDomains={orgDomains} onCreated={onCreated} onCancel={() => setPanel(null)} />}
      {panel === 'import' && (
        <ImportUsers
          onImported={(created) => { if (created.length) setReloadKey((k) => k + 1); }}
          onCancel={() => setPanel(null)}
        />
      )}
      <Alert onClose={() => setError('')}>{error}</Alert>
      {!users ? (
        <Loading />
      ) : users.length === 0 ? (
        <Empty>Không có người dùng.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Họ tên</th>
                <th className="px-4 py-3 font-medium">Email</th>
                <th className="px-4 py-3 font-medium">Vai trò</th>
                <th className="px-4 py-3 font-medium">Trạng thái</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-t border-slate-100">
                  <td className="px-4 py-3">{u.name}</td>
                  <td className="px-4 py-3">
                    {u.email}
                    {u.isGuest && <span className="badge ml-2 bg-amber-50 text-amber-700">Khách</span>}
                  </td>
                  <td className="px-4 py-3">{u.role === 'admin' ? 'Admin' : ROLE_LABEL[u.role]}</td>
                  <td className={`px-4 py-3 ${u.isActive ? 'text-green-600' : 'text-red-600'}`}>
                    {u.isActive ? 'Hoạt động' : 'Đã khóa'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        className={u.isActive ? 'btn-danger' : 'btn-primary'}
                        disabled={pending === u._id}
                        onClick={() => toggle(u)}
                      >
                        {u.isActive ? 'Khóa' : 'Mở khóa'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
