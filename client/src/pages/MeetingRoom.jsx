import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { Alert, Loading } from '../components/ui';
import { formatDateTime } from '../utils/format';

// Nạp script Jitsi IFrame API một lần
const loadJitsi = (domain) => new Promise((resolve, reject) => {
  if (window.JitsiMeetExternalAPI) return resolve(window.JitsiMeetExternalAPI);
  const s = document.createElement('script');
  s.src = `https://${domain}/external_api.js`;
  s.async = true;
  s.onload = () => resolve(window.JitsiMeetExternalAPI);
  s.onerror = () => reject(new Error('Không tải được Jitsi. Kiểm tra kết nối mạng.'));
  document.body.appendChild(s);
});

export default function MeetingRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let jitsi;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await api.get(`/meetings/${id}/join`);
        if (cancelled) return;
        setInfo(data);
        const JitsiAPI = await loadJitsi(data.domain);
        if (cancelled || !containerRef.current) return;
        jitsi = new JitsiAPI(data.domain, {
          roomName: data.roomName,
          parentNode: containerRef.current,
          width: '100%',
          height: '100%',
          userInfo: { displayName: data.user.name, email: data.user.email },
          configOverwrite: {
            subject: data.meeting.title,
            prejoinPageEnabled: true,
            startWithAudioMuted: !data.isModerator,
            disableDeepLinking: true,
          },
          interfaceConfigOverwrite: { MOBILE_APP_PROMO: false },
        });
        jitsi.addListener('readyToClose', () => navigate(`/courses/${data.meeting.course._id}?tab=meetings`));
      } catch (e) {
        if (!cancelled) setError(errorMessage(e));
      }
    })();
    return () => {
      cancelled = true;
      if (jitsi) jitsi.dispose();
    };
  }, [id, navigate]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl">
        <Alert>{error}</Alert>
        <button type="button" className="btn-outline" onClick={() => navigate(-1)}>← Quay lại</button>
      </div>
    );
  }
  if (!info) return <Loading text="Đang chuẩn bị phòng họp..." />;

  const { meeting, domain, roomName } = info;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <Link to={`/courses/${meeting.course._id}?tab=meetings`} className="text-sm link">← {meeting.course.title}</Link>
          <h1 className="text-xl font-bold">{meeting.title}</h1>
          <p className="text-xs text-slate-500">{formatDateTime(meeting.startAt)} · {meeting.durationMin} phút</p>
        </div>
        <a className="btn-outline" href={`https://${domain}/${roomName}`} target="_blank" rel="noreferrer">
          Mở trong tab mới ↗
        </a>
      </div>
      <div ref={containerRef} className="h-[75vh] overflow-hidden rounded-xl border border-slate-200 bg-slate-900" />
    </div>
  );
}
