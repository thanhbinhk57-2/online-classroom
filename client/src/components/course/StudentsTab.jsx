import { useCallback, useEffect, useState } from 'react';
import { FileSpreadsheet, UserMinus, UserPlus, UsersRound } from 'lucide-react';
import api, { downloadFile, errorMessage } from '../../api/client';
import { formatDate } from '../../utils/format';
import Avatar from '../Avatar';
import { Alert, Empty, Loading } from '../ui';
import AddMembersDialog, { CopyInviteLink } from './AddMembersDialog';

export default function StudentsTab({
  courseId, courseTitle, code, autoInvite = false, onCountChange,
}) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [adding, setAdding] = useState(autoInvite);
  const [confirmId, setConfirmId] = useState(null);
  const [removingId, setRemovingId] = useState(null);

  const load = useCallback(() => api
    .get(`/courses/${courseId}/students`)
    .then(({ data }) => {
      setRows(data);
      onCountChange?.(data.length);
    })
    .catch((err) => setError(errorMessage(err))), [courseId, onCountChange]);

  useEffect(() => { load(); }, [load]);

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

  const remove = async (student) => {
    setRemovingId(student._id);
    setError('');
    try {
      await api.delete(`/courses/${courseId}/members/${student._id}`);
      setConfirmId(null);
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setRemovingId(null);
    }
  };

  if (!rows) return error ? <Alert>{error}</Alert> : <Loading />;

  return (
    <div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">{rows.length} sinh viên</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline" onClick={exportGrades} disabled={exporting || !rows.length}>
            <FileSpreadsheet className="h-4 w-4" /> {exporting ? 'Đang xuất...' : 'Xuất bảng điểm Excel'}
          </button>
          <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
            <UserPlus className="h-4 w-4" /> Thêm sinh viên
          </button>
        </div>
      </div>
      {!rows.length ? (
        <Empty
          icon={UsersRound}
          action={(
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" className="btn-primary" onClick={() => setAdding(true)}>
                <UserPlus className="h-4 w-4" /> Thêm sinh viên
              </button>
              {code && <CopyInviteLink code={code} />}
            </div>
          )}
        >
          Lớp chưa có sinh viên. Thêm sinh viên bằng tên hoặc email, hoặc gửi link mời để các bạn tự tham gia.
        </Empty>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Họ tên</th>
                <th className="hidden px-4 py-3 font-medium sm:table-cell">Email</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">Ngày tham gia</th>
                <th className="px-4 py-3 font-medium">Tiến độ</th>
                <th className="w-12 px-2 py-3"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r._id} className="group border-t border-slate-100">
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
                  <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{r.student.email}</td>
                  <td className="hidden px-4 py-3 text-slate-600 md:table-cell">{formatDate(r.enrolledAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 sm:w-24">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${r.progress}%` }} />
                      </div>
                      <span className="text-slate-600">{r.progress}%</span>
                    </div>
                  </td>
                  <td className="px-2 py-3 text-right">
                    {confirmId === r.student._id ? (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap">
                        <button type="button" className="btn px-2.5 py-1 text-red-600 hover:bg-red-50" onClick={() => remove(r.student)} disabled={removingId === r.student._id}>
                          {removingId === r.student._id ? 'Đang xóa...' : 'Xóa khỏi lớp'}
                        </button>
                        <button type="button" className="btn-ghost px-2.5 py-1" onClick={() => setConfirmId(null)}>Hủy</button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="icon-btn h-8 w-8 hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:focus:opacity-100 sm:group-hover:opacity-100"
                        onClick={() => setConfirmId(r.student._id)}
                        title={`Xóa ${r.student.name} khỏi lớp`}
                        aria-label={`Xóa ${r.student.name} khỏi lớp`}
                      >
                        <UserMinus className="h-4 w-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <AddMembersDialog
          courseId={courseId}
          courseTitle={courseTitle}
          code={code}
          onClose={() => setAdding(false)}
          onAdded={load}
        />
      )}
    </div>
  );
}
