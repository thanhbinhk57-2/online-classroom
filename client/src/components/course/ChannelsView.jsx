import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage } from '../../api/client';
import { useSocket, useSocketEvent } from '../../realtime/SocketProvider';
import { Alert, Loading } from '../ui';
import PostsTab from './PostsTab';

const sortChannels = (list) => [...list].sort((a, b) => (b.isGeneral - a.isGeneral) || a.name.localeCompare(b.name, 'vi'));

function ChannelForm({ initial, onCancel, onSubmit, isGeneral }) {
  const [name, setName] = useState(initial?.name || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit({ ...(isGeneral ? {} : { name }), description });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
      <Alert>{error}</Alert>
      {!isGeneral && (
        <input className="input" placeholder="Tên kênh, ví dụ: Hỏi đáp" value={name} maxLength={50}
          onChange={(e) => setName(e.target.value)} required autoFocus />
      )}
      <input className="input" placeholder="Mô tả (không bắt buộc)" value={description} maxLength={300}
        onChange={(e) => setDescription(e.target.value)} autoFocus={isGeneral} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={busy || (!isGeneral && !name.trim())}>{initial ? 'Lưu' : 'Tạo kênh'}</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

/* Bảng tin dạng kênh kiểu Teams: cột trái là danh sách kênh, bên phải là bài đăng của kênh đang chọn */
export default function ChannelsView({ courseId, canManage, activeId, onSelect }) {
  const { connected } = useSocket();
  const [channels, setChannels] = useState(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get(`/courses/${courseId}/channels`);
      setChannels(data);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [courseId]);

  useEffect(() => { load(); }, [load, connected]);

  const active = channels && (channels.find((c) => c._id === activeId) || channels.find((c) => c.isGeneral));

  // Link tới kênh không còn tồn tại thì quay về kênh Chung
  useEffect(() => {
    if (channels && active && activeId && active._id !== activeId) onSelect(active._id);
  }, [channels, active, activeId, onSelect]);

  useSocketEvent('channel:created', (c) => c.course === courseId
    && setChannels((prev) => prev && sortChannels([...prev.filter((x) => x._id !== c._id), c])));
  useSocketEvent('channel:updated', (c) => c.course === courseId
    && setChannels((prev) => prev && sortChannels(prev.map((x) => (x._id === c._id ? { ...x, ...c } : x)))));
  useSocketEvent('channel:deleted', ({ _id }) => setChannels((prev) => prev && prev.filter((x) => x._id !== _id)));
  // Đếm bài đăng hiển thị cạnh tên kênh
  useSocketEvent('post:created', (p) => setChannels((prev) => prev && prev.map((x) => (x._id === p.channel ? { ...x, postCount: (x.postCount || 0) + 1 } : x))));

  const create = async (body) => {
    const { data } = await api.post(`/courses/${courseId}/channels`, body);
    setChannels((prev) => sortChannels([...prev.filter((x) => x._id !== data._id), data]));
    setCreating(false);
    onSelect(data._id);
  };

  const update = async (body) => {
    const { data } = await api.put(`/channels/${active._id}`, body);
    setChannels((prev) => sortChannels(prev.map((x) => (x._id === data._id ? { ...x, ...data } : x))));
    setEditing(false);
  };

  const remove = async () => {
    if (!window.confirm(`Xóa kênh "${active.name}"? Toàn bộ bài đăng trong kênh sẽ bị xóa.`)) return;
    try {
      await api.delete(`/channels/${active._id}`);
      setChannels((prev) => prev.filter((x) => x._id !== active._id));
      onSelect(channels.find((c) => c.isGeneral)._id);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!channels) return error ? <Alert>{error}</Alert> : <Loading />;

  return (
    <div className="grid gap-4 md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="min-w-0">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-xs font-semibold uppercase text-slate-500">Kênh</p>
          {canManage && !creating && (
            <button type="button" className="text-xs link" onClick={() => setCreating(true)}>+ Kênh mới</button>
          )}
        </div>
        {creating && <div className="mb-2"><ChannelForm onCancel={() => setCreating(false)} onSubmit={create} /></div>}
        {/* Màn hình nhỏ: cuộn ngang; màn hình lớn: cột dọc */}
        <nav className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto pb-1 md:mx-0 md:flex-col md:overflow-visible">
          {channels.map((c) => (
            <button
              key={c._id}
              type="button"
              onClick={() => { setEditing(false); onSelect(c._id); }}
              className={`flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm md:w-full ${
                c._id === active._id ? 'bg-indigo-50 font-semibold text-indigo-700' : 'text-slate-700 hover:bg-slate-100'}`}
            >
              <span className="text-slate-400">#</span>
              <span className="min-w-0 flex-1 truncate">{c.name}</span>
              {c.postCount > 0 && <span className="text-[11px] font-normal text-slate-400">{c.postCount}</span>}
            </button>
          ))}
        </nav>
      </aside>

      <section className="min-w-0">
        <Alert onClose={() => setError('')}>{error}</Alert>
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold"><span className="text-slate-400">#</span> {active.name}</h2>
            {active.description && <p className="text-sm text-slate-500">{active.description}</p>}
          </div>
          {canManage && !editing && (
            <div className="flex gap-2">
              <button type="button" className="btn-outline" onClick={() => setEditing(true)}>Sửa kênh</button>
              {!active.isGeneral && <button type="button" className="btn-outline text-red-600" onClick={remove}>Xóa kênh</button>}
            </div>
          )}
        </div>
        {editing && (
          <div className="mb-3">
            <ChannelForm initial={active} isGeneral={active.isGeneral} onCancel={() => setEditing(false)} onSubmit={update} />
          </div>
        )}
        <PostsTab key={active._id} courseId={courseId} channel={active} canManage={canManage} />
      </section>
    </div>
  );
}
