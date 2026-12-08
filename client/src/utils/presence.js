// Trạng thái hiện diện kiểu Teams. "offline" là khi không có kết nối nào đang mở.
export const STATUSES = [
  { key: 'available', label: 'Có mặt', dot: 'bg-green-500' },
  { key: 'busy', label: 'Bận', dot: 'bg-red-500' },
  { key: 'dnd', label: 'Không làm phiền', dot: 'bg-red-600', icon: '−' },
  { key: 'away', label: 'Vắng mặt', dot: 'bg-amber-400' },
];

export const OFFLINE = { key: 'offline', label: 'Ngoại tuyến', dot: 'bg-slate-300' };

export const statusInfo = (key) => STATUSES.find((s) => s.key === key) || STATUSES[0];

// Trạng thái hiển thị của một người: offline nếu không online, ngược lại là trạng thái họ chọn
export const presenceOf = (userId, online, statuses) => {
  if (!online.has(userId)) return OFFLINE;
  return statusInfo(statuses.get(userId));
};
