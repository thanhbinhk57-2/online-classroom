import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { downloadFile, errorMessage } from '../api/client';
import { formatDateTime } from '../utils/format';
import { Alert, Empty, Loading } from '../components/ui';

function SubmissionCard({ submission, assignment, onSaved }) {
  const [score, setScore] = useState(submission.score ?? '');
  const [feedback, setFeedback] = useState(submission.feedback || '');
  const [status, setStatus] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const late = new Date(submission.submittedAt) > new Date(assignment.dueDate);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus({ type: '', text: '' });
    try {
      const { data } = await api.put(`/submissions/${submission._id}/grade`, { score, feedback });
      onSaved(data);
      setStatus({ type: 'success', text: 'Đã lưu điểm' });
    } catch (err) {
      setStatus({ type: 'error', text: errorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const download = async () => {
    try {
      await downloadFile(submission.fileUrl, submission.fileName);
    } catch (err) {
      setStatus({ type: 'error', text: errorMessage(err) });
    }
  };

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{submission.student?.name || '(Tài khoản đã xóa)'}</p>
          <p className="text-xs text-slate-500">
            {submission.student?.email} · nộp lúc {formatDateTime(submission.submittedAt)}
            {late && <span className="ml-1 text-red-600">(nộp muộn)</span>}
            {submission.gradedAt && ` · chấm lúc ${formatDateTime(submission.gradedAt)}`}
          </p>
        </div>
        {submission.fileUrl && (
          <button type="button" className="link text-sm" onClick={download}>
            Tải file đính kèm{submission.fileName ? ` (${submission.fileName})` : ''}
          </button>
        )}
      </div>
      {submission.text && (
        <p className="mt-3 whitespace-pre-line rounded-md bg-slate-50 p-3 text-sm text-slate-700">{submission.text}</p>
      )}
      <form onSubmit={save} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div>
          <label className="label">Điểm (/{assignment.maxScore})</label>
          <input
            type="number"
            min="0"
            max={assignment.maxScore}
            step="0.25"
            className="input w-28"
            value={score}
            onChange={(e) => setScore(e.target.value)}
            required
          />
        </div>
        <div className="flex-1">
          <label className="label">Nhận xét</label>
          <input className="input" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        </div>
        <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang lưu...' : 'Lưu điểm'}</button>
      </form>
      {status.text && (
        <p className={`mt-2 text-sm ${status.type === 'error' ? 'text-red-600' : 'text-green-600'}`}>{status.text}</p>
      )}
    </li>
  );
}

export default function GradeSubmissions() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/assignments/${id}/submissions`)
      .then(({ data: res }) => setData(res))
      .catch((err) => setError(errorMessage(err)));
  }, [id]);

  if (error) return <Alert>{error}</Alert>;
  if (!data) return <Loading />;

  const { assignment, submissions } = data;
  const graded = submissions.filter((s) => s.score !== null).length;

  const onSaved = (updated) =>
    setData((d) => ({ ...d, submissions: d.submissions.map((s) => (s._id === updated._id ? updated : s)) }));

  return (
    <div>
      <Link to={`/courses/${assignment.course._id}`} className="link text-sm">← Quay lại khóa học</Link>
      <h1 className="page-title mt-2">Chấm bài: {assignment.title}</h1>
      <p className="mb-4 text-sm text-slate-500">
        {assignment.course.title} · Hạn nộp {formatDateTime(assignment.dueDate)} · {submissions.length} bài nộp, đã chấm {graded}
      </p>
      {submissions.length === 0 ? (
        <Empty>Chưa có sinh viên nộp bài.</Empty>
      ) : (
        <ul className="space-y-4">
          {submissions.map((s) => (
            <SubmissionCard key={s._id} submission={s} assignment={assignment} onSaved={onSaved} />
          ))}
        </ul>
      )}
    </div>
  );
}
