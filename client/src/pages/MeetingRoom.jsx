import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { Alert, Loading } from '../components/ui';
import JitsiFrame from '../components/JitsiFrame';
import { formatDateTime } from '../utils/format';

export default function MeetingRoom() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [info, setInfo] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api.get(`/meetings/${id}/join`)
      .then(({ data }) => !cancelled && setInfo(data))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => { cancelled = true; };
  }, [id]);

  const courseId = info?.meeting.course._id;
  const onClose = useCallback(() => navigate(`/courses/${courseId}?tab=meetings`), [navigate, courseId]);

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
      <JitsiFrame
        domain={domain}
        roomName={roomName}
        subject={meeting.title}
        user={info.user}
        muted={!info.isModerator}
        onClose={onClose}
      />
    </div>
  );
}
