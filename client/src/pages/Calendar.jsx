import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { Check, ClipboardList, Video } from 'lucide-react';
import { Alert, Loading } from '../components/ui';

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

function eventStyle(e) {
  if (e.kind === 'meeting') return 'bg-sky-50 text-sky-800 ring-sky-200';
  if (e.submitted) return 'bg-green-50 text-green-800 ring-green-200';
  if (new Date(e.start) < new Date()) return 'bg-slate-100 text-slate-500 ring-slate-200';
  return 'bg-rose-50 text-rose-800 ring-rose-200';
}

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

  useEffect(() => {
    let cancelled = false;
    setEvents(null);
    api.get('/calendar', { params: { from: days[0].toISOString(), to: addDays(days[41], 1).toISOString() } })
      .then(({ data }) => !cancelled && setEvents(data))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => { cancelled = true; };
  }, [days]);

  const byDay = (d) => (events || []).filter((e) => sameDay(e.start, d));
  const open = (e) => navigate(e.kind === 'meeting' && meetingStatus({ startAt: e.start, durationMin: e.durationMin }) === 'live'
    ? `/meetings/${e._id}`
    : `/courses/${e.courseId}?tab=${e.kind === 'meeting' ? 'meetings' : 'assignments'}`);

  const shift = (n) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + n, 1));
  const today = new Date();
  const selectedEvents = byDay(selected);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="page-title">Lịch</h1>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-outline" onClick={() => shift(-1)} aria-label="Tháng trước">‹</button>
          <button type="button" className="btn-outline" onClick={() => { const d = new Date(); setMonth(new Date(d.getFullYear(), d.getMonth(), 1)); setSelected(d); }}>Hôm nay</button>
          <button type="button" className="btn-outline" onClick={() => shift(1)} aria-label="Tháng sau">›</button>
          <span className="ml-2 min-w-[9rem] font-semibold capitalize">
            {month.toLocaleDateString('vi-VN', { month: 'long', year: 'numeric' })}
          </span>
        </div>
      </div>
      <Alert onClose={() => setError('')}>{error}</Alert>

      <div className="flex flex-col gap-4 lg:flex-row">
        <div className="card min-w-0 flex-1 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium text-slate-500">
            {WEEKDAYS.map((w) => <div key={w} className="py-2">{w}</div>)}
          </div>
          {!events && !error ? <Loading /> : (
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
                    className={`flex min-h-[5.5rem] flex-col items-start justify-start border-b border-r border-slate-100 p-1 text-left transition hover:bg-slate-50 ${inMonth ? '' : 'bg-slate-50/60 text-slate-400'} ${isSel ? 'ring-2 ring-inset ring-brand-400' : ''}`}
                  >
                    <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${isToday ? 'bg-brand-600 font-bold text-white' : ''}`}>
                      {d.getDate()}
                    </span>
                    <div className="mt-0.5 w-full min-w-0 space-y-0.5">
                      {list.slice(0, 3).map((e) => (
                        <div key={`${e.kind}-${e._id}`} className={`truncate rounded px-1 text-[11px] ring-1 ${eventStyle(e)}`}>
                          <KindIcon kind={e.kind} /> {e.title}
                        </div>
                      ))}
                      {list.length > 3 && <div className="px-1 text-[11px] text-slate-500">+{list.length - 3} nữa</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="card h-fit p-4 lg:w-80">
          <h2 className="font-semibold capitalize">
            {selected.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}
          </h2>
          {!selectedEvents.length && <p className="mt-3 text-sm text-slate-500">Không có sự kiện.</p>}
          <ul className="mt-3 space-y-2">
            {selectedEvents.map((e) => {
              const st = e.kind === 'meeting' ? STATUS_LABEL[meetingStatus({ startAt: e.start, durationMin: e.durationMin })] : null;
              return (
                <li key={`${e.kind}-${e._id}`}>
                  <button type="button" onClick={() => open(e)} className={`w-full rounded-lg p-2.5 text-left ring-1 hover:opacity-90 ${eventStyle(e)}`}>
                    <p className="text-sm font-medium"><KindIcon kind={e.kind} /> {e.title}</p>
                    <p className="text-xs opacity-80">
                      {e.kind === 'meeting' ? `${formatTime(e.start)} · ${e.durationMin} phút` : `Hạn nộp ${formatTime(e.start)}`}
                      {' · '}{e.courseTitle}
                    </p>
                    {st && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${st.cls}`}>{st.text}</span>}
                    {e.kind === 'assignment' && e.submitted !== undefined && (
                      <span className="mt-1 inline-block text-[11px]">{e.submitted ? <><Check className="inline h-3 w-3" /> Đã nộp</> : 'Chưa nộp'}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <p><span className="mr-1 inline-block h-2 w-2 rounded-full bg-sky-400" />Buổi họp</p>
            <p><span className="mr-1 inline-block h-2 w-2 rounded-full bg-rose-400" />Hạn nộp chưa đến</p>
            <p><span className="mr-1 inline-block h-2 w-2 rounded-full bg-green-400" />Đã nộp</p>
            <p><span className="mr-1 inline-block h-2 w-2 rounded-full bg-slate-400" />Đã qua hạn</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
