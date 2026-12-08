import { useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import api, { errorMessage } from '../api/client';
import Avatar from '../components/Avatar';
import { Alert } from '../components/ui';
import { userChanged } from '../store/authSlice';
import { ROLE_LABEL } from '../utils/format';
import { STATUSES } from '../utils/presence';
import {
  disablePush, enablePush, pushEnabled, pushPermission, pushSupported,
} from '../utils/browserNotify';

const AVATAR_MAX_MB = 2;

function Section({ title, desc, children }) {
  return (
    <section className="card p-5">
      <h2 className="font-semibold text-slate-800">{title}</h2>
      {desc && <p className="mb-4 mt-0.5 text-sm text-slate-500">{desc}</p>}
      {!desc && <div className="mb-4" />}
      {children}
    </section>
  );
}

function AvatarSection({ user, onSaved, onError }) {
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file) => {
    if (!file) return;
    if (file.size > AVATAR_MAX_MB * 1024 * 1024) {
      onError(`Ảnh tối đa ${AVATAR_MAX_MB}MB`);
      return;
    }
    setBusy(true);
    try {
      const body = new FormData();
      body.append('avatar', file);
      const { data } = await api.post('/auth/me/avatar', body);
      onSaved(data.user, 'Đã cập nhật ảnh đại diện');
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
      fileRef.current.value = '';
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      const { data } = await api.delete('/auth/me/avatar');
      onSaved(data.user, 'Đã xóa ảnh đại diện');
    } catch (e) {
      onError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:gap-5">
      <Avatar user={user} size="xl" presence />
      <div className="text-center sm:text-left">
        <p className="text-lg font-semibold">{user.name}</p>
        <p className="text-sm text-slate-500">{user.email} · {ROLE_LABEL[user.role]}</p>
        <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
          <label className={`btn-outline cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
            {busy ? 'Đang tải lên...' : 'Đổi ảnh'}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => upload(e.target.files[0])}
            />
          </label>
          {user.avatar && <button type="button" className="btn-outline" onClick={remove} disabled={busy}>Xóa ảnh</button>}
        </div>
        <p className="mt-1 text-xs text-slate-400">PNG, JPG, WEBP hoặc GIF, tối đa {AVATAR_MAX_MB}MB.</p>
      </div>
    </div>
  );
}

function StatusSection({ user, onSaved, onError }) {
  const [statusMessage, setStatusMessage] = useState(user.statusMessage || '');
  const [busy, setBusy] = useState(false);

  const setStatus = async (status) => {
    try {
      const { data } = await api.put('/auth/me/status', { status });
      onSaved(data.user);
    } catch (e) {
      onError(errorMessage(e));
    }
  };

  const saveMessage = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put('/auth/me', { statusMessage });
      onSaved(data.user, 'Đã lưu lời nhắn trạng thái');
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setStatus(s.key)}
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm transition ${user.status === s.key ? 'border-indigo-500 bg-indigo-50 font-medium' : 'border-slate-200 hover:bg-slate-50'}`}
          >
            <span className={`h-3 w-3 shrink-0 rounded-full ${s.dot}`} />
            {s.label}
          </button>
        ))}
      </div>
      {user.status === 'dnd' && (
        <p className="mt-2 text-xs text-slate-500">Khi Không làm phiền, bạn sẽ không nhận toast, thông báo đẩy và chuông cuộc gọi. Thông báo vẫn được lưu ở chuông 🔔.</p>
      )}
      <form onSubmit={saveMessage} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          className="input"
          maxLength={100}
          placeholder="Lời nhắn trạng thái, ví dụ: Đang chấm bài, trả lời sau 17h"
          value={statusMessage}
          onChange={(e) => setStatusMessage(e.target.value)}
        />
        <div className="flex shrink-0 gap-2">
          <button type="submit" className="btn-primary" disabled={busy || statusMessage === (user.statusMessage || '')}>Lưu</button>
          {user.statusMessage && (
            <button type="button" className="btn-outline" disabled={busy} onClick={() => setStatusMessage('')}>Xóa</button>
          )}
        </div>
      </form>
    </>
  );
}

