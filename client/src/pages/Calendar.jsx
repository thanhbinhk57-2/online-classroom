import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import {
  CalendarX2, Check, ChevronLeft, ChevronRight, ClipboardList, Video,
} from 'lucide-react';
import { ErrorState, PageHeader, Skeleton } from '../components/ui';

const KindIcon = ({ kind }) => (kind === 'meeting'
  ? <Video className="inline h-3.5 w-3.5 shrink-0 align-[-2px]" />
  : <ClipboardList className="inline h-3.5 w-3.5 shrink-0 align-[-2px]" />);
import { formatTime, sameDay } from '../utils/format';
import { meetingStatus, STATUS_LABEL } from '../utils/meeting';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

// Lưới 6 tuần bắt đầu từ thứ Hai
const gridStart = (month) => {
  const d = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return d;
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// Màu theo loại: họp (xanh ngọc), hạn nộp chưa đến (xanh mực), đã nộp (xanh lá), đã qua (xám)
function eventKind(e) {
  if (e.kind === 'meeting') return 'meeting';
  if (e.submitted) return 'done';
  if (new Date(e.start) < new Date()) return 'past';
  return 'due';
}
const EVENT_STYLE = {
  meeting: 'bg-teal-50 text-teal-900 ring-teal-200',
  due: 'bg-brand-50 text-brand-900 ring-brand-200',
  done: 'bg-green-50 text-green-900 ring-green-200',
  past: 'bg-slate-100 text-slate-600 ring-slate-200',
};
const EVENT_DOT = {
  meeting: 'bg-teal-500', due: 'bg-brand-600', done: 'bg-green-600', past: 'bg-slate-400',
};
const eventStyle = (e) => EVENT_STYLE[eventKind(e)];
const LEGEND = [
  ['meeting', 'Buổi họp trực tuyến'],
  ['due', 'Hạn nộp bài sắp tới'],
  ['done', 'Bài đã nộp'],
  ['past', 'Đã qua hạn'],
];

export default function Calendar() {
  const navigate = useNavigate();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [selected, setSelected] = useState(() => new Date());
  const [events, setEvents] = useState(null);
  const [error, setError] = useState('');

  const days = useMemo(() => {
    const start = gridStart(month);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [month]);

  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setEvents(null);
    setError('');
    api.get('/calendar', { params: { from: days[0].toISOString(), to: addDays(days[41], 1).toISOString() } })
      .then(({ data }) => !cancelled && setEvents(data))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => { cancelled = true; };
  }, [days, reloadKey]);

  const byDay = (d) => (events || []).filter((e) => sameDay(e.start, d));
  const open = (e) => navigate(e.kind === 'meeting' && meetingStatus({ startAt: e.start, durationMin: e.durationMin }) === 'live'
    ? `/meetings/${e._id}`
    : `/courses/${e.courseId}?tab=${e.kind === 'meeting' ? 'meetings' : 'assignments'}`);

  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const today = new Date();
  const selectedEvents = byDay(selected);

  return (
    <div>
      <PageHeader title="Lịch" subtitle="Buổi họp trực tuyến và hạn nộp bài của các lớp bạn tham gia." />
      <div className="mb-4 flex items-center gap-2">
        <h2 className="mr-auto min-w-0 text-lg font-semibold capitalize text-slate-900 sm:text-xl" aria-live="polite">
          {month.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}
        </h2>
        <button type="button" className="btn-outline shrink-0 whitespace-nowrap" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(d); }}>Hôm nay</button>
        <button type="button" className="icon-btn shrink-0 border border-line bg-white" onClick={() => shift(-1)} aria-label="Tháng trước"><ChevronLeft className="h-5 w-5" /></button>
        <button type="button" className="icon-btn shrink-0 border border-line bg-white" onClick={() => shift(1)} aria-label="Tháng sau"><ChevronRight className="h-5 w-5" /></button>
      </div>
      {error && <div className="mb-4"><ErrorState message={`Không tải được lịch: ${error}`} onRetry={() => setReloadKey((k) => k + 1)} /></div>}

      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="card min-w-0 flex-1 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-slate-50 text-center text-xs font-semibold text-slate-500">
            {WEEKDAYS.map((w) => <div key={w} className="py-2.5">{w}</div>)}
          </div>
          {!events && !error ? (
            <div className="grid grid-cols-7 gap-px p-px" role="status" aria-label="Đang tải lịch">
              {Array.from({ length: 35 }, (_, i) => <Skeleton key={i} className="h-16 rounded-none sm:h-20" />)}
            </div>
          ) : (
            <div className="grid grid-cols-7">
              {days.map((d) => {
                const list = byDay(d);
                const inMonth = d.getMonth() === month.getMonth();
                const isToday = sameDay(d, today);
                const isSel = sameDay(d, selected);
                return (
                  <button
                    key={d.toISOString()}
                    type="button"
                    onClick={() => setSelected(d)}
                    aria-pressed={isSel}
                    aria-label={`${d.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}${list.length ? `, ${list.length} sự kiện` : ''}`}
                    className={`flex min-h-[4rem] flex-col items-center justify-start border-b border-r border-line/70 p-1 text-left transition-colors hover:bg-brand-50/40 sm:min-h-[6rem] sm:items-start ${inMonth ? '' : 'bg-slate-50/70 text-slate-400'} ${isSel ? 'bg-brand-50/60 ring-2 ring-inset ring-brand-500' : ''}`}
                  >
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm ${isToday ? 'bg-brand-600 font-bold text-white' : ''}`}>
                      {d.getDate()}
                    </span>
                    {/* Điện thoại: chỉ hiện chấm màu, bấm vào ngày để xem chi tiết bên dưới */}
                    {list.length > 0 && (
                      <span className="mt-1 flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden="true">
                        {list.slice(0, 4).map((e) => <span key={`${e.kind}-${e._id}`} className={`h-1.5 w-1.5 rounded-full ${EVENT_DOT[eventKind(e)]}`} />)}
                      </span>
                    )}
                    <div className="mt-0.5 hidden w-full min-w-0 space-y-0.5 sm:block">
                      {list.slice(0, 3).map((e) => (
                        <div key={`${e.kind}-${e._id}`} className={`truncate rounded-md px-1.5 py-px text-xs ring-1 ${eventStyle(e)}`}>
                          <KindIcon kind={e.kind} /> {e.title}
                        </div>
                      ))}
                      {list.length > 3 && <div className="px-1 text-xs font-medium text-slate-500">+{list.length - 3} nữa</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="card h-fit p-4 sm:p-5 lg:w-80" aria-live="polite">
          <h2 className="section-title capitalize">
            {selected.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </h2>
          {!selectedEvents.length && (
            <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
              <CalendarX2 className="h-5 w-5 text-slate-300" /> Ngày này không có buổi họp hay hạn nộp nào.
            </p>
          )}
          <ul className="mt-3 space-y-2">
            {selectedEvents.map((e) => {
              const st = e.kind === 'meeting' ? STATUS_LABEL[meetingStatus({ startAt: e.start, durationMin: e.durationMin })] : null;
              return (
                <li key={`${e.kind}-${e._id}`}>
                  <button type="button" onClick={() => open(e)} className={`w-full rounded-xl p-3 text-left ring-1 transition-shadow hover:shadow-lift ${eventStyle(e)}`}>
                    <p className="text-sm font-medium"><KindIcon kind={e.kind} /> {e.title}</p>
                    <p className="text-xs opacity-80">
                      {e.kind === 'meeting' ? `${formatTime(e.start)}, ${e.durationMin} phút` : `Hạn nộp ${formatTime(e.start)}`}
                    </p>
                    <p className="truncate text-xs opacity-80">{e.courseTitle}</p>
                    {st && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${st.cls}`}>{st.text}</span>}
                    {e.kind === 'assignment' && e.submitted !== undefined && (
                      <span className="mt-1 inline-block text-[11px]">{e.submitted ? <><Check className="inline h-3 w-3" /> Đã nộp</> : 'Chưa nộp'}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <ul className="mt-4 space-y-1.5 border-t border-line pt-3 text-xs text-slate-600" aria-label="Chú thích màu">
            {LEGEND.map(([k, text]) => (
              <li key={k} className="flex items-center gap-2"><span className={`h-2.5 w-2.5 rounded-full ${EVENT_DOT[k]}`} />{text}</li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
