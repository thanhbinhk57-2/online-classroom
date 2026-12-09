import { useCallback, useEffect, useState } from 'react';
import { Search, UsersRound } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import Avatar from '../Avatar';
import { Empty, ErrorState, SkeletonRows } from '../ui';

// Danh sách thành viên lớp (chỉ xem) cho sinh viên đã vào lớp: giảng viên và các bạn cùng lớp
export default function MembersList({ courseId }) {
  const [members, setMembers] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(() => {
    setError('');
    api.get(`/courses/${courseId}/members`)
      .then(({ data }) => setMembers(data))
      .catch((e) => setError(errorMessage(e)));
  }, [courseId]);
  useEffect(() => { load(); }, [load]);

  if (error) return <ErrorState message={`Không tải được danh sách thành viên: ${error}`} onRetry={load} />;
  if (!members) return <div className="card"><SkeletonRows rows={4} label="Đang tải thành viên" /></div>;

  const teachers = members.filter((m) => m.role !== 'student');
  const students = members.filter((m) => m.role === 'student');
  const key = q.trim().toLowerCase();
  const shown = key ? students.filter((m) => m.name.toLowerCase().includes(key)) : students;

  return (
    <div className="space-y-5">
      <section aria-label="Giảng viên">
        <h2 className="mb-2 px-1 text-sm font-semibold text-slate-500">Giảng viên</h2>
        <ul className="card divide-y divide-line">
          {teachers.map((m) => (
            <li key={m._id} className="flex items-center gap-3 px-4 py-3">
              <Avatar user={m} size="lg" presence />
              <span className="font-medium text-slate-900">{m.name}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Sinh viên">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
          <h2 className="text-sm font-semibold text-slate-500">Sinh viên ({students.length})</h2>
          {students.length > 8 && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input py-2 pl-9" type="search" placeholder="Tìm theo tên" aria-label="Tìm thành viên" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
          )}
        </div>
        {shown.length ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {shown.map((m) => (
              <li key={m._id} className="card flex items-center gap-3 px-4 py-3">
                <Avatar user={m} size="md" presence />
                <span className="truncate text-slate-800">{m.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty icon={UsersRound}>{key ? 'Không có ai trùng tên đã nhập.' : 'Lớp chưa có sinh viên nào.'}</Empty>
        )}
      </section>
    </div>
  );
}
