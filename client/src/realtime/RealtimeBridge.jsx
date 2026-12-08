import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { useSocket, useSocketEvent } from './SocketProvider';
import { fetchChatUnread, fetchNotifications, notificationReceived } from '../store/notificationSlice';
import { toast } from '../components/Toaster';

const ICONS = { assignment: '📝', graded: '✅', post: '📢', mention: '@', comment: '💬', meeting: '🎥', deadline: '⏰' };

// Nối sự kiện realtime toàn cục (thông báo, tin nhắn mới) vào Redux + toast
export default function RealtimeBridge() {
  const dispatch = useDispatch();
  const { connected } = useSocket();
  const location = useLocation();
  const me = useSelector((s) => s.auth.user);

  // Tải lại khi (tái) kết nối để không sót thông báo lúc mất mạng
  useEffect(() => {
    if (!connected) return;
    dispatch(fetchNotifications());
    dispatch(fetchChatUnread());
  }, [connected, dispatch]);

  useSocketEvent('notification:new', (n) => {
    dispatch(notificationReceived(n));
    toast({ icon: ICONS[n.type], title: n.title, body: n.body, link: n.link });
  });

  useSocketEvent('chat:message', ({ message }) => {
    dispatch(fetchChatUnread());
    // Đang ở trang chat thì không cần toast
    if (location.pathname.startsWith('/chat')) return;
    if (message.sender?._id === me?._id) return;
    toast({ icon: '💬', title: message.sender?.name, body: message.text || `📎 ${message.fileName}`, link: `/chat?c=${message.conversation}` });
  });

  useSocketEvent('chat:read', () => dispatch(fetchChatUnread()));

  return null;
}
