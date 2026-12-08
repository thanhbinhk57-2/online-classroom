import { useEffect } from 'react';
import { Phone, PhoneOff } from 'lucide-react';
import Avatar from './Avatar';

const RING_MS = 30000; // Teams đổ chuông khoảng 30 giây rồi coi là cuộc gọi nhỡ

// Chuông đơn giản bằng Web Audio (không cần file âm thanh)
function startRingtone() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return () => {};
  const ctx = new Ctx();
  const beep = () => {
    [0, 0.25].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + offset);
      gain.gain.exponentialRampToValueAtTime(0.15, ctx.currentTime + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + offset + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + offset);
      osc.stop(ctx.currentTime + offset + 0.22);
    });
  };
  beep();
  const timer = setInterval(beep, 2000);
  return () => {
    clearInterval(timer);
    ctx.close().catch(() => {});
  };
}

/* Hộp thoại cuộc gọi đến: Trả lời / Từ chối. Tự đóng sau RING_MS. */
export default function IncomingCall({ call, onAccept, onDecline }) {
  useEffect(() => {
    const stop = startRingtone();
    const timeout = setTimeout(onDecline, RING_MS);
    return () => {
      stop();
      clearTimeout(timeout);
    };
  }, [call, onDecline]);

  return (
    <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4" role="alertdialog" aria-label="Cuộc gọi đến">
      <div className="card flex w-full max-w-sm items-center gap-3 p-4 shadow-2xl ring-2 ring-brand-200">
        <span className="animate-pulse"><Avatar user={call.from} size="lg" /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{call.from.name}</p>
          <p className="truncate text-xs text-slate-500">
            {call.isGroup ? `đang gọi video trong nhóm ${call.title}` : 'đang gọi video cho bạn'}
          </p>
        </div>
        <button type="button" onClick={onDecline} className="btn-danger h-10 w-10 rounded-full p-0" title="Từ chối" aria-label="Từ chối"><PhoneOff className="h-5 w-5" /></button>
        <button type="button" onClick={onAccept} className="btn h-10 w-10 rounded-full bg-green-600 p-0 text-white hover:bg-green-700" title="Trả lời" aria-label="Trả lời"><Phone className="h-5 w-5" /></button>
      </div>
    </div>
  );
}
