import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { io } from 'socket.io-client';

const SocketContext = createContext({
  socket: null, connected: false, online: new Set(), statuses: new Map(),
});

// Kết nối Socket.IO theo token đăng nhập; tự ngắt khi đăng xuất
export function SocketProvider({ children }) {
  const token = useSelector((s) => s.auth.token);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [online, setOnline] = useState(() => new Set());
  const [statuses, setStatuses] = useState(() => new Map()); // userId -> available | busy | dnd | away

  useEffect(() => {
    if (!token) return undefined;
    const s = io(import.meta.env.VITE_API_URL || undefined, { auth: { token }, transports: ['websocket', 'polling'] });

    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('presence:list', (ids) => setOnline(new Set(ids)));
    s.on('presence:statuses', (map) => setStatuses(new Map(Object.entries(map || {}))));
    s.on('presence:update', ({ userId, online: on, status }) => {
      setOnline((prev) => {
        if (prev.has(userId) === Boolean(on)) return prev;
        const next = new Set(prev);
        if (on) next.add(userId);
        else next.delete(userId);
        return next;
      });
      if (status) setStatuses((prev) => new Map(prev).set(userId, status));
    });

    setSocket(s);
    return () => {
      s.disconnect();
      setSocket(null);
      setConnected(false);
      setOnline(new Set());
      setStatuses(new Map());
    };
  }, [token]);

  const value = useMemo(() => ({
    socket, connected, online, statuses,
  }), [socket, connected, online, statuses]);
  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);

// Đăng ký lắng nghe một sự kiện; handler luôn là bản mới nhất, không cần đăng ký lại
export function useSocketEvent(event, handler) {
  const { socket } = useSocket();
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!socket) return undefined;
    const fn = (...args) => ref.current(...args);
    socket.on(event, fn);
    return () => socket.off(event, fn);
  }, [socket, event]);
}

// Vào room của khóa học khi đang xem (để nhận bài đăng / buổi họp realtime)
export function useCourseRoom(courseId, enabled = true) {
  const { socket, connected } = useSocket();
  useEffect(() => {
    if (!socket || !connected || !courseId || !enabled) return undefined;
    socket.emit('course:join', courseId);
    return () => socket.emit('course:leave', courseId);
  }, [socket, connected, courseId, enabled]);
}
