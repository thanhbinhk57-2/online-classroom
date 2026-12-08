/* Thông báo đẩy của trình duyệt (Notification API).
 * Chỉ hiện khi tab đang ẩn / không được focus, để không trùng với toast trong trang.
 * Người dùng bật / tắt trong trang Hồ sơ; lựa chọn lưu ở localStorage. */
const KEY = 'browserNotify';

export const pushSupported = () => typeof window !== 'undefined' && 'Notification' in window;

export const pushPermission = () => (pushSupported() ? Notification.permission : 'unsupported');

// Bật khi đã cấp quyền và người dùng không tự tắt
export const pushEnabled = () => pushPermission() === 'granted' && localStorage.getItem(KEY) !== 'off';

export async function enablePush() {
  if (!pushSupported()) return 'unsupported';
  const result = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (result === 'granted') localStorage.setItem(KEY, 'on');
  return result;
}

export const disablePush = () => localStorage.setItem(KEY, 'off');

const ICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🎓</text></svg>";

/* Hiện thông báo hệ thống. onClick: mở lại tab và điều hướng.
 * force: hiện cả khi tab đang mở (dùng cho cuộc gọi đến). */
export function pushNotify({ title, body, tag, onClick, force = false, requireInteraction = false }) {
  if (!pushEnabled()) return null;
  if (!force && document.visibilityState === 'visible' && document.hasFocus()) return null;
  try {
    const n = new Notification(title, { body, tag, icon: ICON, requireInteraction });
    n.onclick = () => {
      window.focus();
      onClick?.();
      n.close();
    };
    return n;
  } catch {
    return null; // một số trình duyệt di động chỉ cho phép qua Service Worker
  }
}
