import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { formatDateTime } from '../utils/format';
import { Alert, Empty, Loading } from '../components/ui';

export default function MyGrades() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/submissions/mine')
      .then(({ data }) => setRows(data))
      .catch((err) => setError(errorMessage(err)));
  }, []);

  return (
    <div>
      <h1 className="page-title mb-4">Điểm số của tôi</h1>
      <Alert>{error}</Alert>
      {!rows && !error && <Loading />}
      {rows && rows.length === 0 && <Empty>Bạn chưa nộp bài tập nào.</Empty>}
      {rows && rows.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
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
                <tr key={s._id} className="border-t border-slate-100">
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
