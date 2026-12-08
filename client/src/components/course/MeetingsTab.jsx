import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../../api/client';
import { useSocketEvent } from '../../realtime/SocketProvider';
import { formatDateTime, toLocalInput } from '../../utils/format';
import { meetingStatus, STATUS_LABEL } from '../../utils/meeting';
import { Video } from 'lucide-react';
import { Alert, Empty, Loading } from '../ui';

const defaultStart = () => {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  return toLocalInput(d);
};

function CreateMeetingForm({ courseId, onError }) {
  const [form, setForm] = useState({ title: '', description: '', startAt: defaultStart(), durationMin: 60 });
  const [busy, setBusy] = useState(false);
  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post(`/courses/${courseId}/meetings`, { ...form, startAt: new Date(form.startAt).toISOString() });
      setForm({ title: '', description: '', startAt: defaultStart(), durationMin: 60 });
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card mb-4 space-y-3 p-4">
      <h3 className="font-semibold">Lên lịch buổi họp</h3>
      <input name="title" className="input" placeholder="Tiêu đề, ví dụ: Buổi 5 - Ôn tập giữa kỳ" value={form.title} onChange={onChange} required />
      <textarea name="description" className="input" rows={2} placeholder="Nội dung / ghi chú (không bắt buộc)" value={form.description} onChange={onChange} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="m-start">Bắt đầu</label>
          <input id="m-start" name="startAt" type="datetime-local" className="input" value={form.startAt} onChange={onChange} required />
        </div>
        <div>
          <label className="label" htmlFor="m-dur">Thời lượng (phút)</label>
          <input id="m-dur" name="durationMin" type="number" min="5" max="480" className="input w-32" value={form.durationMin} onChange={onChange} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>{busy ? 'Đang tạo...' : 'Tạo buổi họp'}</button>
      </div>
    </form>
  );
}

export default function MeetingsTab({ courseId, canManage }) {
  const navigate = useNavigate();
  const [meetings, setMeetings] = useState(null);
  const [error, setError] = useState('');
  const [, setTick] = useState(0);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/courses/${courseId}/meetings`);
      setMeetings(data);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [courseId]);

  useEffect(() => { load(); }, [load]);
  // Cập nhật trạng thái (sắp diễn ra -> đang diễn ra -> kết thúc) mỗi 30 giây
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);

  useSocketEvent('meeting:created', (m) => m.course === courseId && setMeetings((prev) => prev && [m, ...prev.filter((x) => x._id !== m._id)]));
  useSocketEvent('meeting:deleted', ({ _id }) => setMeetings((prev) => prev && prev.filter((x) => x._id !== _id)));

  const remove = async (m) => {
    if (!window.confirm(`Xóa buổi họp "${m.title}"?`)) return;
    try {
      await api.delete(`/meetings/${m._id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!meetings) return error ? <Alert>{error}</Alert> : <Loading />;

  const withStatus = meetings.map((m) => ({ ...m, status: meetingStatus(m) }));
  const order = { live: 0, upcoming: 1, ended: 2 };
  const sorted = withStatus.sort((a, b) => order[a.status] - order[b.status]
    || (a.status === 'ended' ? new Date(b.startAt) - new Date(a.startAt) : new Date(a.startAt) - new Date(b.startAt)));

  return (
    <div>
      <Alert onClose={() => setError('')}>{error}</Alert>
      {canManage && <CreateMeetingForm courseId={courseId} onError={setError} />}
      {!sorted.length && <Empty icon={Video}>Chưa có buổi họp nào.</Empty>}
      <div className="space-y-3">
        {sorted.map((m) => {
          const st = STATUS_LABEL[m.status];
          const canJoin = m.status === 'live' || (canManage && m.status !== 'ended');
          return (
            <div key={m._id} className={`card flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${m.status === 'ended' ? 'opacity-70' : ''}`}>
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Video className="h-5 w-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {m.title}
                  <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.text}</span>
                </p>
                <p className="text-xs text-slate-500">
                  {formatDateTime(m.startAt)} · {m.durationMin} phút{m.createdBy?.name ? ` · ${m.createdBy.name}` : ''}
                </p>
                {m.description && <p className="mt-1 whitespace-pre-line text-sm text-slate-600">{m.description}</p>}
              </div>
              <div className="flex shrink-0 gap-2">
                {canJoin && (
                  <button type="button" className="btn-primary" onClick={() => navigate(`/meetings/${m._id}`)}>
                    {m.status === 'live' ? 'Tham gia' : 'Vào phòng trước'}
                  </button>
                )}
                {canManage && <button type="button" className="btn-outline" onClick={() => remove(m)}>Xóa</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
