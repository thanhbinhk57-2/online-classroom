// Trạng thái buổi họp tính phía client (khớp với server: được vào sớm 15 phút)
const EARLY_JOIN_MS = 15 * 60 * 1000;

export const meetingStatus = (m, now = Date.now()) => {
  const start = new Date(m.startAt).getTime();
  const end = start + m.durationMin * 60 * 1000;
  if (now > end) return 'ended';
  if (now >= start - EARLY_JOIN_MS) return 'live';
  return 'upcoming';
};

export const STATUS_LABEL = {
  live: { text: 'Đang diễn ra', cls: 'bg-green-100 text-green-700' },
  upcoming: { text: 'Sắp diễn ra', cls: 'bg-indigo-50 text-indigo-700' },
  ended: { text: 'Đã kết thúc', cls: 'bg-slate-100 text-slate-500' },
};
