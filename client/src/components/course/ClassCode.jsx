import { useState } from 'react';
import { Copy, RefreshCw } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { CopyInviteLink } from './AddMembersDialog';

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
    <div className="rounded-xl border border-dashed border-brand-200 bg-brand-50/50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-600">Mã lớp để sinh viên tham gia</span>
        {msg && <span className="text-xs font-medium text-brand-700" role="status">{msg}</span>}
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <code className="flex-1 font-mono text-2xl font-bold tracking-[0.18em] text-brand-800">{code}</code>
        <button type="button" className="icon-btn h-8 w-8 hover:bg-white" onClick={copy} title="Sao chép mã" aria-label="Sao chép mã">
          <Copy className="h-4 w-4" />
        </button>
        <button type="button" className="icon-btn h-8 w-8 hover:bg-white" onClick={reset} disabled={busy} title="Đổi mã" aria-label="Đổi mã">
          <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} />
        </button>
      </div>
      <CopyInviteLink code={code} className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-brand-700 hover:underline" />
    </div>
  );
}
