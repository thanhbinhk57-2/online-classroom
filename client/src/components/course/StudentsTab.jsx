import { useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { formatDate } from '../../utils/format';
import { Alert, Empty, Loading } from '../ui';

export default function StudentsTab({ courseId }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/courses/${courseId}/students`)
      .then(({ data }) => setRows(data))
      .catch((err) => setError(errorMessage(err)));
  }, [courseId]);

  if (error) return <Alert>{error}</Alert>;
  if (!rows) return <Loading />;
  if (!rows.length) return <Empty>Chưa có sinh viên ghi danh.</Empty>;

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50 text-slate-600">
          <tr>
            <th className="px-4 py-3">Họ tên</th>
            <th className="px-4 py-3">Email</th>
            <th className="px-4 py-3">Ngày ghi danh</th>
            <th className="px-4 py-3">Tiến độ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r._id} className="border-t border-slate-100">
              <td className="px-4 py-3">
                {r.student.name}
                {!r.student.isActive && <span className="ml-2 text-xs text-red-600">(đã khóa)</span>}
              </td>
              <td className="px-4 py-3">{r.student.email}</td>
              <td className="px-4 py-3">{formatDate(r.enrolledAt)}</td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full bg-indigo-600" style={{ width: `${r.progress}%` }} />
                  </div>
                  <span>{r.progress}%</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
