import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSocket, useSocketEvent } from './SocketProvider';
import { fetchChatUnread, fetchNotifications, notificationReceived } from '../store/notificationSlice';
import { userChanged } from '../store/authSlice';
import { toast } from '../components/Toaster';
import IncomingCall from '../components/IncomingCall';
import { pushNotify } from '../utils/browserNotify';

const ICONS = { assignment: '📝', graded: '✅', post: '📢', mention: '@', comment: '💬', meeting: '🎥', deadline: '⏰', join: '👋' };
const APP_TITLE = 'Online Classroom';

/* Nối sự kiện realtime toàn cục vào Redux, toast, thông báo trình duyệt và cuộc gọi đến.
 * Trạng thái "Không làm phiền": không toast, không thông báo đẩy, không đổ chuông. */
export default function RealtimeBridge() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { connected } = useSocket();
  const location = useLocation();
  const me = useSelector((s) => s.auth.user);
  const unread = useSelector((s) => s.notifications.unread);
  const chatUnread = useSelector((s) => s.notifications.chatUnread);
  const [call, setCall] = useState(null);
  const dnd = me?.status === 'dnd';

  // Tải lại khi (tái) kết nối để không sót thông báo lúc mất mạng
  useEffect(() => {
    if (!connected) return;
    dispatch(fetchNotifications());
    dispatch(fetchChatUnread());
  }, [connected, dispatch]);

  // Số chưa đọc trên tiêu đề tab, giống "(3) Microsoft Teams"
  useEffect(() => {
    const total = unread + chatUnread;
    document.title = total ? `(${total > 99 ? '99+' : total}) ${APP_TITLE}` : APP_TITLE;
  }, [unread, chatUnread]);
  useEffect(() => () => { document.title = APP_TITLE; }, []);

  useSocketEvent('notification:new', (n) => {
    dispatch(notificationReceived(n));
    if (dnd) return;
    toast({ icon: ICONS[n.type], title: n.title, body: n.body, link: n.link });
    pushNotify({ title: n.title, body: n.body, tag: `n-${n._id}`, onClick: () => n.link && navigate(n.link) });
  });

  useSocketEvent('chat:message', ({ conversationId, message }) => {
    dispatch(fetchChatUnread());
    if (message.sender?._id === me?._id || message.kind === 'call' || dnd) return;
    const body = message.text || `📎 ${message.fileName}`;
    const link = `/chat?c=${conversationId}`;
    pushNotify({ title: message.sender?.name, body, tag: `chat-${conversationId}`, onClick: () => navigate(link) });
    // Đang ở trang chat thì không cần toast
    if (location.pathname.startsWith('/chat')) return;
    toast({ icon: '💬', title: message.sender?.name, body, link });
  });

  useSocketEvent('chat:read', () => dispatch(fetchChatUnread()));

  // Chính mình đổi hồ sơ ở tab / thiết bị khác
  useSocketEvent('user:updated', (u) => {
    if (u._id === me?._id) dispatch(userChanged(u));
  });

  useSocketEvent('chat:call', (c) => {
    if (dnd || location.pathname === `/calls/${c.conversationId}`) return;
    setCall(c);
    pushNotify({
      title: `📹 ${c.from.name} đang gọi`,
      body: c.isGroup ? `Cuộc gọi trong nhóm ${c.title}` : 'Cuộc gọi video',
      tag: `call-${c.conversationId}`,
      force: true,
      requireInteraction: true,
      onClick: () => navigate(`/calls/${c.conversationId}`),
    });
  });

  const decline = useCallback(() => setCall(null), []);
  const accept = () => {
    navigate(`/calls/${call.conversationId}`);
    setCall(null);
  };

  return call ? <IncomingCall call={call} onAccept={accept} onDecline={decline} /> : null;
}
