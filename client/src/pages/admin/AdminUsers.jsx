import { useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { ROLE_LABEL } from '../../utils/format';
import { Alert, Empty, Loading } from '../../components/ui';

export default function AdminUsers() {
  const [role, setRole] = useState('');
  const [users, setUsers] = useState(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);

  useEffect(() => {
    setUsers(null);
    api
      .get('/users', { params: role ? { role } : {} })
      .then(({ data }) => setUsers(data))
      .catch((err) => setError(errorMessage(err)));
  }, [role]);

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
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Quản lý người dùng</h1>
        <select className="input w-48" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="">Tất cả vai trò</option>
          <option value="student">Sinh viên</option>
          <option value="teacher">Giảng viên</option>
          <option value="admin">Admin</option>
        </select>
      </div>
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
                <th className="px-4 py-3">Họ tên</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Vai trò</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-t border-slate-100">
                  <td className="px-4 py-3">{u.name}</td>
                  <td className="px-4 py-3">{u.email}</td>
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
