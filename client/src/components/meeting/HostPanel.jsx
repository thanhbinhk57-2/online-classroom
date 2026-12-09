import { useState } from 'react';
import {
  Mic, MicOff, MonitorUp, MonitorX, ShieldCheck,
} from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import Avatar from '../Avatar';
import { toast } from '../Toaster';

// Công tắc bật / tắt có nhãn, dùng được bằng bàn phím
function Switch({
  checked, onChange, disabled, icon: Icon, title, hint,
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="flex w-full items-start gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Icon className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${checked ? 'text-red-600' : 'text-slate-400'}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-slate-800">{title}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 rounded-full transition-colors ${checked ? 'bg-red-600' : 'bg-slate-300'}`}
      >
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${checked ? 'left-[1.125rem]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

/* Bảng điều khiển lớp cho giảng viên trong phòng họp:
 * khóa mic / chặn chia sẻ màn hình của sinh viên, tắt mic tất cả hoặc từng người. */
export default function HostPanel({
  meetingId, controls, setControls, participants, linked,
}) {
  const [busy, setBusy] = useState('');
  const students = participants.filter((p) => !p.host);
  const hosts = participants.filter((p) => p.host);

  const setLock = async (key, value) => {
    setBusy(key);
    try {
      const { data } = await api.patch(`/meetings/${meetingId}/controls`, { [key]: value });
      setControls(data.controls);
    } catch (e) {
      toast({ title: 'Chưa đổi được', body: errorMessage(e) });
    } finally {
      setBusy('');
    }
  };

  const moderate = async (action, user) => {
    const key = `${action}:${user?.userId || 'all'}`;
    setBusy(key);
    try {
      await api.post(`/meetings/${meetingId}/moderate`, { action, userId: user?.userId });
      const what = action === 'mute' ? 'tắt mic' : 'dừng chia sẻ màn hình';
      toast({ title: user ? `Đã ${what} của ${user.name}` : `Đã ${what} của mọi sinh viên` });
    } catch (e) {
      toast({ title: 'Chưa gửi được lệnh', body: errorMessage(e) });
    } finally {
      setBusy('');
    }
  };

  const unmutedCount = students.filter((p) => !p.audioMuted).length;

  return (
    <aside className="card flex min-w-0 flex-col" aria-label="Điều khiển lớp">
      <header className="border-b border-line px-4 py-3">
        <h2 className="section-title flex items-center gap-2">
          <ShieldCheck className="h-[18px] w-[18px] shrink-0 text-brand-600" aria-hidden="true" />
          Điều khiển lớp
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">Áp dụng cho sinh viên đang họp ngay trong trang web.</p>
      </header>

      {!linked && (
        <p className="mx-4 mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800" role="status">
          Đang kết nối realtime. Các nút sẽ dùng được khi kết nối xong.
        </p>
      )}

      <div className="space-y-1 px-2 py-2">
        <Switch
          icon={MicOff}
          title="Khóa mic sinh viên"
          hint="Tắt mic mọi sinh viên và không cho tự bật lại"
          checked={controls.micLocked}
          disabled={!linked || busy === 'micLocked'}
          onChange={(v) => setLock('micLocked', v)}
        />
        <Switch
          icon={MonitorX}
          title="Chặn chia sẻ màn hình"
          hint="Dừng và không cho sinh viên chia sẻ màn hình"
          checked={controls.shareLocked}
          disabled={!linked || busy === 'shareLocked'}
          onChange={(v) => setLock('shareLocked', v)}
        />
      </div>

      <div className="border-t border-line px-4 py-3">
        <button
          type="button"
          className="btn-outline w-full"
          disabled={!linked || busy === 'mute:all' || students.length === 0}
          onClick={() => moderate('mute')}
        >
          <MicOff className="h-4 w-4" aria-hidden="true" />
          Tắt mic tất cả sinh viên
        </button>
        <p className="mt-1.5 text-center text-xs text-slate-500" aria-live="polite">
          {unmutedCount > 0 ? `${unmutedCount} sinh viên đang bật mic` : 'Chưa sinh viên nào bật mic'}
        </p>
      </div>

      <div className="min-h-0 flex-1 border-t border-line">
        <h3 className="px-4 pb-1 pt-3 text-sm font-semibold text-slate-700">
          Đang trong phòng ({participants.length})
        </h3>
        <ul className="max-h-[40vh] overflow-y-auto px-2 pb-2 lg:max-h-none">
          {[...hosts, ...students].map((p) => (
            <li key={p.userId} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
              <Avatar user={{ _id: p.userId, name: p.name, avatar: p.avatar }} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-slate-800">{p.name}</span>
                <span className="flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500 [&>span]:whitespace-nowrap">
                  {p.host && <span>Giảng viên</span>}
                  {!p.host && (p.audioMuted
                    ? <span className="inline-flex items-center gap-1"><MicOff className="h-3.5 w-3.5" aria-hidden="true" /> Mic tắt</span>
                    : <span className="inline-flex items-center gap-1 text-green-700"><Mic className="h-3.5 w-3.5" aria-hidden="true" /> Mic bật</span>)}
                  {p.sharing && <span className="inline-flex items-center gap-1 text-brand-700"><MonitorUp className="h-3.5 w-3.5" aria-hidden="true" /> Đang chia sẻ</span>}
                </span>
              </span>
              {!p.host && (
                <span className="flex shrink-0 gap-1">
                  {!p.audioMuted && (
                    <button
                      type="button"
                      className="icon-btn h-8 w-8"
                      disabled={!linked || busy === `mute:${p.userId}`}
                      onClick={() => moderate('mute', p)}
                      aria-label={`Tắt mic của ${p.name}`}
                      title="Tắt mic"
                    >
                      <MicOff className="h-4 w-4" />
                    </button>
                  )}
                  {p.sharing && (
                    <button
                      type="button"
                      className="icon-btn h-8 w-8"
                      disabled={!linked || busy === `stopShare:${p.userId}`}
                      onClick={() => moderate('stopShare', p)}
                      aria-label={`Dừng chia sẻ màn hình của ${p.name}`}
                      title="Dừng chia sẻ màn hình"
                    >
                      <MonitorX className="h-4 w-4" />
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
        {students.length === 0 && (
          <p className="px-4 pb-3 text-xs text-slate-500">Chưa có sinh viên nào vào họp qua trang web.</p>
        )}
      </div>

      <p className="border-t border-line px-4 py-3 text-xs leading-relaxed text-slate-500">
        Người mở Jitsi ở tab riêng không chịu các khóa này. Muốn quản lý cả họ, hãy đăng nhập làm chủ phòng trên trang Jitsi
        rồi dùng menu người tham gia của Jitsi.
      </p>
    </aside>
  );
}
