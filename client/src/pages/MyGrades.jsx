import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { formatDateTime } from '../utils/format';
import { BookOpenCheck } from 'lucide-react';
import {
  Empty, ErrorState, PageHeader, SkeletonRows,
} from '../components/ui';

export default function MyGrades() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    setError('');
    api
      .get('/submissions/mine')
      .then(({ data }) => setRows(data))
      .catch((err) => setError(errorMessage(err)));
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <PageHeader title="Điểm số" subtitle="Bài bạn đã nộp, điểm và nhận xét của giảng viên.">
        <Link to="/assignments" className="btn-outline">Xem bài tập cần làm</Link>
      </PageHeader>
      {error && <ErrorState message={`Không tải được bảng điểm: ${error}`} onRetry={load} />}
      {!rows && !error && <div className="card"><SkeletonRows rows={3} label="Đang tải bảng điểm" /></div>}
      {rows && rows.length === 0 && <Empty icon={BookOpenCheck} title="Chưa có điểm nào">Nộp bài trong mục Bài tập, điểm sẽ hiện ở đây khi giảng viên chấm.</Empty>}
      {rows && rows.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-sm text-slate-600">
              <tr>
                <th className="px-4 py-3">Khóa học</th>
                <th className="px-4 py-3">Bài tập</th>
                <th className="px-4 py-3">Nộp lúc</th>
                <th className="px-4 py-3">Điểm</th>
                <th className="px-4 py-3">Nhận xét</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s._id} className="border-t border-line">
                  <td className="px-4 py-3">
                    {s.assignment.course ? (
                      <Link to={`/courses/${s.assignment.course._id}`} className="link">{s.assignment.course.title}</Link>
                    ) : '—'}
                  </td>
                  <td className="px-4 py-3">{s.assignment.title}</td>
                  <td className="px-4 py-3">{formatDateTime(s.submittedAt)}</td>
                  <td className="px-4 py-3 font-semibold">
                    {s.score !== null ? `${s.score}/${s.assignment.maxScore}` : <span className="text-slate-500">Chưa chấm</span>}
                  </td>
                  <td className="px-4 py-3">{s.feedback || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