function NameSection({ user, onSaved, onError }) {
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.put('/auth/me', { name });
      onSaved(data.user, 'Đã lưu họ tên');
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
      <button type="submit" className="btn-primary shrink-0" disabled={busy || !name.trim() || name.trim() === user.name}>Lưu</button>
    </form>
  );
}

function PasswordSection({ onSaved, onError }) {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const mismatch = form.confirm && form.newPassword !== form.confirm;

  const submit = async (e) => {
    e.preventDefault();
    if (mismatch) return;
    setBusy(true);
    try {
      const { data } = await api.put('/auth/me/password', {
        currentPassword: form.currentPassword, newPassword: form.newPassword,
      });
      onSaved({ ...data.user, token: data.token }, 'Đã đổi mật khẩu');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <div>
        <label className="label" htmlFor="pw-cur">Mật khẩu hiện tại</label>
        <input id="pw-cur" type="password" className="input" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} required />
      </div>
      <div>
        <label className="label" htmlFor="pw-new">Mật khẩu mới</label>
        <input id="pw-new" type="password" className="input" autoComplete="new-password" minLength={6} value={form.newPassword} onChange={set('newPassword')} required />
      </div>
      <div>
        <label className="label" htmlFor="pw-confirm">Nhập lại mật khẩu mới</label>
        <input id="pw-confirm" type="password" className="input" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} required />
        {mismatch && <p className="mt-1 text-xs text-red-600">Mật khẩu nhập lại không khớp</p>}
      </div>
      <div className="sm:col-span-3">
        <button type="submit" className="btn-primary" disabled={busy || mismatch}>{busy ? 'Đang lưu...' : 'Đổi mật khẩu'}</button>
      </div>
    </form>
  );
}

function NotifySection() {
  const [, rerender] = useState(0);
  const permission = pushPermission();
  const on = pushEnabled();

  const toggle = async () => {
    if (on) disablePush();
    else await enablePush();
    rerender((n) => n + 1);
  };

  if (!pushSupported()) return <p className="text-sm text-slate-500">Trình duyệt này không hỗ trợ thông báo đẩy.</p>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-slate-600">
        {permission === 'denied'
          ? 'Bạn đã chặn thông báo cho trang này. Hãy cho phép lại trong cài đặt trang của trình duyệt (biểu tượng ổ khóa cạnh địa chỉ).'
          : on
            ? 'Đang bật: bạn nhận thông báo tin nhắn, bài đăng, @nhắc tên và cuộc gọi ngay cả khi đang ở tab khác.'
            : 'Đang tắt: chỉ thấy thông báo khi đang mở trang.'}
      </p>
      {permission !== 'denied' && (
        <button type="button" className={on ? 'btn-outline' : 'btn-primary'} onClick={toggle}>{on ? 'Tắt' : 'Bật thông báo'}</button>
      )}
    </div>
  );
}

export default function Profile() {
  const user = useSelector((s) => s.auth.user);
  const dispatch = useDispatch();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const onSaved = (u, msg) => {
    dispatch(userChanged(u));
    setError('');
    if (msg) setSuccess(msg);
  };
  const onError = (msg) => {
    setSuccess('');
    setError(msg);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="page-title">Hồ sơ cá nhân</h1>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <Alert type="success" onClose={() => setSuccess('')}>{success}</Alert>

      <section className="card p-5"><AvatarSection user={user} onSaved={onSaved} onError={onError} /></section>
      <Section title="Trạng thái" desc="Mọi người thấy chấm màu trạng thái trên ảnh đại diện của bạn khi bạn đang online.">
        <StatusSection user={user} onSaved={onSaved} onError={onError} />
      </Section>
      <Section title="Họ tên"><NameSection user={user} onSaved={onSaved} onError={onError} /></Section>
      <Section title="Đổi mật khẩu" desc="Mật khẩu mới tối thiểu 6 ký tự."><PasswordSection onSaved={onSaved} onError={onError} /></Section>
      <Section title="Thông báo trên trình duyệt"><NotifySection /></Section>
    </div>
  );
}
