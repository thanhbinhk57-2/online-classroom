import { useEffect, useState } from 'react';
import api, { downloadFile, errorMessage } from '../../api/client';
import { formatDate } from '../../utils/format';
import Avatar from '../Avatar';
import { FileSpreadsheet } from 'lucide-react';
import { Alert, Empty, Loading } from '../ui';

export default function StudentsTab({ courseId, courseTitle }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    api
      .get(`/courses/${courseId}/students`)
      .then(({ data }) => setRows(data))
      .catch((err) => setError(errorMessage(err)));
  }, [courseId]);

  // Bảng điểm Excel: mỗi sinh viên một dòng, mỗi bài tập một cột
  const exportGrades = async () => {
    setExporting(true);
    setError('');
    try {
      await downloadFile(`/api/courses/${courseId}/grades/export`, `Bang-diem-${courseTitle || 'lop-hoc'}.xlsx`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  if (!rows) return error ? <Alert>{error}</Alert> : <Loading />;

  return (
    <div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">{rows.length} sinh viên</p>
        <button type="button" className="btn-outline" onClick={exportGrades} disabled={exporting}>
          <FileSpreadsheet className="h-4 w-4" /> {exporting ? 'Đang xuất...' : 'Xuất bảng điểm Excel'}
        </button>
      </div>
      {!rows.length ? (
        <Empty>Chưa có sinh viên ghi danh. Gửi mã lớp cho sinh viên để tham gia nhanh.</Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3">Họ tên</th>
                <th className="hidden px-4 py-3 sm:table-cell">Email</th>
                <th className="hidden px-4 py-3 md:table-cell">Ngày ghi danh</th>
                <th className="px-4 py-3">Tiến độ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id} className="border-t border-slate-100">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <Avatar user={r.student} size="sm" presence />
                      <span className="min-w-0">
                        <span className="block">
                          {r.student.name}
                          {!r.student.isActive && <span className="ml-2 text-xs text-red-600">(đã khóa)</span>}
                        </span>
                        <span className="block truncate text-xs text-slate-400 sm:hidden">{r.student.email}</span>
                      </span>
                    </span>
                  </td>
                  <td className="hidden px-4 py-3 sm:table-cell">{r.student.email}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{formatDate(r.enrolledAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-16 overflow-hidden rounded-full bg-slate-200 sm:w-24">
                        <div className="h-full bg-brand-600" style={{ width: `${r.progress}%` }} />
                      </div>
                      <span>{r.progress}%</span>
                    </div>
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
