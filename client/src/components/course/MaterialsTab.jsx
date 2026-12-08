import { useRef, useState } from 'react';
import api, { downloadFile, errorMessage } from '../../api/client';
import { formatSize } from '../../utils/format';
import { BookOpen, CirclePlay, FileText } from 'lucide-react';
import { Alert, Empty } from '../ui';

const ICON = { pdf: FileText, video: CirclePlay, text: BookOpen };
const MaterialIcon = ({ type }) => {
  const Icon = ICON[type] || FileText;
  return <Icon className="h-4 w-4 shrink-0 text-brand-600" />;
};

function AddMaterialForm({ courseId, onAdded }) {
  const [form, setForm] = useState({ title: '', type: 'pdf', url: '', content: '' });
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    const body = new FormData();
    body.append('title', form.title);
    body.append('type', form.type);
    if (form.type === 'pdf' && file) body.append('file', file);
    if (form.type === 'video') body.append('url', form.url);
    if (form.type === 'text') body.append('content', form.content);
    try {
      await api.post(`/courses/${courseId}/materials`, body);
      setForm({ title: '', type: form.type, url: '', content: '' });
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      await onAdded();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card mb-4 space-y-3 p-5">
      <h3 className="font-semibold">Đăng tài liệu</h3>
      <Alert>{error}</Alert>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input name="title" className="input" placeholder="Tiêu đề tài liệu" value={form.title} onChange={onChange} required />
        <select name="type" className="input sm:max-w-[200px]" value={form.type} onChange={onChange}>
          <option value="pdf">Tệp (PDF, Office, ZIP...)</option>
          <option value="video">Link video</option>
          <option value="text">Bài đọc văn bản</option>
        </select>
      </div>
      {form.type === 'pdf' && (
        <input ref={fileRef} type="file" className="block text-sm" onChange={(e) => setFile(e.target.files[0] || null)} required />
      )}
      {form.type === 'video' && (
        <input name="url" type="url" className="input" placeholder="https://www.youtube.com/watch?v=..." value={form.url} onChange={onChange} required />
      )}
      {form.type === 'text' && (
        <textarea name="content" className="input" rows={5} placeholder="Nội dung bài đọc" value={form.content} onChange={onChange} required />
      )}
      <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Đang đăng...' : 'Đăng tài liệu'}</button>
    </form>
  );
}

export default function MaterialsTab({ course, canManage, enrolled, completed, onChanged, onProgress }) {
  const [expanded, setExpanded] = useState({});
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const done = new Set((completed || []).map(String));

  const toggleComplete = async (mid) => {
    setPending(mid);
    setError('');
    try {
      const { data } = await api.post(`/courses/${course._id}/materials/${mid}/complete`);
      onProgress(data);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(null);
    }
  };

  const remove = async (m) => {
    if (!window.confirm(`Xóa tài liệu "${m.title}"?`)) return;
    try {
      await api.delete(`/courses/${course._id}/materials/${m._id}`);
      await onChanged();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const download = async (m) => {
    setError('');
    try {
      await downloadFile(m.url, m.fileName);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div>
      {canManage && <AddMaterialForm courseId={course._id} onAdded={onChanged} />}
      <Alert onClose={() => setError('')}>{error}</Alert>
      {course.materials.length === 0 ? (
        <Empty>Chưa có tài liệu.</Empty>
      ) : (
        <ul className="space-y-3">
          {course.materials.map((m) => (
            <li key={m._id} className="card p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  {enrolled && (
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-brand-600"
                      title="Đánh dấu đã học"
                      checked={done.has(String(m._id))}
                      disabled={pending === m._id}
                      onChange={() => toggleComplete(m._id)}
                    />
                  )}
                  <MaterialIcon type={m.type} />
                  <span className="truncate font-medium">{m.title}</span>
                  {m.type === 'pdf' && m.fileSize ? <span className="text-xs text-slate-400">{formatSize(m.fileSize)}</span> : null}
                </div>
                <div className="flex items-center gap-3 text-sm">
                  {m.type === 'pdf' && (
                    <button type="button" className="link" onClick={() => download(m)}>Tải xuống</button>
                  )}
                  {m.type === 'video' && (
                    <a href={m.url} target="_blank" rel="noreferrer" className="link">Xem video</a>
                  )}
                  {m.type === 'text' && (
                    <button type="button" className="link" onClick={() => setExpanded({ ...expanded, [m._id]: !expanded[m._id] })}>
                      {expanded[m._id] ? 'Thu gọn' : 'Đọc'}
                    </button>
                  )}
                  {canManage && (
                    <button type="button" className="text-red-600 hover:underline" onClick={() => remove(m)}>Xóa</button>
                  )}
                </div>
              </div>
              {m.type === 'text' && expanded[m._id] && (
                <div className="mt-3 whitespace-pre-line rounded-md bg-slate-50 p-3 text-sm text-slate-700">{m.content}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
