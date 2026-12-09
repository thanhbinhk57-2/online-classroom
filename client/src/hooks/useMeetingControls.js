import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { useSocket, useSocketEvent } from '../realtime/SocketProvider';
import { toast } from '../components/Toaster';

const NO_LOCKS = { micLocked: false, shareLocked: false };

/* Điều khiển phòng họp qua realtime.
 * - Giảng viên (isHost): nhận danh sách người đang trong phòng và trạng thái mic / chia sẻ màn hình của họ.
 * - Sinh viên: khung Jitsi của chính họ tự tắt mic / dừng chia sẻ khi giảng viên ra lệnh hoặc đang khóa.
 * Chỉ áp dụng với người vào họp qua trang này (khung Jitsi nhúng), không áp dụng cho tab Jitsi mở riêng. */
export default function useMeetingControls(meetingId, isHost, initialControls) {
  const { socket, connected } = useSocket();
  const myId = useSelector((s) => s.auth.user?._id);
  const [controls, setControls] = useState(initialControls || NO_LOCKS);
  const [participants, setParticipants] = useState([]);
  const [linked, setLinked] = useState(false);

  const jitsi = useRef(null);
  const local = useRef({ audioMuted: true, sharing: false });
  const controlsRef = useRef(controls);
  controlsRef.current = controls;

  const report = useCallback(() => {
    if (socket && meetingId) socket.emit('meeting:state', { meetingId, ...local.current });
  }, [socket, meetingId]);

  // Sinh viên: tắt mic của chính mình nếu đang bật
  const muteSelf = useCallback(async (message) => {
    const api = jitsi.current;
    if (!api || isHost) return;
    try {
      if (await api.isAudioMuted()) return;
      api.executeCommand('toggleAudio');
      if (message) toast({ title: message });
    } catch {
      /* khung Jitsi đã đóng */
    }
  }, [isHost]);

  // Sinh viên: dừng chia sẻ màn hình nếu đang chia sẻ
  const stopShareSelf = useCallback((message) => {
    const api = jitsi.current;
    if (!api || isHost || !local.current.sharing) return;
    api.executeCommand('toggleShareScreen');
    if (message) toast({ title: message });
  }, [isHost]);

  // Vào phòng realtime; kết nối lại thì vào lại
  useEffect(() => {
    if (!socket || !connected || !meetingId) return undefined;
    socket.emit('meeting:enter', meetingId, (res) => {
      if (!res?.ok) {
        setLinked(false);
        return;
      }
      setLinked(true);
      setControls(res.controls || NO_LOCKS);
      if (res.participants) setParticipants(res.participants);
      report();
    });
    // Đóng tab / tải lại trang: báo rời phòng ngay, không đợi server tự phát hiện mất kết nối
    const onPageHide = () => socket.emit('meeting:leave', meetingId);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      socket.emit('meeting:leave', meetingId);
      setLinked(false);
    };
  }, [socket, connected, meetingId, report]);

  useSocketEvent('meeting:controls', (e) => {
    if (e.meetingId === meetingId) setControls(e.controls);
  });

  useSocketEvent('meeting:participants', (e) => {
    if (e.meetingId === meetingId) setParticipants(e.participants);
  });

  useSocketEvent('meeting:moderate', (e) => {
    if (e.meetingId !== meetingId || isHost) return;
    if (e.userId && e.userId !== myId) return;
    if (e.action === 'mute') muteSelf(`${e.by || 'Giảng viên'} đã tắt mic của bạn`);
    if (e.action === 'stopShare') stopShareSelf(`${e.by || 'Giảng viên'} đã dừng chia sẻ màn hình của bạn`);
  });

  // Khóa vừa bật: thi hành ngay
  useEffect(() => {
    if (controls.micLocked) muteSelf('Giảng viên đã khóa mic của sinh viên');
  }, [controls.micLocked, muteSelf]);
  useEffect(() => {
    if (controls.shareLocked) stopShareSelf('Giảng viên đã chặn chia sẻ màn hình');
  }, [controls.shareLocked, stopShareSelf]);

  // Listener của Jitsi chỉ gắn một lần: gọi qua ref để luôn dùng hàm mới nhất
  const fns = useRef({});
  fns.current = { report, muteSelf, stopShareSelf };

  // Gắn vào khung Jitsi: theo dõi mic / chia sẻ màn hình, chặn lại nếu đang bị khóa
  const attach = useCallback((api) => {
    const call = (name, ...args) => fns.current[name](...args);
    jitsi.current = api;
    if (!api) return;
    api.addListener('videoConferenceJoined', async () => {
      try {
        local.current.audioMuted = await api.isAudioMuted();
      } catch {
        /* bỏ qua */
      }
      call('report');
      if (controlsRef.current.micLocked) call('muteSelf', 'Giảng viên đang khóa mic của sinh viên');
    });
    api.addListener('audioMuteStatusChanged', ({ muted }) => {
      local.current.audioMuted = muted;
      call('report');
      if (!muted && controlsRef.current.micLocked) call('muteSelf', 'Giảng viên đang khóa mic, bạn chưa bật mic được');
    });
    api.addListener('screenSharingStatusChanged', ({ on }) => {
      local.current.sharing = on;
      call('report');
      if (on && controlsRef.current.shareLocked) call('stopShareSelf', 'Giảng viên đang chặn chia sẻ màn hình');
    });
  }, []);

  return {
    controls, setControls, participants, linked, attach,
  };
}
