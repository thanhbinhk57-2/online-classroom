import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ExternalLink, MicOff, MonitorX,
} from 'lucide-react';
import api, { errorMessage } from '../api/client';
import { Alert, Loading } from '../components/ui';
import JitsiFrame from '../components/JitsiFrame';
import HostPanel from '../components/meeting/HostPanel';
import useMeetingControls from '../hooks/useMeetingControls';
import { formatDateTime } from '../utils/format';

// Sinh viên thấy giảng viên đang khóa gì
function LockNotice({ controls }) {
  if (!controls.micLocked && !controls.shareLocked) return null;
  return (
    <div className="mb-3 flex flex-wrap gap-2" role="status">
      {controls.micLocked && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
          <MicOff className="h-3.5 w-3.5" aria-hidden="true" /> Giảng viên đang khóa mic
        </span>
      )}
      {controls.shareLocked && (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
          <MonitorX className="h-3.5 w-3.5" aria-hidden="true" /> Giảng viên đang chặn chia sẻ màn hình
        </span>
      )}
    </div>
  );
}

function Room({ info }) {
  const navigate = useNavigate();
  const { meeting, domain, roomName, isModerator } = info;
  const courseId = meeting.course._id;
  const onClose = useCallback(() => navigate(`/courses/${courseId}?tab=meetings`), [navigate, courseId]);
  const {
    controls, setControls, participants, linked, attach,
  } = useMeetingControls(meeting._id, isModerator, meeting.controls);
  const locked = controls.micLocked || controls.shareLocked;

  const frame = (
    <JitsiFrame
      domain={domain}
      roomName={roomName}
      subject={meeting.title}
      user={info.user}
      muted={!isModerator}
      onClose={onClose}
      onApi={attach}
    />
  );

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/courses/${courseId}?tab=meetings`} className="inline-flex items-center gap-1 text-sm link">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> {meeting.course.title}
          </Link>
          <h1 className="text-xl font-bold tracking-tight">{meeting.title}</h1>
          <p className="text-xs text-slate-500">{formatDateTime(meeting.startAt)} · {meeting.durationMin} phút</p>
        </div>
        {/* Sinh viên mở tab riêng sẽ không chịu khóa, nên ẩn nút này khi giảng viên đang khóa */}
        {(isModerator || !locked) && (
          <a className="btn-outline" href={`https://${domain}/${roomName}`} target="_blank" rel="noreferrer">
            Mở trong tab mới <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>

      {isModerator ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          {frame}
          <HostPanel
            meetingId={meeting._id}
            controls={controls}
            setControls={setControls}
            participants={participants}
            linked={linked}
          />
        </div>
      ) : (
        <>
          <LockNotice controls={controls} />
          {frame}
        </>
      )}
    </div>
  );
}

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

  if (error) {
    return (
      <div className="mx-auto max-w-xl">
        <Alert>{error}</Alert>
        <button type="button" className="btn-outline" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Quay lại
        </button>
      </div>
    );
  }
  if (!info) return <Loading text="Đang chuẩn bị phòng họp..." />;
  return <Room info={info} />;
}
