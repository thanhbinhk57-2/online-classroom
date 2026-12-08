import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { downloadFile, errorMessage } from '../../api/client';
import { formatDateTime, isPast, toLocalInput } from '../../utils/format';
import { Alert, Empty } from '../ui';

const emptyForm = { title: '', description: '', dueDate: '', maxScore: 10 };

// Form tạo / sửa bài tập (giảng viên)
function AssignmentForm({ initial, onSubmit, onCancel, submitLabel }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await onSubmit({ ...form, dueDate: new Date(form.dueDate).toISOString(), maxScore: Number(form.maxScore) });
      if (!onCancel) setForm(emptyForm);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Alert>{error}</Alert>
      <input name="title" className="input" placeholder="Tiêu đề" value={form.title} onChange={onChange} required />
      <textarea name="description" className="input" rows={3} placeholder="Đề bài / hướng dẫn" value={form.description} onChange={onChange} />
      <div className="flex flex-wrap gap-3">
        <div>
          <label className="label">Hạn nộp</label>
          <input name="dueDate" type="datetime-local" className="input" value={form.dueDate} onChange={onChange} required />
        </div>
        <div>
          <label className="label">Điểm tối đa</label>
          <input name="maxScore" type="number" min="1" step="0.5" className="input w-28" value={form.maxScore} onChange={onChange} required />
        </div>
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : submitLabel}</button>
        {onCancel && <button type="button" className="btn-outline" onClick={onCancel}>Hủy</button>}
      </div>
    </form>
  );
}

// Khu vực nộp bài của sinh viên
function SubmissionBox({ assignment, onSubmitted }) {
  const sub = assignment.mySubmission;
  const graded = sub && sub.score !== null && sub.score !== undefined;
  const [text, setText] = useState(sub?.text || '');
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!text.trim() && !file && !sub?.fileUrl) return setError('Vui lòng nhập nội dung hoặc chọn file');
    setSaving(true);
    const body = new FormData();
    body.append('text', text);
    if (file) body.append('file', file);
    try {
      await api.post(`/assignments/${assignment._id}/submissions`, body);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      await onSubmitted();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    try {
      await downloadFile(sub.fileUrl, sub.fileName);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const late = sub && new Date(sub.submittedAt) > new Date(assignment.dueDate);

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      {graded && (
        <div className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
          Điểm: <b>{sub.score}/{assignment.maxScore}</b>
          {sub.feedback ? ` · Nhận xét: ${sub.feedback}` : ''}
        </div>
      )}
      {sub && !graded && (
        <p className="mb-2 text-sm text-amber-600">
          Đã nộp lúc {formatDateTime(sub.submittedAt)}{late ? ' (nộp muộn)' : ''} · đang chờ chấm (có thể nộp lại)
        </p>
      )}
      {sub?.fileUrl && (
        <p className="mt-2 text-sm text-slate-600">
          File đã nộp:{' '}
          <button type="button" className="link" onClick={download}>{sub.fileName || 'Tải về'}</button>
        </p>
      )}
      {graded && sub.text && <p className="mt-2 whitespace-pre-line text-sm text-slate-600">{sub.text}</p>}
      {!graded && (
        <form onSubmit={submit} className="mt-2 space-y-2">
          <Alert>{error}</Alert>
          <textarea className="input" rows={3} placeholder="Nội dung bài làm" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input ref={fileRef} type="file" className="text-sm" onChange={(e) => setFile(e.target.files[0] || null)} />
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Đang nộp...' : sub ? 'Nộp lại' : 'Nộp bài'}
            </button>
          </div>
          {sub?.fileUrl && <p className="text-xs text-slate-400">Không chọn file mới thì giữ nguyên file đã nộp.</p>}
        </form>
      )}
    </div>
  );
}

export default function AssignmentsTab({ courseId, assignments, canManage, onChanged }) {
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  const create = async (body) => {
    await api.post(`/courses/${courseId}/assignments`, body);
    await onChanged();
  };

  const update = (id) => async (body) => {
    await api.put(`/assignments/${id}`, body);
    setEditingId(null);
    await onChanged();
  };

  const remove = async (a) => {
    if (!window.confirm(`Xóa bài tập "${a.title}" cùng toàn bộ bài nộp?`)) return;
    try {
      await api.delete(`/assignments/${a._id}`);
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      {canManage && (
        <div className="card mb-4 p-5">
          <h3 className="mb-3 font-semibold">Tạo bài tập</h3>
          <AssignmentForm initial={emptyForm} onSubmit={create} submitLabel="Tạo bài tập" />
        </div>
      )}
      <Alert onClose={() => setError('')}>{error}</Alert>
      {assignments.length === 0 ? (
        <Empty>Chưa có bài tập.</Empty>
      ) : (
        <ul className="space-y-3">
          {assignments.map((a) => (
            <li key={a._id} className="card p-5">
              {editingId === a._id ? (
                <AssignmentForm
                  initial={{ title: a.title, description: a.description, dueDate: toLocalInput(a.dueDate), maxScore: a.maxScore }}
                  onSubmit={update(a._id)}
                  onCancel={() => setEditingId(null)}
                  submitLabel="Lưu"
                />
              ) : (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{a.title}</h3>
                      <p className="text-xs text-slate-500">
                        Hạn nộp: {formatDateTime(a.dueDate)}
                        {isPast(a.dueDate) && <span className="ml-1 text-red-600">(đã quá hạn)</span>} · Điểm tối đa: {a.maxScore}
                        {canManage && ` · Đã nộp: ${a.submissionCount} (đã chấm ${a.gradedCount})`}
                      </p>
                    </div>
                    {canManage && (
                      <div className="flex gap-2">
                        <Link to={`/assignments/${a._id}/grade`} className="btn-primary">Xem bài nộp &amp; chấm</Link>
                        <button type="button" className="btn-outline" onClick={() => setEditingId(a._id)}>Sửa</button>
                        <button type="button" className="btn-danger" onClick={() => remove(a)}>Xóa</button>
                      </div>
                    )}
                  </div>
                  {a.description && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{a.description}</p>}
                  {!canManage && <SubmissionBox assignment={a} onSubmitted={onChanged} />}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
