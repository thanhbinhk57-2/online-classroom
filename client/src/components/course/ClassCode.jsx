import { useState } from 'react';
import api, { errorMessage } from '../../api/client';

// Mã lớp (chỉ giảng viên / admin thấy): sao chép để gửi sinh viên, hoặc đổi mã khi bị lộ
export default function ClassCode({ courseId, code, onChange }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const flash = (text) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 2500);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      flash('Đã sao chép');
    } catch {
      flash('Không sao chép được, hãy chép thủ công');
    }
  };

  const reset = async () => {
    if (!window.confirm('Tạo mã lớp mới? Mã cũ sẽ không dùng được nữa (sinh viên đã tham gia vẫn ở trong lớp).')) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/courses/${courseId}/code`);
      onChange(data.code);
      flash('Đã tạo mã mới');
    } catch (e) {
      flash(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 inline-flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-indigo-200 bg-indigo-50/60 px-3 py-2">
      <span className="text-sm text-slate-600">Mã lớp:</span>
      <code className="rounded bg-white px-2 py-0.5 font-mono text-lg font-bold tracking-[0.2em] text-indigo-700 ring-1 ring-indigo-100">{code}</code>
      <button type="button" className="text-xs link" onClick={copy}>Sao chép</button>
      <button type="button" className="text-xs text-slate-500 hover:text-slate-800" onClick={reset} disabled={busy}>Đổi mã</button>
      {msg && <span className="text-xs text-green-700">{msg}</span>}
    </div>
  );
}
