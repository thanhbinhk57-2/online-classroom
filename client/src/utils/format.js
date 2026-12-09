export const ROLE_LABEL = { admin: 'Quản trị viên', teacher: 'Giảng viên', student: 'Sinh viên' };

export const formatDateTime = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  return `${d.toLocaleTimeString('vi-VN', { hour12: false })} ${d.toLocaleDateString('vi-VN')}`;
};

export const formatDate = (value) => (value ? new Date(value).toLocaleDateString('vi-VN') : '—');

export const formatSize = (bytes) => {
  if (!bytes) return '';
  if (bytes < 1024 * 1024) return `${Math.ceil(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

// Date -> giá trị cho <input type="datetime-local"> theo giờ địa phương
export const toLocalInput = (value) => {
  if (!value) return '';
  const d = new Date(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export const isPast = (value) => value && new Date(value) < new Date();

// "vừa xong", "5 phút trước", ... dùng cho bảng tin, chat, thông báo
export const timeAgo = (value) => {
  if (!value) return '';
  const diff = (Date.now() - new Date(value).getTime()) / 1000;
  if (diff < 45) return 'vừa xong';
  if (diff < 3600) return `${Math.round(diff / 60)} phút trước`;
  if (diff < 86400) return `${Math.round(diff / 3600)} giờ trước`;
  if (diff < 7 * 86400) return `${Math.round(diff / 86400)} ngày trước`;
  return formatDate(value);
};

export const formatTime = (value) =>
  new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false });

export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(-2).map((w) => w[0]?.toUpperCase() || '').join('') || '?';

export const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

// Nhãn hạn nộp dễ hiểu: "Hạn hôm nay, 23:59", "Còn 3 ngày", "Quá hạn 2 ngày"
export const dueLabel = (value, now = new Date()) => {
  const d = new Date(value);
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(now)) / 86400000);
  const time = formatTime(d);
  if (d < now) {
    if (days === 0) return `Quá hạn từ ${time} hôm nay`;
    return `Quá hạn ${-days} ngày`;
  }
  if (days === 0) return `Hạn hôm nay, ${time}`;
  if (days === 1) return `Hạn ngày mai, ${time}`;
  if (days < 7) return `Còn ${days} ngày, hạn ${time} ${d.toLocaleDateString('vi-VN', { weekday: 'long' })}`;
  return `Hạn ${d.toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}, ${time}`;
};
